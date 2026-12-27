package de.hsaa.shop.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface ShopOrderRepository extends JpaRepository<ShopOrder, Long> {

	Page<ShopOrder> findByCustomerId(Long customerId, Pageable pageable);

	Page<ShopOrder> findByCustomerIdAndStatus(Long customerId, OrderStatus status, Pageable pageable);

	Page<ShopOrder> findByStatus(OrderStatus status, Pageable pageable);

	/**
	 * Lädt eine Bestellung und sperrt sie bis zum Ende der Transaktion (SELECT ... FOR UPDATE). Für alles,
	 * was sich gegenseitig stören könnte: Status ändern, stornieren, Retoure anmelden (ADR-0014).
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select o from ShopOrder o where o.id = :id")
	Optional<ShopOrder> findByIdForUpdate(@Param("id") Long id);

	/** Hat dieser Kunde den Code schon benutzt? Stornierte Bestellungen zählen nicht (G2, ein Code je Kunde). */
	boolean existsByCustomerIdAndDiscountCodeAndStatusNot(Long customerId, String discountCode, OrderStatus status);

	/** Hat dieser Kunde das Produkt in einer Bestellung mit diesem Status? (Bewerten, K1) */
	boolean existsByCustomerIdAndStatusAndLinesProductId(Long customerId, OrderStatus status, Long productId);

	/** Anzahl Bestellungen von {@code from} (einschließlich) bis {@code to} (ausschließlich), ohne einen Status (L1). */
	@Query("select count(o) from ShopOrder o where o.status <> :excluded and o.createdAt >= :fromTime and o.createdAt < :toTime")
	long countBetween(@Param("fromTime") Instant from, @Param("toTime") Instant to, @Param("excluded") OrderStatus excluded);

	/** Summe dieser Bestellungen (L1). null, wenn es keine gibt. */
	@Query("select sum(o.total) from ShopOrder o where o.status <> :excluded and o.createdAt >= :fromTime and o.createdAt < :toTime")
	BigDecimal revenueBetween(@Param("fromTime") Instant from, @Param("toTime") Instant to, @Param("excluded") OrderStatus excluded);

	/** Hat dieser Kunde noch Bestellungen in einem dieser Status? (Konto löschen, 0028) */
	boolean existsByCustomerIdAndStatusIn(Long customerId, Collection<OrderStatus> statuses);
}
