package de.hsaa.shop.review;

/**
 * Stand einer Bewertung (Sprint 4, K2, ADR-0016). Neue Bewertungen sind sofort sichtbar; der Admin prüft sie
 * danach und blendet unpassende aus.
 */
public enum ReviewStatus {

	/** Noch von keinem Admin angesehen, aber schon sichtbar. */
	NEW,
	/** Geprüft und in Ordnung. */
	APPROVED,
	/** Ausgeblendet: nicht sichtbar und nicht im Durchschnitt. */
	HIDDEN
}
