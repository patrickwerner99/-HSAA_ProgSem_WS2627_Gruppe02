package de.hsaa.shop.wishlist;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import de.hsaa.shop.account.AppUser;
import de.hsaa.shop.account.CurrentUser;
import de.hsaa.shop.common.ConflictException;
import de.hsaa.shop.common.NotFoundException;
import de.hsaa.shop.common.ShopTime;
import de.hsaa.shop.product.Product;
import de.hsaa.shop.product.ProductRepository;
import de.hsaa.shop.product.ProductResponse;

/** Eigenes Feature (M1): Produkte merken und sehen, ob sie günstiger geworden sind. */
@Service
@Transactional
public class WishlistService {

	static final int MAX_ITEMS = 50;

	private final WishlistRepository items;
	private final ProductRepository products;
	private final CurrentUser currentUser;

	public WishlistService(WishlistRepository items, ProductRepository products, CurrentUser currentUser) {
		this.items = items;
		this.products = products;
		this.currentUser = currentUser;
	}

	@Transactional(readOnly = true)
	public List<WishlistEntry> list() {
		return items.findByCustomerIdOrderByAddedAtDesc(currentUser.require().getId()).stream()
				.map(WishlistService::toEntry)
				.toList();
	}

	/** Merken. Ist das Produkt schon gemerkt, passiert nichts, auch der Preis vom ersten Merken bleibt. */
	public void add(Long productId) {
		AppUser customer = currentUser.require();
		Product product = products.findById(productId)
				.orElseThrow(() -> new NotFoundException("Dieses Produkt gibt es nicht (mehr)."));
		if (items.findByCustomerIdAndProductId(customer.getId(), productId).isPresent()) {
			return;
		}
		if (items.countByCustomerId(customer.getId()) >= MAX_ITEMS) {
			throw new ConflictException("Deine Merkliste ist voll (höchstens " + MAX_ITEMS
					+ " Produkte). Bitte entferne zuerst eins.");
		}
		items.save(new WishlistItem(customer, product, product.currentPrice(ShopTime.now())));
	}

	/** Entfernen. War das Produkt nicht gemerkt, ist das Ziel schon erreicht, also kein Fehler. */
	public void remove(Long productId) {
		items.findByCustomerIdAndProductId(currentUser.require().getId(), productId).ifPresent(items::delete);
	}

	private static WishlistEntry toEntry(WishlistItem item) {
		BigDecimal today = item.getProduct().currentPrice(ShopTime.now());
		BigDecimal cheaperBy = item.getPriceWhenAdded().subtract(today).max(BigDecimal.ZERO);
		return new WishlistEntry(ProductResponse.from(item.getProduct()), item.getAddedAt(), item.getPriceWhenAdded(),
				cheaperBy);
	}
}
