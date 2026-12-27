package de.hsaa.shop.wishlist;

import java.math.BigDecimal;
import java.time.Instant;

import de.hsaa.shop.account.AppUser;
import de.hsaa.shop.product.Product;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Ein gemerktes Produkt (Sprint 4, M1, docs/anforderungen/0035, ADR-0017). Der Preis beim Merken wird
 * mitgespeichert, damit die Merkliste zeigen kann, ob das Produkt seitdem günstiger geworden ist.
 */
@Entity
@Table(name = "wishlist_item", uniqueConstraints = @UniqueConstraint(columnNames = { "customer_id", "product_id" }))
public class WishlistItem {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(optional = false, fetch = FetchType.LAZY)
	@JoinColumn(name = "customer_id", nullable = false)
	private AppUser customer;

	@ManyToOne(optional = false, fetch = FetchType.LAZY)
	@JoinColumn(name = "product_id", nullable = false)
	private Product product;

	@Column(nullable = false, precision = 6, scale = 2)
	private BigDecimal priceWhenAdded;

	@Column(nullable = false)
	private Instant addedAt;

	protected WishlistItem() {
		// für JPA
	}

	public WishlistItem(AppUser customer, Product product, BigDecimal priceWhenAdded) {
		this.customer = customer;
		this.product = product;
		this.priceWhenAdded = priceWhenAdded;
		this.addedAt = Instant.now();
	}

	public Long getId() {
		return id;
	}

	public Product getProduct() {
		return product;
	}

	public BigDecimal getPriceWhenAdded() {
		return priceWhenAdded;
	}

	public Instant getAddedAt() {
		return addedAt;
	}
}
