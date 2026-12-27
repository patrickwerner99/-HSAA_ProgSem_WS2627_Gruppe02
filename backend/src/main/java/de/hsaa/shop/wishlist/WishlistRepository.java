package de.hsaa.shop.wishlist;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

/** Gemerkte Produkte. Gesucht wird immer mit dem Kunden zusammen, damit niemand fremde Merklisten sieht (R1). */
public interface WishlistRepository extends JpaRepository<WishlistItem, Long> {

	List<WishlistItem> findByCustomerIdOrderByAddedAtDesc(Long customerId);

	Optional<WishlistItem> findByCustomerIdAndProductId(Long customerId, Long productId);

	long countByCustomerId(Long customerId);

	/** Konto gelöscht (0028). */
	void deleteByCustomerId(Long customerId);

	/** Produkt gelöscht. */
	void deleteByProductId(Long productId);
}
