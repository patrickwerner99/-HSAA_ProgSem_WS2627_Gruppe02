package de.hsaa.shop.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import de.hsaa.shop.account.AppUser;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

/**
 * Eine Bestellung. Heißt ShopOrder, weil "order" in SQL ein reserviertes Wort ist.
 * Preise und Namen werden beim Bestellen in die Positionen kopiert: Ändert der Admin später
 * den Preis oder löscht ein Produkt, bleibt die Bestellung trotzdem unverändert.
 */
@Entity
@Table(name = "shop_order")
public class ShopOrder {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(optional = false, fetch = FetchType.LAZY)
	@JoinColumn(name = "customer_id", nullable = false)
	private AppUser customer;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private OrderStatus status;

	/** Was der Kunde bezahlt: Positionen minus Rabatt plus Versand. */
	@Column(nullable = false, precision = 10, scale = 2)
	private BigDecimal total;

	@Column(nullable = false)
	private Instant createdAt;

	@Column(nullable = false)
	private Instant updatedAt;

	/** Lieferadresse, beim Bestellen kopiert (0017). Bei Bestellungen aus Sprint 2 leer. */
	@Embedded
	private DeliveryAddress deliveryAddress;

	/** Eingelöster Rabattcode (G2), kopiert wie die Preise. null = ohne Rabatt. */
	@Column(length = 20)
	private String discountCode;

	/** Prozent des Codes, oder null bei einem Code mit festem Betrag. */
	private Integer discountPercent;

	/** So viel Euro hat der Code gespart. */
	@Column(precision = 10, scale = 2)
	private BigDecimal discountAmount;

	/** Versandkosten beim Bestellen (J1), kopiert wie die Preise. null bei Bestellungen von vor Sprint 4. */
	@Column(precision = 6, scale = 2)
	private BigDecimal shippingCost;

	@OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("id")
	private List<OrderLine> lines = new ArrayList<>();

	protected ShopOrder() {
		// für JPA
	}

	public ShopOrder(AppUser customer, DeliveryAddress deliveryAddress) {
		this.customer = customer;
		this.deliveryAddress = deliveryAddress;
		this.status = OrderStatus.RECEIVED;
		this.total = BigDecimal.ZERO;
		this.createdAt = Instant.now();
		this.updatedAt = this.createdAt;
	}

	/** Position hinzufügen; die Gesamtsumme rechnet immer der Server (B3). */
	public void addLine(OrderLine line) {
		line.setOrder(this);
		lines.add(line);
		total = total.add(line.getLineTotal());
	}

	/**
	 * Rabatt auf die ganze Bestellung (G2). Erst aufrufen, wenn alle Positionen drin sind.
	 * Der Betrag kommt aus {@code DiscountCode.discountFor}.
	 */
	public void applyDiscount(String code, Integer percent, BigDecimal amount) {
		this.discountCode = code;
		this.discountPercent = percent;
		this.discountAmount = amount;
		this.total = total.subtract(amount);
	}

	/** Versandkosten dazurechnen (J1). Als Letztes aufrufen, weil die Grenze vom Warenwert nach Rabatt abhängt. */
	public void applyShipping(BigDecimal cost) {
		this.shippingCost = cost;
		this.total = total.add(cost);
	}

	public BigDecimal getShippingCost() {
		return shippingCost == null ? BigDecimal.ZERO : shippingCost;
	}

	/** Was der Kunde für die Ware bezahlt hat: nach Rabatt, ohne Versand. */
	public BigDecimal getGoodsTotal() {
		return total.subtract(getShippingCost());
	}

	/** Summe der Positionen vor Rabatt, ohne Versand. */
	public BigDecimal getSubtotal() {
		return discountAmount == null ? getGoodsTotal() : getGoodsTotal().add(discountAmount);
	}

	public String getDiscountCode() {
		return discountCode;
	}

	public Integer getDiscountPercent() {
		return discountPercent;
	}

	public BigDecimal getDiscountAmount() {
		return discountAmount;
	}

	public Long getId() {
		return id;
	}

	public AppUser getCustomer() {
		return customer;
	}

	public OrderStatus getStatus() {
		return status;
	}

	public void setStatus(OrderStatus status) {
		this.status = status;
		this.updatedAt = Instant.now();
	}

	public BigDecimal getTotal() {
		return total;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	/** null, wenn die Bestellung keine Adresse hat (ältere Bestellungen). */
	public DeliveryAddress getDeliveryAddress() {
		return deliveryAddress == null || deliveryAddress.isEmpty() ? null : deliveryAddress;
	}

	public List<OrderLine> getLines() {
		return lines;
	}
}
