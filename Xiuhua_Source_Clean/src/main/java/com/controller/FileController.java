package com.controller;

import com.service.media.ImageCodec;

import com.service.CustomerService;
import com.utils.R;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/file")
public class FileController {
    private static final Pattern PUBLIC_IMAGE = Pattern.compile("[A-Za-z0-9_-]{1,128}\\.(?:jpg|jpeg|png)");
    private static final Pattern AVATAR = Pattern.compile("[a-f0-9]{32}");
    private static final String PREFIX = "file/avatar/";
    @Autowired private CustomerService customers;

    private static Path avatarDirectory(long user) throws IOException {
        return SiteMediaController.mediaDir().resolve("avatars").resolve(Long.toString(user));
    }

    private static Path publicDirectory(HttpServletRequest request) throws IOException {
        String path = request.getServletContext().getRealPath("/upload");
        if (path == null) throw new IOException("Upload directory unavailable");
        return Paths.get(path);
    }

    private static Path findAvatar(long user, String name) throws IOException {
        if (!AVATAR.matcher(name).matches()) return null;
        Path dir = avatarDirectory(user);
        for (String extension : new String[]{".jpg", ".png"}) {
            Path image = dir.resolve(name + extension);
            if (Files.isRegularFile(image, LinkOption.NOFOLLOW_LINKS)) return image;
        }
        return null;
    }

    static boolean ownsAvatar(long user, String value) {
        try {
            return value.startsWith(PREFIX) && findAvatar(user, value.substring(PREFIX.length())) != null;
        } catch (IOException ex) { return false; }
    }

    // Keep the saved avatar and recent previews while bounding per-customer storage.
    private synchronized boolean savePreview(long user, String name, byte[] bytes) throws IOException {
        Path dir = Files.createDirectories(avatarDirectory(user));
        String active = customers.selectById(user).getXiangpian();
        int count = 0;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(dir)) {
            for (Path item : files) {
                String filename = item.getFileName().toString();
                if (!filename.matches("[a-f0-9]{32}\\.(jpg|png)")) continue;
                if (!(PREFIX + filename.substring(0,32)).equals(active) &&
                        Files.getLastModifiedTime(item).toMillis() < System.currentTimeMillis() - 86400000L) {
                    Files.deleteIfExists(item);
                } else count++;
            }
        }
        if (count >= 12) return false;
        Files.write(dir.resolve(name), bytes, StandardOpenOption.CREATE_NEW);
        return true;
    }

    @PostMapping("/upload")
    public R upload(@RequestParam("file") MultipartFile file, HttpServletRequest request) {
        boolean customer = "yonghu".equals(request.getAttribute("tableName"));
        if (customer && file.getSize() > 5 * 1024 * 1024) return R.error(413, "图片过大 / Слишком большой файл");
        try {
            ImageCodec.Image image = ImageCodec.encode(file, customer);
            String key = UUID.randomUUID().toString().replace("-", "");
            String name = key + "." + image.ext();
            if (customer) {
                long user = (Long)request.getAttribute("userId");
                if (!savePreview(user, name, image.bytes())) return R.error(429, "今日上传过多 / Лимит загрузок");
                return R.ok().put("avatarPath", PREFIX + key);
            }
            if (!"users".equals(request.getAttribute("tableName"))) return R.error(403,"无权限");
            Path dir = Files.createDirectories(publicDirectory(request));
            Files.write(dir.resolve(name), image.bytes(), StandardOpenOption.CREATE_NEW);
            return R.ok().put("file", name);
        } catch (IOException ex) {
            return R.error(400, "无法保存图片 / Не удалось сохранить изображение");
        }
    }

    @GetMapping("/avatar/{name}")
    public void avatar(@PathVariable("name") String name, HttpServletRequest request,
                       HttpServletResponse response) throws IOException {
        long user = (Long)request.getAttribute("userId");
        send(findAvatar(user, name), response);
    }

    @GetMapping("/download")
    public void download(@RequestParam("fileName") String name, HttpServletRequest request,
                         HttpServletResponse response) throws IOException {
        if (!PUBLIC_IMAGE.matcher(name).matches()) { response.sendError(404); return; }
        response.setHeader("Content-Disposition", "attachment; filename=\"" + name + "\"");
        send(publicDirectory(request).resolve(name), response);
    }

    private static void send(Path image, HttpServletResponse response) throws IOException {
        if (image == null || !Files.isRegularFile(image, LinkOption.NOFOLLOW_LINKS)) {
            response.sendError(404);
            return;
        }
        response.setContentType(image.toString().endsWith(".png") ? "image/png" : "image/jpeg");
        try (InputStream stream = Files.newInputStream(image, LinkOption.NOFOLLOW_LINKS)) {
            org.springframework.util.StreamUtils.copy(stream, response.getOutputStream());
        }
    }
}
