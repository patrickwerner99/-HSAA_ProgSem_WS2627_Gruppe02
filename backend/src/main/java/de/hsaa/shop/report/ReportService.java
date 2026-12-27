package de.hsaa.shop.report;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import de.hsaa.shop.common.InvalidFieldException;
import de.hsaa.shop.common.ShopTime;
import de.hsaa.shop.order.OrderStatus;
import de.hsaa.shop.order.ShopOrderRepository;
import de.hsaa.shop.returns.ProductReturnRepository;

/** Umsatz und Anzahl der Bestellungen für einen Zeitraum (Sprint 4, L1, docs/anforderungen/0034). */
@Service
@Transactional(readOnly = true)
public class ReportService {

	private final ShopOrderRepository orders;
	private final ProductReturnRepository returns;

	public ReportService(ShopOrderRepository orders, ProductReturnRepository returns) {
		this.orders = orders;
		this.returns = returns;
	}

	/**
	 * Gerechnet wird in der Datenbank, nicht in Java: Bei vielen Bestellungen müssten sonst alle geladen werden.
	 * Ein Tag geht von 0:00 bis 24:00 Uhr deutscher Zeit, gespeichert ist die Zeit in UTC.
	 */
	public SalesReport sales(LocalDate from, LocalDate to) {
		if (to.isBefore(from)) {
			throw new InvalidFieldException("to", "Das Ende darf nicht vor dem Beginn liegen.");
		}
		Instant start = from.atStartOfDay(ShopTime.ZONE).toInstant();
		Instant end = to.plusDays(1).atStartOfDay(ShopTime.ZONE).toInstant();
		return new SalesReport(from, to,
				orders.countBetween(start, end, OrderStatus.CANCELLED),
				zeroIfNull(orders.revenueBetween(start, end, OrderStatus.CANCELLED)),
				zeroIfNull(returns.refundedBetween(start, end)));
	}

	/** Die Datenbank liefert null, wenn es in dem Zeitraum nichts zu addieren gibt. */
	private static BigDecimal zeroIfNull(BigDecimal sum) {
		return sum == null ? BigDecimal.ZERO : sum;
	}
}
