package de.hsaa.shop.common;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** "Heute" und "jetzt" im Shop. Sale-Zeiträume und Rabattcodes gelten nach deutscher Zeit, egal wo der Server läuft. */
public final class ShopTime {

	public static final ZoneId ZONE = ZoneId.of("Europe/Berlin");

	private ShopTime() {
	}

	public static LocalDate today() {
		return LocalDate.now(ZONE);
	}

	/** Datum und Uhrzeit in Deutschland, für den Sale mit Uhrzeit (G1). */
	public static LocalDateTime now() {
		return LocalDateTime.now(ZONE);
	}
}
