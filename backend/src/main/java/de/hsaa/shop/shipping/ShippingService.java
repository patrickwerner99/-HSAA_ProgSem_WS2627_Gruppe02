package de.hsaa.shop.shipping;

import java.math.BigDecimal;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Versandkosten lesen, festlegen und für eine Bestellung ausrechnen (J1, docs/anforderungen/0031). */
@Service
@Transactional
public class ShippingService {

	/** Gilt, bis der Admin zum ersten Mal etwas anderes speichert. */
	static final BigDecimal DEFAULT_COST = new BigDecimal("4.90");
	static final BigDecimal DEFAULT_FREE_FROM = new BigDecimal("50.00");

	private final ShippingSettingsRepository settings;

	public ShippingService(ShippingSettingsRepository settings) {
		this.settings = settings;
	}

	@Transactional(readOnly = true)
	public ShippingDto get() {
		ShippingSettings current = current();
		return new ShippingDto(current.getCost(), current.getFreeFrom());
	}

	public ShippingDto change(ShippingDto request) {
		ShippingSettings current = current();
		current.change(request.cost(), request.freeFrom());
		settings.save(current);
		return request;
	}

	/** Versandkosten für diesen Warenwert (nach Rabatt). Wird beim Bestellen benutzt. */
	@Transactional(readOnly = true)
	public BigDecimal costFor(BigDecimal goodsValue) {
		return current().costFor(goodsValue);
	}

	private ShippingSettings current() {
		return settings.findById(ShippingSettings.ONLY_ID)
				.orElseGet(() -> new ShippingSettings(DEFAULT_COST, DEFAULT_FREE_FROM));
	}
}
