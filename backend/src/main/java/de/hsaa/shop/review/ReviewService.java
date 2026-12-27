package de.hsaa.shop.review;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import de.hsaa.shop.account.AppUser;
import de.hsaa.shop.account.CurrentUser;
import de.hsaa.shop.common.ConflictException;
import de.hsaa.shop.common.ForbiddenException;
import de.hsaa.shop.common.InvalidFieldException;
import de.hsaa.shop.common.NotFoundException;
import de.hsaa.shop.common.PageResponse;
import de.hsaa.shop.order.OrderStatus;
import de.hsaa.shop.order.ShopOrderRepository;
import de.hsaa.shop.product.Product;
import de.hsaa.shop.product.ProductRepository;
import de.hsaa.shop.review.ReviewDtos.AdminReview;
import de.hsaa.shop.review.ReviewDtos.MyReview;
import de.hsaa.shop.review.ReviewDtos.ProductReviews;
import de.hsaa.shop.review.ReviewDtos.PublicReview;
import de.hsaa.shop.review.ReviewDtos.ReviewRequest;

/**
 * Produkte bewerten (K1) und Bewertungen prüfen (K2), docs/anforderungen/0032 und 0033, ADR-0016.
 */
@Service
@Transactional
public class ReviewService {

	private static final int MAX_PAGE_SIZE = 50;

	private final ReviewRepository reviews;
	private final ProductRepository products;
	private final ShopOrderRepository orders;
	private final CurrentUser currentUser;

	public ReviewService(ReviewRepository reviews, ProductRepository products, ShopOrderRepository orders,
			CurrentUser currentUser) {
		this.reviews = reviews;
		this.products = products;
		this.orders = orders;
		this.currentUser = currentUser;
	}

	// ---- K1: alle lesen, Käufer schreiben ----

	/** Sichtbare Bewertungen eines Produkts, neueste zuerst, dazu der Durchschnitt über alle. */
	@Transactional(readOnly = true)
	public ProductReviews forProduct(Long productId, int page, int size) {
		loadProduct(productId);
		Page<Review> visible = reviews.findByProductIdAndStatusNot(productId, ReviewStatus.HIDDEN, newestFirst(page, size));
		Double average = reviews.averageStars(productId, ReviewStatus.HIDDEN);
		return new ProductReviews(average == null ? null : Math.round(average * 10) / 10.0,
				PageResponse.of(visible, r -> new PublicReview(r.getId(), shortName(r.getCustomer()), r.getStars(),
						r.getText(), r.getWrittenAt())));
	}

	/** Eigene Bewertung und ob ich dieses Produkt überhaupt bewerten darf. */
	@Transactional(readOnly = true)
	public MyReview mine(Long productId) {
		AppUser customer = currentUser.require();
		loadProduct(productId);
		boolean allowed = hasReceived(customer, productId);
		return reviews.findByProductIdAndCustomerId(productId, customer.getId())
				.map(r -> new MyReview(allowed, r.getStars(), r.getText(), r.getStatus() == ReviewStatus.HIDDEN))
				.orElse(new MyReview(allowed, null, null, false));
	}

	/** Bewerten oder die eigene Bewertung ändern. Pro Kunde und Produkt gibt es immer nur eine. */
	public MyReview write(Long productId, ReviewRequest request) {
		AppUser customer = currentUser.require();
		Product product = loadProduct(productId);
		if (!hasReceived(customer, productId)) {
			throw new ForbiddenException("Bewerten kannst du nur Produkte, die du bei uns gekauft und erhalten hast.");
		}
		Review review = reviews.findOwnForUpdate(productId, customer.getId())
				.orElseGet(() -> new Review(product, customer));
		if (review.getStatus() == ReviewStatus.HIDDEN) {
			// Sonst könnte man eine ausgeblendete Bewertung durch Ändern wieder sichtbar machen.
			throw new ConflictException("Deine Bewertung wurde vom Shop ausgeblendet und lässt sich nicht mehr ändern.");
		}
		String text = request.text() == null || request.text().isBlank() ? null : request.text().trim();
		review.write(request.stars(), text);
		reviews.save(review);
		return new MyReview(true, review.getStars(), review.getText(), false);
	}

	/** Gekauft heißt: in einer zugestellten Bestellung. Vorher kann man die Ware noch nicht kennen. */
	private boolean hasReceived(AppUser customer, Long productId) {
		return orders.existsByCustomerIdAndStatusAndLinesProductId(customer.getId(), OrderStatus.DELIVERED, productId);
	}

	// ---- K2: Admin prüft ----

	@Transactional(readOnly = true)
	public PageResponse<AdminReview> list(ReviewStatus status, int page, int size) {
		Pageable pageable = newestFirst(page, size);
		Page<Review> result = status == null ? reviews.findAll(pageable) : reviews.findByStatus(status, pageable);
		return PageResponse.of(result, ReviewService::toAdminReview);
	}

	/** Als geprüft markieren, ausblenden oder wieder einblenden. */
	public AdminReview changeStatus(Long id, ReviewStatus status) {
		if (status == ReviewStatus.NEW) {
			throw new InvalidFieldException("status", "Erlaubt sind APPROVED (in Ordnung) und HIDDEN (ausblenden).");
		}
		Review review = reviews.findByIdForUpdate(id)
				.orElseThrow(() -> new NotFoundException("Diese Bewertung gibt es nicht."));
		review.setStatus(status);
		return toAdminReview(review);
	}

	// ---- Hilfen ----

	private Product loadProduct(Long id) {
		return products.findById(id)
				.orElseThrow(() -> new NotFoundException("Dieses Produkt gibt es nicht (mehr)."));
	}

	private static Pageable newestFirst(int page, int size) {
		return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
				Sort.by("writtenAt").descending().and(Sort.by("id").descending()));
	}

	/** "Lena Muster" → "Lena M.": Bewertungen sind öffentlich, der volle Name geht niemanden etwas an (R1). */
	static String shortName(AppUser customer) {
		if (customer.isDeleted()) {
			return "Ehemaliger Kunde";
		}
		String[] parts = customer.getName().trim().split("\\s+");
		return parts.length == 1 ? parts[0] : parts[0] + " " + parts[parts.length - 1].charAt(0) + ".";
	}

	private static AdminReview toAdminReview(Review r) {
		return new AdminReview(r.getId(), r.getProduct().getId(), r.getProduct().getDisplayName(),
				r.getCustomer().getName(), r.getStars(), r.getText(), r.getWrittenAt(), r.getStatus());
	}
}
