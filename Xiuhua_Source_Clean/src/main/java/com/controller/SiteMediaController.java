package com.controller;

import com.annotation.IgnoreAuth;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.XiaochixinxiEntity;
import com.service.XiaochixinxiService;
import com.utils.R;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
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

/**
 * Xiuhua V3 media manager. Local-development only: the inherited SSM application
 * has other insecure endpoints and must be hardened before public deployment.
 *
 * All uploaded bytes are decoded and re-encoded as PNG or JPEG. Fixed slot names
 * prevent arbitrary paths. Admin writes require a valid legacy admin token.
 * Persistent storage is outside the exploded WAR and mounted as a Docker volume.
 */
@RestController
@RequestMapping("/site-media")
@SuppressWarnings({"rawtypes", "unchecked"})
public class SiteMediaController {
    private static final long MAX_BYTES = 8L * 1024 * 1024;
    private static final Object WRITE_LOCK = new Object();
    private static final String[] SLOTS = {"hero", "intro-left", "intro-right", "feature", "logo"};
    private static final String[] TITLES = {"首页顶部大图", "餐厅介绍 · 左图", "餐厅介绍 · 右图", "特色横幅", "餐厅 Logo"};
    private static final String[] RU_TITLES = {"Главный баннер", "О ресторане · слева", "О ресторане · справа", "Фото в блоке", "Логотип"};
    private static final String[] NOTES = {"推荐横向照片，1920×1080 或更高", "推荐竖向照片，800×1000", "推荐竖向照片，800×1000", "推荐横向照片，1400×900", "推荐透明背景 PNG，正方形"};

    @Autowired
    private XiaochixinxiService dishService;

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
    public void dishImage(@PathVariable("id") Long id, HttpServletResponse response) throws IOException {
        if (id == null || id.longValue() <= 0) { response.sendError(404); return; }
        File image = currentFile("dish-" + id);
        if (image == null) { response.sendError(404); return; }
        serveFile(image, response);
    }

    private boolean admin(HttpServletRequest request) {
        // The legacy token interceptor has already verified the Token header.
        return "管理员".equals(request.getAttribute("role"))
                && "users".equals(request.getAttribute("tableName"))
                && request.getAttribute("userId") != null;
    }

    private boolean sameOrigin(HttpServletRequest request) {
        String origin = request.getHeader("Origin");
        if (origin == null || origin.length() == 0) return true; // non-browser clients still need a valid admin token
        try {
            URI uri = new URI(origin);
            String host = request.getHeader("Host");
            if (host == null || uri.getHost() == null) return false;
            String originHost = uri.getHost() + (uri.getPort() >= 0 ? ":" + uri.getPort() : "");
            return originHost.equalsIgnoreCase(host);
        } catch (Exception ex) { return false; }
    }

    @RequestMapping(value = "/admin/status", method = RequestMethod.GET)
    public R status(HttpServletRequest request) {
        return admin(request) ? R.ok().put("admin", true) : R.error(403, "需要管理员权限 / Нужны права администратора");
    }

    static class ValidImage {
        byte[] bytes;
        String ext;
    }

    private ValidImage validateAndEncode(MultipartFile file) throws IOException {
        return validateAndEncode(file, false);
    }

