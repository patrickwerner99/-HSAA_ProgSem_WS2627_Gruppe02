package de.hsaa.shop.returns;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface ProductReturnRepository extends JpaRepository<ProductReturn, Long> {

	Page<ProductReturn> findByCustomerId(Long customerId, Pageable pageable);

	Page<ProductReturn> findByCustomerIdAndStatus(Long customerId, ReturnStatus status, Pageable pageable);

	Page<ProductReturn> findByStatus(ReturnStatus status, Pageable pageable);

	List<ProductReturn> findByOrderIdOrderByCreatedAtAsc(Long orderId);

	/** Gesperrt laden, damit zwei Admins dieselbe Retoure nicht gleichzeitig erstatten (ADR-0014). */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select r from ProductReturn r where r.id = :id")
	Optional<ProductReturn> findByIdForUpdate(@Param("id") Long id);

	/** Hat dieser Kunde noch offene Retouren? (Konto löschen, 0028) */
	boolean existsByCustomerIdAndStatusIn(Long customerId, Collection<ReturnStatus> statuses);
}
