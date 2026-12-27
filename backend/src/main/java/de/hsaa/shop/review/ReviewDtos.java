package de.hsaa.shop.review;

import java.time.Instant;

import de.hsaa.shop.common.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Ein- und Ausgabeformate für Bewertungen (K1, K2). */
public final class ReviewDtos {

	private ReviewDtos() {
	}

	/** Bewertung schreiben oder ändern (Kunde). */
	public record ReviewRequest(
			@NotNull(message = "Bitte wähle 1 bis 5 Sterne.")
			@Min(value = 1, message = "Bitte wähle 1 bis 5 Sterne.")
			@Max(value = 5, message = "Bitte wähle 1 bis 5 Sterne.")
			Integer stars,

			@Size(max = 1000, message = "Der Text darf höchstens 1.000 Zeichen lang sein.")
			String text) {
	}

	/** Eine Bewertung, wie sie alle sehen. {@code author} ist gekürzt ("Lena M."), nie der volle Name. */
	public record PublicReview(Long id, String author, int stars, String text, Instant writtenAt) {
	}

	/** Alles für die Produktseite. {@code average} ist null, solange es keine sichtbare Bewertung gibt. */
	public record ProductReviews(Double average, PageResponse<PublicReview> reviews) {
	}

	/** Darf ich bewerten, und was habe ich schon geschrieben? {@code hidden}: vom Shop ausgeblendet. */
	public record MyReview(boolean allowed, Integer stars, String text, boolean hidden) {
	}

	/** Für den Admin: mit Produkt und Kunde. */
	public record AdminReview(Long id, Long productId, String productName, String customerName, int stars, String text,
			Instant writtenAt, ReviewStatus status) {
	}

	public record ReviewStatusRequest(@NotNull(message = "Bitte einen Status angeben.") ReviewStatus status) {
	}
}
