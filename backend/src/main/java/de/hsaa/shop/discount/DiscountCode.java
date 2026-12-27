package de.hsaa.shop.discount;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Ein Rabattcode wie "HYROX10" (Sprint 3, G2, docs/anforderungen/0024): Prozent oder ein fester Betrag auf
 * die ganze Bestellung, im Zeitraum von {@code validFrom} bis einschließlich {@code validUntil}, optional
 * begrenzt auf eine Anzahl Einlösungen. Jeder Kunde kann einen Code nur einmal einlösen, das prüft
 * {@link DiscountService#redeem}.
 */
@Entity
@Table(name = "discount_code")
public class DiscountCode {

	private static final DateTimeFormatter GERMAN_DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy");

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** Immer in Großbuchstaben gespeichert, damit "hyrox10" und "HYROX10" derselbe Code sind. */
	@Column(nullable = false, unique = true, length = 20)
	private String code;

	/** Rabatt in Prozent. 0, wenn der Code einen festen Betrag hat. */
	@Column(nullable = false)
	private int percent;

	/** Fester Rabatt in Euro, z. B. 5,00. null, wenn der Code in Prozent rechnet. */
	@Column(precision = 6, scale = 2)
	private BigDecimal amount;

	@Column(nullable = false)
	private LocalDate validFrom;

	@Column(nullable = false)
	private LocalDate validUntil;

	/** null = beliebig oft einlösbar. */
	private Integer maxUses;

	@Column(nullable = false)
	private int timesUsed;

	/** Der Admin kann einen Code sofort abschalten, ohne ihn zu löschen. */
	@Column(nullable = false)
	private boolean active = true;

	@Column(nullable = false)
	private Instant createdAt;

	protected DiscountCode() {
		// für JPA
	}

	/** Code in Prozent, z. B. 10 % auf alles. */
	public DiscountCode(String code, int percent, LocalDate validFrom, LocalDate validUntil, Integer maxUses) {
		this(code, percent, null, validFrom, validUntil, maxUses);
	}

	/** Code mit festem Betrag, z. B. 5 € auf alles. */
	public DiscountCode(String code, BigDecimal amount, LocalDate validFrom, LocalDate validUntil, Integer maxUses) {
		this(code, 0, amount, validFrom, validUntil, maxUses);
	}

	private DiscountCode(String code, int percent, BigDecimal amount, LocalDate validFrom, LocalDate validUntil,
			Integer maxUses) {
		this.code = code;
		this.percent = percent;
		this.amount = amount;
		this.validFrom = validFrom;
		this.validUntil = validUntil;
		this.maxUses = maxUses;
		this.createdAt = Instant.now();
	}

	/** Warum der Code heute nicht einlösbar ist, oder null, wenn er gilt. */
	public String problem(LocalDate today) {
		if (!active) {
			return "Dieser Rabattcode ist nicht mehr gültig.";
		}
		if (today.isBefore(validFrom)) {
			return "Dieser Rabattcode gilt erst ab " + validFrom.format(GERMAN_DATE) + ".";
		}
		if (today.isAfter(validUntil)) {
			return "Dieser Rabattcode ist abgelaufen.";
		}
		if (maxUses != null && timesUsed >= maxUses) {
			return "Dieser Rabattcode wurde schon zu oft eingelöst.";
		}
		return null;
	}

	/**
	 * So viel Euro spart der Code bei dieser Zwischensumme. Ein fester Betrag wird höchstens so groß wie
	 * die Bestellung selbst, damit nie eine negative Summe herauskommt.
	 */
	public BigDecimal discountFor(BigDecimal subtotal) {
		if (amount != null) {
			return amount.min(subtotal);
		}
		return subtotal.multiply(BigDecimal.valueOf(percent))
				.divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
	}

	void use() {
		timesUsed++;
	}

	/** Bestellung storniert: Die Einlösung zählt nicht mehr. */
	void giveBack() {
		timesUsed = Math.max(0, timesUsed - 1);
	}

	public Long getId() {
		return id;
	}

	public String getCode() {
		return code;
	}

	/** Prozent, oder null bei einem Code mit festem Betrag. */
	public Integer getPercent() {
		return amount == null ? percent : null;
	}

	/** Fester Betrag in Euro, oder null bei einem Prozent-Code. */
	public BigDecimal getAmount() {
		return amount;
	}

	public LocalDate getValidFrom() {
		return validFrom;
	}

	public LocalDate getValidUntil() {
		return validUntil;
	}

	public Integer getMaxUses() {
		return maxUses;
	}

	public int getTimesUsed() {
		return timesUsed;
	}

	public boolean isActive() {
		return active;
	}

	void setActive(boolean active) {
		this.active = active;
	}

	void setValidUntil(LocalDate validUntil) {
		this.validUntil = validUntil;
	}
}
