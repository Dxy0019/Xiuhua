package com.service;

import com.entity.AddressEntity;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Spring wraps each service call in one transaction. Lock the owner even for the first address. */
@Service
public class AddressBookService {
    private final JdbcTemplate db;
    public AddressBookService(DataSource source) { db = new JdbcTemplate(source); }

    private boolean lockOwner(long user) {
        return !db.queryForList("SELECT id FROM customers WHERE id=? FOR UPDATE", Long.class, user).isEmpty();
    }

    public boolean saveAddress(AddressEntity address, boolean create) {
        long user = address.getUserid();
        if (!lockOwner(user)) return false;
        if (!create && db.queryForList("SELECT id FROM address WHERE userid=? AND id=? FOR UPDATE",
                Long.class,user,address.getId()).isEmpty()) return false;
        if ("是".equals(address.getIsdefault())) {
            db.update("UPDATE address SET isdefault='否' WHERE userid=? AND isdefault='是' AND (? IS NULL OR id<>?)",
                    user,address.getId(),address.getId());
        }
        if (create) {
            if (db.update("INSERT INTO address(userid,address,name,phone,isdefault) VALUES (?,?,?,?,?)",
                    user,address.getAddress(),address.getName(),address.getPhone(),address.getIsdefault()) != 1)
                throw new IllegalStateException("Address insert failed");
            // The transaction holds this JDBC connection until the default and insert commit together.
            address.setId(db.queryForObject("SELECT LAST_INSERT_ID()",Long.class));
        } else {
            // The row is locked above. A write of identical values can report zero changed rows.
            db.update("UPDATE address SET address=?,name=?,phone=?,isdefault=? WHERE userid=? AND id=?",
                address.getAddress(),address.getName(),address.getPhone(),address.getIsdefault(),user,address.getId());
        }
        return true;
    }

    public boolean deleteAddresses(long user, boolean admin, List<Long> ids) {
        if (!admin && !lockOwner(user)) return false;
        String where = " FROM address WHERE id IN (" + String.join(",", Collections.nCopies(ids.size(), "?")) + ")";
        List<Long> args = new ArrayList<>(ids);
        if (!admin) { where += " AND userid=?"; args.add(user); }
        List<Long> owned = db.queryForList("SELECT id" + where + " ORDER BY id FOR UPDATE", Long.class,args.toArray());
        if (owned.size() != ids.size()) return false;
        if (db.update("DELETE" + where,args.toArray()) != owned.size()) throw new IllegalStateException("Address delete failed");
        return true;
    }
}
