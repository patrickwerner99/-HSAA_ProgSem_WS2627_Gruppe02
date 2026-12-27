package de.hsaa.shop.wishlist;

import java.math.BigDecimal;
import java.time.Instant;

import de.hsaa.shop.product.ProductResponse;

/**
 * Ein Eintrag der Merkliste.
 *
 * @param product         das Produkt mit heutigem Preis und Bestand
 * @param priceWhenAdded  Preis zum Zeitpunkt des Merkens
 * @param cheaperBy       um so viel ist es seitdem günstiger geworden, sonst 0
 */
public record WishlistEntry(ProductResponse product, Instant addedAt, BigDecimal priceWhenAdded, BigDecimal cheaperBy) {
}
