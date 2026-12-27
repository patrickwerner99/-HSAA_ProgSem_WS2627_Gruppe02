package de.hsaa.shop.review;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import de.hsaa.shop.common.PageResponse;
import de.hsaa.shop.review.ReviewDtos.AdminReview;
import de.hsaa.shop.review.ReviewDtos.MyReview;
import de.hsaa.shop.review.ReviewDtos.ProductReviews;
import de.hsaa.shop.review.ReviewDtos.ReviewRequest;
import de.hsaa.shop.review.ReviewDtos.ReviewStatusRequest;
import jakarta.validation.Valid;

/**
 * Bewertungen (Sprint 4, K1 und K2). Wer was darf, steht in der SecurityConfig.
 *
 * <pre>
 * GET   /api/products/{id}/reviews?page=&amp;size=   sichtbare Bewertungen + Durchschnitt (alle)   200 / 404
 * GET   /api/products/{id}/reviews/mine          eigene Bewertung, darf ich? (angemeldet)      200 / 401 / 404
 * PUT   /api/products/{id}/reviews/mine          bewerten oder ändern (Käufer)                 200 / 400 / 401 / 403 / 404 / 409
 * GET   /api/reviews?status=NEW&amp;page=&amp;size=      alle Bewertungen (Admin)                      200 / 401 / 403
 * PATCH /api/reviews/{id}                        prüfen, ausblenden, einblenden (Admin)        200 / 400 / 401 / 403 / 404
 * </pre>
 *
 * PUT statt POST, weil jeder Kunde pro Produkt genau eine Bewertung hat: Zweimal schicken ergibt dasselbe wie einmal.
 */
@RestController
public class ReviewController {

	private final ReviewService service;

	public ReviewController(ReviewService service) {
		this.service = service;
	}

	@GetMapping("/api/products/{id}/reviews")
	public ProductReviews forProduct(@PathVariable Long id, @RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "5") int size) {
		return service.forProduct(id, page, size);
	}

	@GetMapping("/api/products/{id}/reviews/mine")
	public MyReview mine(@PathVariable Long id) {
		return service.mine(id);
	}

	@PutMapping("/api/products/{id}/reviews/mine")
	public MyReview write(@PathVariable Long id, @Valid @RequestBody ReviewRequest request) {
		return service.write(id, request);
	}

	@GetMapping("/api/reviews")
	public PageResponse<AdminReview> list(@RequestParam(required = false) ReviewStatus status,
			@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
		return service.list(status, page, size);
	}

	@PatchMapping("/api/reviews/{id}")
	public AdminReview changeStatus(@PathVariable Long id, @Valid @RequestBody ReviewStatusRequest request) {
		return service.changeStatus(id, request.status());
	}
}
