package com.service.media;

import org.springframework.web.multipart.MultipartFile;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

/** Decode untrusted input and store only a newly encoded PNG or JPEG. */
public final class ImageCodec {
    private ImageCodec() {}
    private static final long MAX_BYTES = 8L * 1024 * 1024;
    public record Image(byte[] bytes, String ext) {}

    public static Image encode(MultipartFile file, boolean avatar) throws IOException {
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
        String ext = "png".equals(format) ? "png" : "jpg";
        if ("jpg".equals(ext) && image.getType() != BufferedImage.TYPE_INT_RGB) {
            BufferedImage rgb = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
            Graphics2D graphics = rgb.createGraphics();
            graphics.setColor(java.awt.Color.WHITE);
            graphics.fillRect(0, 0, rgb.getWidth(), rgb.getHeight());
            graphics.drawImage(image, 0, 0, null);
            graphics.dispose();
            image = rgb;
        }
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        if (!ImageIO.write(image, ext, output)) throw new IOException("无法保存图片 / Не удалось сохранить изображение");
        byte[] bytes = output.toByteArray();
        if (bytes.length > MAX_BYTES * 3) throw new IOException("图片处理后过大 / Слишком большой файл");
        return new Image(bytes, ext);
    }
}
