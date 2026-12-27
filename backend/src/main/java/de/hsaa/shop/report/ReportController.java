package de.hsaa.shop.report;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Auswertung für den Betreiber (Sprint 4, L1), nur Admin.
 *
 * <pre>
 * GET /api/reports/sales?from=2026-12-01&amp;to=2026-12-31   Umsatz und Anzahl   200 / 400 / 401 / 403
 * </pre>
 */
@RestController
@RequestMapping("/api/reports")
public class ReportController {

	private final ReportService service;

	public ReportController(ReportService service) {
		this.service = service;
	}

	@GetMapping("/sales")
	public SalesReport sales(
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
		return service.sales(from, to);
	}
}
