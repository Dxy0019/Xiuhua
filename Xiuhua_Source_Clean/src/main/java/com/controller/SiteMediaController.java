package com.controller;

import com.service.media.DishMediaService;
import com.service.media.ImageCodec;
import com.annotation.IgnoreAuth;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.DishEntity;
import com.service.DishService;
import com.utils.R;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;

/** Public image delivery and administration. Access and origin checks run in AuthorizationInterceptor. */
@RestController
@RequestMapping("/site-media")
@SuppressWarnings({"rawtypes", "unchecked"})
public class SiteMediaController {
    @Autowired private DishMediaService photos;
    private static final Object WRITE_LOCK = new Object();
    private static final String[] SLOTS = {"hero", "intro-left", "intro-right", "feature", "logo"};
    private static final String[] TITLES = {"首页顶部大图", "餐厅介绍 · 左图", "餐厅介绍 · 右图", "特色横幅", "餐厅 Logo"};
    private static final String[] RU_TITLES = {"Главный баннер", "О ресторане · слева", "О ресторане · справа", "Фото в блоке", "Логотип"};
    private static final String[] NOTES = {"推荐横向照片，1920×1080 或更高", "推荐竖向照片，800×1000", "推荐竖向照片，800×1000", "推荐横向照片，1400×900", "推荐透明背景 PNG，正方形"};

    @Autowired
    private DishService dishService;

    private boolean knownSlot(String key) {
        return Arrays.asList(SLOTS).contains(key);
    }

    static Path mediaDir() throws IOException {
        String configured = System.getenv("XIUHUA_MEDIA_DIR");
        Path dir = configured == null || configured.trim().length() == 0
                ? new File(System.getProperty("user.home"), ".xiuhua-media").toPath()
                : new File(configured).toPath();
        Files.createDirectories(dir);
        return dir;
    }

    private File currentFile(String base) throws IOException {
        Path dir = mediaDir();
        File png = dir.resolve(base + ".png").toFile();
        if (png.isFile()) return png;
        File jpg = dir.resolve(base + ".jpg").toFile();
        return jpg.isFile() ? jpg : null;
    }

    private String extForSlot(String slot) {
        return "logo".equals(slot) ? "png" : "jpg";
    }

    private String staticUrl(String slot, HttpServletRequest request) {
        return request.getContextPath() + "/front/assets/site-images/" + slot + "." + extForSlot(slot);
    }

    private String slotUrl(String slot, HttpServletRequest request) {
        return request.getContextPath() + "/site-media/image/" + slot;
    }

    private String dishUrl(Long id, HttpServletRequest request) {
        return request.getContextPath() + "/site-media/dish/" + id;
    }

