package de.hsaa.shop.wishlist;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Die eigene Merkliste (Sprint 4, M1), nur angemeldet. Es gibt keine Kunden-ID in der URL: Jeder erreicht
 * immer nur seine eigene Liste (R1).
 *
 * <pre>
 * GET    /api/wishlist               gemerkte Produkte, zuletzt gemerkte zuerst   200 / 401
 * PUT    /api/wishlist/{productId}   merken (nochmal merken ändert nichts)        204 / 401 / 404 / 409
 * DELETE /api/wishlist/{productId}   entfernen                                    204 / 401
 * </pre>
 */
@RestController
@RequestMapping("/api/wishlist")
public class WishlistController {

	private final WishlistService service;

	public WishlistController(WishlistService service) {
		this.service = service;
	}

	@GetMapping
	public List<WishlistEntry> list() {
		return service.list();
	}

	@PutMapping("/{productId}")
	public ResponseEntity<Void> add(@PathVariable Long productId) {
		service.add(productId);
		return ResponseEntity.noContent().build();
	}

	@DeleteMapping("/{productId}")
	public ResponseEntity<Void> remove(@PathVariable Long productId) {
		service.remove(productId);
		return ResponseEntity.noContent().build();
	}
}
