package de.hsaa.shop.nutrition;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import de.hsaa.shop.common.ExternalServiceException;
import de.hsaa.shop.common.NotFoundException;
import de.hsaa.shop.product.ProductService;

/**
 * Nährwerte zu einem Produkt (Sprint 3, H1/H2, ADR-0012). Antworten von Open Food Facts werden 24 Stunden
 * zwischengespeichert: Das schont die fremde API und macht die Seite schnell. Ist Open Food Facts nicht
 * erreichbar, liefern wir die zuletzt gespeicherten Werte (als "stale" markiert), sonst 503.
 * Open Food Facts erlaubt nur 15 Abfragen pro Minute (ADR-0015), auch dafür ist der Zwischenspeicher da.
 */
@Service
public class NutritionService {

	private static final Logger log = LoggerFactory.getLogger(NutritionService.class);
	static final Duration FRESH_FOR = Duration.ofHours(24);
	/** So lange fragen wir nach einem Fehler nicht noch einmal, sonst wartet jeder Kunde wieder auf den Timeout. */
	static final Duration PAUSE_AFTER_ERROR = Duration.ofSeconds(30);

	/** Eine gespeicherte Antwort. {@code value} ist leer, wenn Open Food Facts das Produkt nicht kennt. */
	private record CacheEntry(Optional<Nutrition> value, Instant storedAt) {

		boolean isFresh() {
			return storedAt.plus(FRESH_FOR).isAfter(Instant.now());
		}
	}

	private final OpenFoodFactsClient client;
	private final ProductService products;
	private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();
	private volatile Instant pausedUntil = Instant.EPOCH;

	public NutritionService(OpenFoodFactsClient client, ProductService products) {
		this.client = client;
		this.products = products;
	}

	public Nutrition forProduct(Long productId) {
		String ean = products.eanOf(productId);
		if (ean == null || ean.isBlank()) {
			throw new NotFoundException("Für dieses Produkt sind keine Nährwerte hinterlegt.");
		}
		CacheEntry cached = cache.get(ean);
		if (cached != null && cached.isFresh()) {
			return cached.value().orElseThrow(NutritionService::unknown);
		}
		if (Instant.now().isBefore(pausedUntil)) {
			return oldValueOr503(cached);
		}
		try {
			Optional<Nutrition> fetched = client.fetch(ean);
			cache.put(ean, new CacheEntry(fetched, Instant.now()));
			return fetched.orElseThrow(NutritionService::unknown);
		}
		catch (ExternalServiceException ex) {
			log.warn("Open Food Facts nicht erreichbar für EAN {}: {}", ean, ex.getMessage());
			pausedUntil = Instant.now().plus(PAUSE_AFTER_ERROR);
			return oldValueOr503(cached);
		}
	}

	/** Open Food Facts ist weg: alte Werte zeigen, wenn es welche gibt, sonst 503 (H2). */
	private static Nutrition oldValueOr503(CacheEntry cached) {
		if (cached != null && cached.value().isPresent()) {
			return cached.value().get().asStale();
		}
		throw new ExternalServiceException(OpenFoodFactsClient.UNAVAILABLE);
	}

	/** Für Tests: Zwischenspeicher und Pause zurücksetzen. */
	void clearCache() {
		cache.clear();
		pausedUntil = Instant.EPOCH;
	}

	/** Für Tests: so tun, als wären alle gespeicherten Werte älter als 24 Stunden. */
	void expireCacheForTests() {
		cache.replaceAll((ean, entry) ->
				new CacheEntry(entry.value(), entry.storedAt().minus(FRESH_FOR).minusSeconds(1)));
	}

	private static NotFoundException unknown() {
		return new NotFoundException("Open Food Facts kennt dieses Produkt nicht.");
	}
}
