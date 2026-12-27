package com.service.media;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.UUID;
import java.util.logging.Logger;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Only the pointer becomes visible at commit. A failed operation never overwrites an old file. */
@Service
public class DishMediaService {
    private static final String OBJECTS = "SELECT dish_id,COALESCE(MAX(CASE WHEN active_dish_id IS NOT NULL "+
            "THEN object_name END),'') AS current_name FROM xiuhua_dish_media ";
    private final JdbcTemplate db;
    public DishMediaService(DataSource source) { db = new JdbcTemplate(source); }

    // null = no metadata (old storage); empty = restored to original.
    public String findObject(long id) {
        List<String> rows=db.query(OBJECTS+"WHERE dish_id=? GROUP BY dish_id",
                (rs,i)->rs.getString(2),id);
        return rows.isEmpty() ? null : rows.get(0);
    }
    public boolean isLegacyActive(long id, String url) {
        return db.queryForObject("SELECT COUNT(*) FROM dishes WHERE id=? AND meishitupian=?",
                Integer.class,id,url)==1;
    }

    public Map<Long,String> findObjects() {
        Map<Long,String> result=new HashMap<>();
        db.query(OBJECTS+"GROUP BY dish_id",rs->{ result.put(rs.getLong(1),rs.getString(2)); });
        return result;
    }

    private List<String> lockDish(long id) {
        return db.queryForList("SELECT meishitupian FROM dishes WHERE id=? FOR UPDATE",String.class,id);
    }
    private List<String> lockOriginal(long id) {
        return db.queryForList("SELECT original_path FROM xiuhua_dish_media WHERE active_dish_id=? FOR UPDATE",
                String.class,id);
    }
    private void retire(long id) {
        db.update("UPDATE xiuhua_dish_media SET active_dish_id=NULL,retired_at=CURRENT_TIMESTAMP "+
                "WHERE active_dish_id=?",id);
    }

    public boolean replace(long id, ImageCodec.Image image, Path directory, String url, String legacyOriginal) {
        List<String> dish=lockDish(id);
        if (dish.isEmpty()) return false;
        List<String> previous=lockOriginal(id);
        String original=previous.isEmpty() ? dish.get(0) : previous.get(0);
        if (previous.isEmpty() && url.equals(original)) {
            if (legacyOriginal==null) throw new IllegalStateException("Missing original photo record");
            original=legacyOriginal;
        }
        String object=stage(id,image,directory);
        retire(id);
        db.update("INSERT INTO xiuhua_dish_media(object_name,dish_id,active_dish_id,original_path,"+
                "file_sha256,byte_count) VALUES(?,?,?,?,?,?)",object,id,id,original,digest(image.bytes()),image.bytes().length);
        db.update("UPDATE dishes SET meishitupian=? WHERE id=?",url,id);
        return true;
    }

    public boolean reset(long id, String url, String legacyOriginal) {
        List<String> dish=lockDish(id);
        if (dish.isEmpty() || !url.equals(dish.get(0))) return false;
        List<String> previous=lockOriginal(id);
        if (previous.isEmpty() && legacyOriginal==null) return false;
        retire(id);
        db.update("UPDATE dishes SET meishitupian=? WHERE id=?",previous.isEmpty()?legacyOriginal:previous.get(0),id);
        return true;
    }

    private static String digest(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
    }

    private static String stage(long id, ImageCodec.Image image, Path directory) {
        if (!TransactionSynchronizationManager.isActualTransactionActive())
            throw new IllegalStateException("Missing media transaction");
        String object="dish-"+id+"-"+UUID.randomUUID()+"."+image.ext();
        Path file=directory.resolve(object);
        try {
            Files.createFile(file);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status!=STATUS_ROLLED_BACK) return;
                    try { Files.deleteIfExists(file); }
                    catch (IOException failed) {
                        Logger.getLogger(DishMediaService.class.getName()).warning("media.rollback.cleanup_failed");
                    }
                }
            });
            Files.write(file,image.bytes());
            if (!digest(Files.readAllBytes(file)).equals(digest(image.bytes())))
                throw new IOException("Image verification failed");
            return object;
        } catch (IOException e) { throw new UncheckedIOException(e); }
    }
}