    @IgnoreAuth
    @RequestMapping(value = "/manifest", method = RequestMethod.GET)
    public R manifest(HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setHeader("Cache-Control", "no-store");
        List<Map<String, Object>> slots = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < SLOTS.length; i++) {
            String key = SLOTS[i];
            File custom = currentFile("site-" + key);
            Map<String, Object> row = new LinkedHashMap<String, Object>();
            row.put("key", key);
            row.put("title", TITLES[i]);
            row.put("titleRu", RU_TITLES[i]);
            row.put("note", NOTES[i]);
            row.put("imageUrl", slotUrl(key, request));
            row.put("defaultUrl", staticUrl(key, request));
            row.put("custom", custom != null);
            row.put("updatedAt", custom == null ? 0L : custom.lastModified());
            slots.add(row);
        }
        Map<String, Object> data = new LinkedHashMap<String, Object>();
        data.put("slots", slots);
        return R.ok().put("data", data);
    }

    private void serveFile(File file, HttpServletResponse response) throws IOException {
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setContentType(file.getName().endsWith(".png") ? "image/png" : "image/jpeg");
        response.setContentLength((int) file.length());
        OutputStream output = response.getOutputStream();
        Files.copy(file.toPath(), output);
        output.flush();
    }

    @IgnoreAuth
    @RequestMapping(value = "/image/{slot}", method = RequestMethod.GET)
    public void siteImage(@PathVariable("slot") String slot, HttpServletRequest request, HttpServletResponse response) throws IOException {
        if (!knownSlot(slot)) { response.sendError(404); return; }
        File custom = currentFile("site-" + slot);
        if (custom != null) { serveFile(custom, response); return; }
        String path = "/front/assets/site-images/" + slot + "." + extForSlot(slot);
        InputStream input = request.getSession().getServletContext().getResourceAsStream(path);
        if (input == null) { response.sendError(404); return; }
        try {
            response.setHeader("Cache-Control", "no-store");
            response.setHeader("X-Content-Type-Options", "nosniff");
            response.setContentType("png".equals(extForSlot(slot)) ? "image/png" : "image/jpeg");
            OutputStream output = response.getOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = input.read(buf)) != -1) output.write(buf, 0, n);
            output.flush();
        } finally { input.close(); }
    }

    @IgnoreAuth
    @RequestMapping(value = "/dish/{id}", method = RequestMethod.GET)
    public void dishImage(@PathVariable("id") Long id, HttpServletRequest request, HttpServletResponse response) throws IOException {
        if (id == null || id.longValue() <= 0) { response.sendError(404); return; }
        String object = photos.findObject(id);
        if (object == null && originals().containsKey(id.toString()) && !photos.isLegacyActive(id, dishUrl(id,request))) {
            response.sendError(404);
            return;
        }
        File image = dishFile(id, object);
        if (image == null) { response.sendError(404); return; }
        serveFile(image, response);
    }

    private boolean admin(HttpServletRequest request) {
        // The legacy token interceptor has already verified the Token header.
        return "管理员".equals(request.getAttribute("role"))
                && "users".equals(request.getAttribute("tableName"))
                && request.getAttribute("userId") != null;
    }

    private File dishFile(Long id, String object) throws IOException {
        if (object == null) return currentFile("dish-" + id); // untouched V21 storage
        if (!object.matches("dish-"+id+"-[0-9a-f-]{36}\\.(jpg|png)")) return null;
        File file = mediaDir().resolve(object).toFile();
        return file.isFile() ? file : null;
    }

    @RequestMapping(value = "/admin/status", method = RequestMethod.GET)
    public R status(HttpServletRequest request) {
        return admin(request) ? R.ok().put("admin", true) : R.error(403, "需要管理员权限 / Нужны права администратора");
    }

    private void saveImage(String base, ImageCodec.Image image) throws IOException {
        Path dir = mediaDir();
        Path target = dir.resolve(base + "." + image.ext());
        Path temp = Files.createTempFile(dir, "xiuhua-", ".tmp");
        try {
            Files.write(temp, image.bytes());
            try { Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE); }
            catch (AtomicMoveNotSupportedException ex) { Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING); }
            String other = "png".equals(image.ext()) ? "jpg" : "png";
            Files.deleteIfExists(dir.resolve(base + "." + other));
        } finally { Files.deleteIfExists(temp); }
    }

    @RequestMapping(value = "/admin/upload", method = RequestMethod.POST)
    public R upload(@RequestParam("slot") String slot, @RequestParam("file") MultipartFile file, HttpServletRequest request) {
        if (!admin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        if (!knownSlot(slot)) return R.error(400, "未知图片位置 / Неизвестное место");
        try {
            ImageCodec.Image image = ImageCodec.encode(file, false);
            synchronized (WRITE_LOCK) { saveImage("site-" + slot, image); }
            return R.ok("上传成功 / Фото сохранено").put("url", slotUrl(slot, request));
        } catch (IOException ex) { return R.error(400, "无法处理图片，请检查格式和尺寸 / Проверьте формат и размер фото"); }
    }

    @RequestMapping(value = "/admin/reset", method = RequestMethod.POST)
    public R reset(@RequestParam("slot") String slot, HttpServletRequest request) {
        if (!admin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        if (!knownSlot(slot)) return R.error(400, "未知图片位置 / Неизвестное место");
        try {
            synchronized (WRITE_LOCK) {
                Files.deleteIfExists(mediaDir().resolve("site-" + slot + ".jpg"));
                Files.deleteIfExists(mediaDir().resolve("site-" + slot + ".png"));
            }
            return R.ok("已恢复默认图片 / Исходное фото восстановлено");
        } catch (IOException ex) { return R.error(500, "恢复失败 / Ошибка восстановления"); }
    }

    private Properties originals() throws IOException {
        Properties props = new Properties();
        Path path = mediaDir().resolve("dish-originals.properties");
        if (Files.isRegularFile(path)) {
            InputStream in = Files.newInputStream(path);
            try { props.load(in); } finally { in.close(); }
        }
        return props;
    }

    private String normalizeOldPhoto(String raw, HttpServletRequest request) {
        if (raw == null) return "";
        String first = raw.split(",", 2)[0].trim();
        int idx = first.indexOf("/upload/");
        if (idx >= 0) {
            String file = first.substring(idx + 8).split("[?#]", 2)[0];
            if (file.matches("[A-Za-z0-9_.-]+")) return request.getContextPath() + "/upload/" + file;
        }
        if (first.matches("[A-Za-z0-9_.-]+\\.(jpg|jpeg|png|webp)")) return request.getContextPath() + "/upload/" + first;
        if (first.startsWith(request.getContextPath() + "/site-media/dish/")) return first;
        if (first.startsWith("https://")) return first;
        return "";
    }

    @RequestMapping(value = "/admin/dishes", method = RequestMethod.GET)
    public R dishes(HttpServletRequest request) {
        if (!admin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        try {
            List<DishEntity> dishes = dishService.selectList(new EntityWrapper<DishEntity>());
            Properties originals = originals();
            Map<Long,String> objects = photos.findObjects();
            List<Map<String, Object>> result = new ArrayList<Map<String, Object>>();
            for (DishEntity dish : dishes) {
                if (dish.getId() == null) continue;
                Map<String, Object> item = new LinkedHashMap<String, Object>();
                item.put("id", dish.getId());
                item.put("name", dish.getXiaochimingcheng());
                String object = objects.get(dish.getId());
                if (object == null && originals.containsKey(dish.getId().toString())
                        && !dishUrl(dish.getId(), request).equals(dish.getMeishitupian())) object = "";
                File custom = dishFile(dish.getId(), object);
                item.put("custom", custom != null);
                item.put("canReset", object == null ? originals.containsKey(dish.getId().toString()) : !object.isEmpty());
                item.put("imageUrl", custom != null ? dishUrl(dish.getId(), request) : normalizeOldPhoto(dish.getMeishitupian(), request));
                item.put("updatedAt", custom == null ? 0L : custom.lastModified());
                result.add(item);
            }
            return R.ok().put("data", result);
        } catch (Exception ex) { return R.error(500, "读取菜品失败 / Ошибка загрузки блюд"); }
    }

    @RequestMapping(value = "/admin/dish-upload", method = RequestMethod.POST)
    public R dishUpload(@RequestParam("id") Long id, @RequestParam("file") MultipartFile file, HttpServletRequest request) {
        if (!admin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        if (id == null || id.longValue() <= 0) return R.error(400, "无效菜品 / Неверное блюдо");
        try {
            ImageCodec.Image image = ImageCodec.encode(file, false);
            if (!photos.replace(id, image, mediaDir(), dishUrl(id,request), originals().getProperty(id.toString())))
                return R.error(404, "菜品不存在 / Блюдо не найдено");
            return R.ok("菜品图片已更新 / Фото блюда обновлено").put("url", dishUrl(id, request));
        } catch (IOException ex) { return R.error(400, "无法处理图片，请检查格式和尺寸 / Проверьте формат и размер фото"); }
        catch (Exception ex) { return R.error(500, "更新失败，请查看日志 / Ошибка сохранения"); }
    }

    @RequestMapping(value = "/admin/dish-reset", method = RequestMethod.POST)
    public R dishReset(@RequestParam("id") Long id, HttpServletRequest request) {
        if (!admin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        if (id == null || id.longValue() <= 0) return R.error(400, "无效菜品 / Неверное блюдо");
        try {
            if (!photos.reset(id, dishUrl(id,request), originals().getProperty(id.toString())))
                return R.error(400, "没有保存的原图 / Исходное фото не найдено");
            return R.ok("已恢复原图 / Исходное фото восстановлено");
        } catch (Exception ex) { return R.error(500, "恢复失败 / Ошибка восстановления"); }
    }
}