    static ValidImage validateAndEncode(MultipartFile file, boolean avatar) throws IOException {
        if (file == null || file.isEmpty()) throw new IOException("请选择图片 / Выберите фото");
        if (file.getSize() > MAX_BYTES) throw new IOException("图片不能超过 8MB / Максимум 8 МБ");
        byte[] input = file.getBytes();
        if (input.length > MAX_BYTES) throw new IOException("图片不能超过 8MB / Максимум 8 МБ");
        ImageInputStream stream = ImageIO.createImageInputStream(new ByteArrayInputStream(input));
        if (stream == null) throw new IOException("无法读取图片 / Не удалось прочитать изображение");
        BufferedImage image;
        String format;
        try {
            java.util.Iterator<ImageReader> readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw new IOException("仅支持 JPG、PNG / Только JPG и PNG");
            ImageReader reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                format = reader.getFormatName().toLowerCase(java.util.Locale.ROOT);
                if (!(format.equals("jpeg") || format.equals("jpg") || format.equals("png"))) {
                    throw new IOException("仅支持 JPG、PNG / Только JPG и PNG");
                }
                int w = reader.getWidth(0), h = reader.getHeight(0);
                if (w < (avatar ? 1 : 100) || h < (avatar ? 1 : 100) || w > 8000 || h > 8000 || (long)w * h > (avatar ? 4194304L : 36000000L))
                    throw new IOException("图片尺寸不合适（100–8000 像素）/ Неверный размер изображения");
                image = reader.read(0);
            } finally { reader.dispose(); }
        } finally { stream.close(); }
        if (image == null) throw new IOException("图片格式无效 / Неверный формат изображения");
        ValidImage result = new ValidImage();
        result.ext = "png".equals(format) ? "png" : "jpg";
        if ("jpg".equals(result.ext) && image.getType() != BufferedImage.TYPE_INT_RGB) {
            BufferedImage rgb = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
            Graphics2D graphics = rgb.createGraphics();
            graphics.setColor(java.awt.Color.WHITE);
            graphics.fillRect(0, 0, rgb.getWidth(), rgb.getHeight());
            graphics.drawImage(image, 0, 0, null);
            graphics.dispose();
            image = rgb;
        }
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        if (!ImageIO.write(image, result.ext, output)) throw new IOException("无法保存图片 / Не удалось сохранить изображение");
        result.bytes = output.toByteArray();
        if (result.bytes.length > MAX_BYTES * 3) throw new IOException("图片处理后过大 / Слишком большой файл");
        return result;
    }

    private void saveImage(String base, ValidImage image) throws IOException {
        Path dir = mediaDir();
        Path target = dir.resolve(base + "." + image.ext);
        Path temp = Files.createTempFile(dir, "xiuhua-", ".tmp");
        try {
            Files.write(temp, image.bytes);
            try { Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE); }
            catch (AtomicMoveNotSupportedException ex) { Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING); }
            String other = "png".equals(image.ext) ? "jpg" : "png";
            Files.deleteIfExists(dir.resolve(base + "." + other));
        } finally { Files.deleteIfExists(temp); }
    }

    @RequestMapping(value = "/admin/upload", method = RequestMethod.POST)
    public R upload(@RequestParam("slot") String slot, @RequestParam("file") MultipartFile file, HttpServletRequest request) {
        if (!admin(request) || !sameOrigin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        if (!knownSlot(slot)) return R.error(400, "未知图片位置 / Неизвестное место");
        try {
            ValidImage image = validateAndEncode(file);
            synchronized (WRITE_LOCK) { saveImage("site-" + slot, image); }
            return R.ok("上传成功 / Фото сохранено").put("url", slotUrl(slot, request));
        } catch (IOException ex) { return R.error(400, ex.getMessage()); }
    }

    @RequestMapping(value = "/admin/reset", method = RequestMethod.POST)
    public R reset(@RequestParam("slot") String slot, HttpServletRequest request) {
        if (!admin(request) || !sameOrigin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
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

    private void saveOriginals(Properties props) throws IOException {
        Path dir = mediaDir();
        Path temp = Files.createTempFile(dir, "dish-originals-", ".tmp");
        try {
            OutputStream out = Files.newOutputStream(temp);
            try { props.store(out, "Xiuhua Restaurant - original dish photo paths"); } finally { out.close(); }
            try { Files.move(temp, dir.resolve("dish-originals.properties"), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE); }
            catch (AtomicMoveNotSupportedException ex) { Files.move(temp, dir.resolve("dish-originals.properties"), StandardCopyOption.REPLACE_EXISTING); }
        } finally { Files.deleteIfExists(temp); }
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
            List<XiaochixinxiEntity> dishes = dishService.selectList(new EntityWrapper<XiaochixinxiEntity>());
            Properties originals = originals();
            List<Map<String, Object>> result = new ArrayList<Map<String, Object>>();
            for (XiaochixinxiEntity dish : dishes) {
                if (dish.getId() == null) continue;
                Map<String, Object> item = new LinkedHashMap<String, Object>();
                item.put("id", dish.getId());
                item.put("name", dish.getXiaochimingcheng());
                File custom = currentFile("dish-" + dish.getId());
                item.put("custom", custom != null);
                item.put("canReset", originals.containsKey(String.valueOf(dish.getId())));
                item.put("imageUrl", custom != null ? dishUrl(dish.getId(), request) : normalizeOldPhoto(dish.getMeishitupian(), request));
                item.put("updatedAt", custom == null ? 0L : custom.lastModified());
                result.add(item);
            }
            return R.ok().put("data", result);
        } catch (Exception ex) { return R.error(500, "读取菜品失败 / Ошибка загрузки блюд"); }
    }

    @RequestMapping(value = "/admin/dish-upload", method = RequestMethod.POST)
    public R dishUpload(@RequestParam("id") Long id, @RequestParam("file") MultipartFile file, HttpServletRequest request) {
        if (!admin(request) || !sameOrigin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        if (id == null || id.longValue() <= 0) return R.error(400, "无效菜品 / Неверное блюдо");
        try {
            ValidImage image = validateAndEncode(file);
            synchronized (WRITE_LOCK) {
                XiaochixinxiEntity dish = dishService.selectById(id);
                if (dish == null) return R.error(404, "菜品不存在 / Блюдо не найдено");
                Properties props = originals();
                String key = String.valueOf(id);
                if (!props.containsKey(key)) {
                    props.setProperty(key, normalizeOldPhoto(dish.getMeishitupian(), request));
                    saveOriginals(props);
                }
                saveImage("dish-" + id, image);
                dish.setMeishitupian(dishUrl(id, request));
                if (!dishService.updateById(dish)) return R.error(500, "保存数据库失败 / Ошибка базы данных");
            }
            return R.ok("菜品图片已更新 / Фото блюда обновлено").put("url", dishUrl(id, request));
        } catch (IOException ex) { return R.error(400, ex.getMessage()); }
        catch (Exception ex) { return R.error(500, "更新失败，请查看日志 / Ошибка сохранения"); }
    }

    @RequestMapping(value = "/admin/dish-reset", method = RequestMethod.POST)
    public R dishReset(@RequestParam("id") Long id, HttpServletRequest request) {
        if (!admin(request) || !sameOrigin(request)) return R.error(403, "需要管理员权限 / Нет доступа");
        if (id == null || id.longValue() <= 0) return R.error(400, "无效菜品 / Неверное блюдо");
        try {
            synchronized (WRITE_LOCK) {
                XiaochixinxiEntity dish = dishService.selectById(id);
                if (dish == null) return R.error(404, "菜品不存在 / Блюдо не найдено");
                Properties props = originals();
                String key = String.valueOf(id);
                if (!props.containsKey(key)) return R.error(400, "没有保存的原图 / Исходное фото не найдено");
                dish.setMeishitupian(props.getProperty(key));
                if (!dishService.updateById(dish)) return R.error(500, "保存数据库失败 / Ошибка базы данных");
                Files.deleteIfExists(mediaDir().resolve("dish-" + id + ".png"));
                Files.deleteIfExists(mediaDir().resolve("dish-" + id + ".jpg"));
                props.remove(key);
                saveOriginals(props);
            }
            return R.ok("已恢复原图 / Исходное фото восстановлено");
        } catch (Exception ex) { return R.error(500, "恢复失败 / Ошибка восстановления"); }
    }
}
