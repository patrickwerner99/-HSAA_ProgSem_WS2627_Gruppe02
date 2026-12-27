package de.hsaa.shop.review;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

/** Bewertungen. Für Kunden wird immer {@code StatusNot(HIDDEN)} abgefragt, Ausgeblendete zählen nie mit (K2). */
public interface ReviewRepository extends JpaRepository<Review, Long> {

	Page<Review> findByProductIdAndStatusNot(Long productId, ReviewStatus status, Pageable pageable);

	/** Durchschnitt der Sterne, oder null ohne Bewertung. */
	@Query("select avg(r.stars) from Review r where r.product.id = :productId and r.status <> :excluded")
	Double averageStars(@Param("productId") Long productId, @Param("excluded") ReviewStatus excluded);

	Optional<Review> findByProductIdAndCustomerId(Long productId, Long customerId);

	/** Zum Ändern gesperrt laden: Sonst könnte ein Kunde eine Bewertung ändern, die gerade ausgeblendet wird. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select r from Review r where r.product.id = :productId and r.customer.id = :customerId")
	Optional<Review> findOwnForUpdate(@Param("productId") Long productId, @Param("customerId") Long customerId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select r from Review r where r.id = :id")
	Optional<Review> findByIdForUpdate(@Param("id") Long id);

	Page<Review> findByStatus(ReviewStatus status, Pageable pageable);

	/** Produkt wird gelöscht → seine Bewertungen auch. */
	void deleteByProductId(Long productId);
}
