package com.service;

import java.util.Map;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Decisions are appended inside the transaction that creates the identity, session or order. */
@Service
public class LegalService {
    public static final String VERSION = "2026-12-27.1";
    public static final String TERMS_ERROR = "请阅读并接受最新版用户协议 / Примите актуальное пользовательское соглашение";
    private final JdbcTemplate db;

    public LegalService(DataSource source) {
        db = new JdbcTemplate(source);
    }

    private static boolean current(String version, String language) {
        return VERSION.equals(version) && ("zh".equals(language) || "ru".equals(language));
    }

    public record Terms(String version, String language) {
        public Terms {
            if (!current(version, language)) throw new IllegalArgumentException(TERMS_ERROR);
        }
    }

    public record Offer(String version, String language) {
        public Offer {
            if (!current(version, language))
                throw new IllegalArgumentException("请阅读并接受最新版要约 / Примите актуальную оферту");
        }
    }

    public record Preference(String document, boolean accepted, String version, String language) {
        public static Preference parse(Map<String,Object> input) {
            // JSON strings and numbers cannot be coerced into an affirmative decision.
            if (!(input.get("document") instanceof String document)
                    || !(input.get("accepted") instanceof Boolean accepted)
                    || !(input.get("version") instanceof String version)
                    || !(input.get("legalLanguage") instanceof String language))
                throw new IllegalArgumentException("请确认选择 / Подтвердите выбор");
            return new Preference(document, accepted, version, language);
        }

        public Preference {
            if (!("consent".equals(document) || "marketing".equals(document)) || !current(version, language))
                throw new IllegalArgumentException("请核对最新同意书 / Проверьте актуальную версию согласия");
        }
    }

    private void append(long userId, String document, String version, String language, boolean accepted, String prefix) {
        if (db.update("INSERT INTO xiuhua_legal_events " +
                "(user_id,document_code,document_version,legal_language,accepted,order_prefix) VALUES (?,?,?,?,?,?)",
                userId, document, version, language, accepted, prefix) != 1)
            throw new IllegalStateException("Decision was not persisted");
    }

    public void acceptTerms(long userId, Terms terms) {
        append(userId, "terms", terms.version(), terms.language(), true, null);
    }

    public void acceptOffer(long userId, Offer offer, String prefix) {
        append(userId, "offer", offer.version(), offer.language(), true, prefix);
    }

    private boolean accepted(long userId, String document) {
        // Never revive an older grant after a withdrawal or a revision of the document.
        return db.query("SELECT accepted,document_version FROM xiuhua_legal_events " +
                "WHERE user_id=? AND document_code=? ORDER BY id DESC LIMIT 1",
                rs -> rs.next() && rs.getBoolean(1) && VERSION.equals(rs.getString(2)), userId, document);
    }

    public Map<String,Boolean> findPreferences(long userId) {
        return Map.of("consent", accepted(userId, "consent"), "marketing", accepted(userId, "marketing"));
    }

    public Map<String,Boolean> updatePreference(long userId, Preference preference) {
        // Serialize decisions even when this customer has no previous event.
        if (db.queryForList("SELECT id FROM customers WHERE id=? FOR UPDATE", Long.class, userId).isEmpty())
            throw new IllegalArgumentException("账号不存在 / Аккаунт не найден");
        if (accepted(userId, preference.document()) != preference.accepted())
            append(userId, preference.document(), preference.version(), preference.language(), preference.accepted(), null);
        return findPreferences(userId);
    }
}
