package com.service;

import com.service.media.ImageCodec;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import org.junit.Test;
import static org.junit.Assert.*;
import org.springframework.web.multipart.MultipartFile;

public class ImageCodecTest {
    private static MultipartFile input(byte[] bytes) {
        return new MultipartFile() {
            public String getName() { return "test"; }
            public String getOriginalFilename() { return "test.jpg"; }
            public String getContentType() { return "image/jpeg"; }
            public long getSize() { return bytes.length; }
            public boolean isEmpty() { return bytes.length==0; }
            public byte[] getBytes() { return bytes; }
            public java.io.InputStream getInputStream() { return new java.io.ByteArrayInputStream(bytes); }
            public void transferTo(java.io.File out) { throw new UnsupportedOperationException(); }
        };
    }

    private static MultipartFile sample(int width,String format) throws IOException {
        ByteArrayOutputStream output=new ByteArrayOutputStream();
        assertTrue(ImageIO.write(new BufferedImage(width,100,BufferedImage.TYPE_INT_RGB),format,output));
        return input(output.toByteArray());
    }

    @Test public void checksDecodedTypeAndDimensions() throws IOException {
        assertEquals("png",ImageCodec.encode(sample(100,"png"),false).ext());
        assertEquals("jpg",ImageCodec.encode(sample(100,"jpg"),false).ext());
        assertEquals("png",ImageCodec.encode(sample(1,"png"),true).ext());
        assertThrows(IOException.class,()->ImageCodec.encode(sample(99,"png"),false));
        assertThrows(IOException.class,()->ImageCodec.encode(sample(100,"gif"),false));
        assertThrows(IOException.class,()->ImageCodec.encode(input(new byte[]{1,2,3}),false));
        assertThrows(IOException.class,()->ImageCodec.encode(input(new byte[8388609]),false));
    }
}
