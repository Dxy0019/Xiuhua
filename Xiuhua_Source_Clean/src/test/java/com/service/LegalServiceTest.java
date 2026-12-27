package com.service;

import com.service.LegalService.Offer;
import com.service.LegalService.Preference;
import com.service.LegalService.Terms;
import java.util.Map;
import org.junit.Test;
import static org.junit.Assert.*;

public class LegalServiceTest {
    private static final String VERSION = "2026-12-27.1";

    @Test public void requiresExactLanguageAndCurrentDocumentBeforeAccepting() {
        for (String language : new String[]{"zh", "ru"}) {
            assertEquals(language, new Terms(VERSION, language).language());
            assertEquals(VERSION, new Offer(VERSION, language).version());
            for (String stale : new String[]{null, "", "2026-12-26.1", VERSION+" "}) {
                assertThrows(IllegalArgumentException.class, () -> new Terms(stale, language));
                assertThrows(IllegalArgumentException.class, () -> new Offer(stale, language));
                assertThrows(IllegalArgumentException.class, () -> new Preference("marketing", true, stale, language));
            }
        }
        for (String invalid : new String[]{null, "", "RU", "en", "zh-CN"}) {
            assertThrows(IllegalArgumentException.class, () -> new Terms(VERSION, invalid));
            assertThrows(IllegalArgumentException.class, () -> new Offer(VERSION, invalid));
            assertThrows(IllegalArgumentException.class, () -> new Preference("consent", true, VERSION, invalid));
        }
    }

    @Test public void optionalDecisionsAreIndependentAndCannotAlterContracts() {
        for (String document : new String[]{"consent", "marketing"}) {
            for (boolean choice : new boolean[]{true, false}) {
                Preference decision = Preference.parse(Map.of("document", document, "accepted", choice,
                        "version", VERSION, "legalLanguage", "zh"));
                assertEquals(new Preference(document, choice, VERSION, "zh"), decision);
            }
        }
        for (String document : new String[]{"terms", "offer", "other"})
            assertThrows(IllegalArgumentException.class, () -> new Preference(document, true, VERSION, "ru"));
        for (Object invalid : new Object[]{"true", 1, "false", 0})
            assertThrows(IllegalArgumentException.class, () -> Preference.parse(Map.of("document", "consent",
                    "accepted", invalid, "version", VERSION, "legalLanguage", "ru")));
        assertThrows(IllegalArgumentException.class, () -> Preference.parse(Map.of("document", "marketing",
                "version", VERSION, "legalLanguage", "ru")));
    }
}
