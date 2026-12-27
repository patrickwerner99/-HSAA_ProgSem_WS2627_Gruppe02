package de.hsaa.shop.shipping;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

/** Versandkosten lesen (alle) und festlegen (Admin). Gleiches Format in beide Richtungen. */
public record ShippingDto(
		@NotNull(message = "Bitte die Versandkosten eingeben.")
		@DecimalMin(value = "0", message = "Die Versandkosten dürfen nicht negativ sein.")
		@DecimalMax(value = "100", message = "Die Versandkosten dürfen höchstens 100 € betragen.")
		@Digits(integer = 3, fraction = 2, message = "Höchstens zwei Nachkommastellen.")
		BigDecimal cost,

		@NotNull(message = "Bitte angeben, ab welchem Bestellwert der Versand kostenlos ist.")
		@DecimalMin(value = "0", message = "Der Bestellwert darf nicht negativ sein.")
		@DecimalMax(value = "9999.99", message = "Der Bestellwert darf höchstens 9.999,99 € betragen.")
		@Digits(integer = 4, fraction = 2, message = "Höchstens zwei Nachkommastellen.")
		BigDecimal freeFrom) {
}
