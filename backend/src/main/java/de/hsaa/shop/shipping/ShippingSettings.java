package de.hsaa.shop.shipping;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Versandkosten, die der Admin festlegt (Sprint 4, J1, docs/anforderungen/0031). Es gibt genau eine Zeile
 * mit der ID 1, weil der ganze Shop dieselben Versandkosten hat.
 */
@Entity
@Table(name = "shipping_settings")
public class ShippingSettings {

	static final Long ONLY_ID = 1L;

	@Id
	private Long id = ONLY_ID;

	/** Versandkosten pro Bestellung in Euro. */
	@Column(nullable = false, precision = 6, scale = 2)
	private BigDecimal cost;

	/** Ab diesem Bestellwert ist der Versand kostenlos. */
	@Column(nullable = false, precision = 6, scale = 2)
	private BigDecimal freeFrom;

	protected ShippingSettings() {
		// für JPA
	}

	public ShippingSettings(BigDecimal cost, BigDecimal freeFrom) {
		this.cost = cost;
		this.freeFrom = freeFrom;
	}

	/**
	 * Versandkosten für eine Bestellung. {@code goodsValue} ist der Warenwert nach Abzug des Rabatts.
	 * Genau der Grenzwert reicht schon: "ab 50 €" heißt, bei 50,00 € ist der Versand frei.
	 */
	public BigDecimal costFor(BigDecimal goodsValue) {
		return goodsValue.compareTo(freeFrom) >= 0 ? BigDecimal.ZERO : cost;
	}

	void change(BigDecimal cost, BigDecimal freeFrom) {
		this.cost = cost;
		this.freeFrom = freeFrom;
	}

	public BigDecimal getCost() {
		return cost;
	}

	public BigDecimal getFreeFrom() {
		return freeFrom;
	}
}
