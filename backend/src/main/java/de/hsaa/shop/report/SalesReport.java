package de.hsaa.shop.report;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Überblick für einen Zeitraum (L1). Beide Tage zählen mit.
 *
 * @param orderCount Bestellungen ohne stornierte
 * @param revenue    was Kunden dafür bezahlt haben, nach Rabatt und mit Versand
 * @param refunded   was davon über Retouren erstattet wurde
 */
public record SalesReport(LocalDate from, LocalDate to, long orderCount, BigDecimal revenue, BigDecimal refunded) {
}
