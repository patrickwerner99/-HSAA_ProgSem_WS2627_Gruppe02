package de.hsaa.shop.review;

import java.time.Instant;

import de.hsaa.shop.account.AppUser;
import de.hsaa.shop.product.Product;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Bewertung eines Produkts durch einen Kunden (Sprint 4, K1, docs/anforderungen/0032). Die Datenbank erlaubt
 * pro Kunde und Produkt nur eine, damit niemand den Durchschnitt mit mehreren Bewertungen verschiebt.
 */
@Entity
@Table(name = "review", uniqueConstraints = @UniqueConstraint(columnNames = { "product_id", "customer_id" }))
public class Review {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(optional = false, fetch = FetchType.LAZY)
	@JoinColumn(name = "product_id", nullable = false)
	private Product product;

	@ManyToOne(optional = false, fetch = FetchType.LAZY)
	@JoinColumn(name = "customer_id", nullable = false)
	private AppUser customer;

	/** 1 bis 5 Sterne. */
	@Column(nullable = false)
	private int stars;

	/** Optionaler Text. null = nur Sterne. */
	@Column(length = 1000)
	private String text;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private ReviewStatus status;

	/** Wann zuletzt geschrieben oder geändert. */
	@Column(nullable = false)
	private Instant writtenAt;

	protected Review() {
		// für JPA
	}

	public Review(Product product, AppUser customer) {
		this.product = product;
		this.customer = customer;
	}

	/** Schreiben oder ändern. Danach ist die Bewertung wieder "neu", damit ein Admin den neuen Text sieht. */
	void write(int stars, String text) {
		this.stars = stars;
		this.text = text;
		this.status = ReviewStatus.NEW;
		this.writtenAt = Instant.now();
	}

	void setStatus(ReviewStatus status) {
		this.status = status;
	}

	public Long getId() {
		return id;
	}

	public Product getProduct() {
		return product;
	}

	public AppUser getCustomer() {
		return customer;
	}

	public int getStars() {
		return stars;
	}

	public String getText() {
		return text;
	}

	public ReviewStatus getStatus() {
		return status;
	}

	public Instant getWrittenAt() {
		return writtenAt;
	}
}
