package de.hsaa.shop.shipping;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/**
 * Versandkosten unter /api/shipping (Sprint 4, J1).
 *
 * <pre>
 * GET /api/shipping   Kosten und Grenze für kostenlosen Versand (alle)   200
 * PUT /api/shipping   beides festlegen (Admin)                           200 / 400 / 401 / 403
 * </pre>
 */
@RestController
@RequestMapping("/api/shipping")
public class ShippingController {

	private final ShippingService service;

	public ShippingController(ShippingService service) {
		this.service = service;
	}

	@GetMapping
	public ShippingDto get() {
		return service.get();
	}

	@PutMapping
	public ShippingDto change(@Valid @RequestBody ShippingDto request) {
		return service.change(request);
	}
}
