package de.hsaa.shop.product;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import de.hsaa.shop.common.ShopTime;

/**
 * Antwort der API für ein Produkt. {@code stockStatus} ist für die Kundenansicht,
 * {@code stock} (genaue Zahl) für die Pflegeseite.
 * {@code price} ist immer der Preis, den Kunden jetzt zahlen (im Sale der Sale-Preis, G1).
 * {@code regularPrice} ist der normale Preis, den der Admin pflegt; im Sale steht er durchgestrichen daneben.
 */
public record ProductResponse(
		Long id,
		String name,
		String description,
		BigDecimal price,
		int stock,
		StockStatus stockStatus,
		String imageUrl,
		Long categoryId,
		String categoryName,
		String size,
		ProductForm form,
		BigDecimal regularPrice,
		boolean onSale,
		int savingPercent,
		BigDecimal salePrice,
		LocalDateTime saleFrom,
		LocalDateTime saleUntil,
		boolean returnedGoods,
		String ean) {

	public static ProductResponse from(Product product) {
		LocalDateTime now = ShopTime.now();
		return new ProductResponse(
				product.getId(),
				product.getName(),
				product.getDescription(),
				product.currentPrice(now),
				product.getStock(),
				StockStatus.of(product.getStock()),
				product.getImageUrl(),
				product.getCategory().getId(),
				product.getCategory().getName(),
				product.getSize(),
				product.getForm(),
				product.getPrice(),
				product.isOnSale(now),
				product.savingPercent(now),
				product.getSalePrice(),
				product.getSaleFrom(),
				product.getSaleUntil(),
				product.isReturnedGoods(),
				product.getEan());
	}
}
