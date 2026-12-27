package de.hsaa.shop.wishlist;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import de.hsaa.shop.account.AppUser;
import de.hsaa.shop.account.AppUserRepository;
import de.hsaa.shop.account.Role;
import de.hsaa.shop.common.ShopTime;
import de.hsaa.shop.product.Product;
import de.hsaa.shop.product.ProductRepository;

/** Sprint 4, M1: Merkliste (docs/anforderungen/0035, ADR-0017). */
@SpringBootTest
@Transactional
class WishlistApiTests {

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private AppUserRepository users;

	@Autowired
	private ProductRepository products;

	@Autowired
	private PasswordEncoder passwordEncoder;

	private MockMvc mvc;

	@BeforeEach
	void setUp() {
		mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
		users.save(new AppUser("lena@example.de", "Lena Muster", passwordEncoder.encode("geheim1234"), Role.CUSTOMER));
		users.save(new AppUser("markus@example.de", "Markus", passwordEncoder.encode("geheim1234"), Role.CUSTOMER));
	}

	private static RequestPostProcessor lena() {
		return user("lena@example.de").roles("CUSTOMER");
	}

	private static RequestPostProcessor markus() {
		return user("markus@example.de").roles("CUSTOMER");
	}

	private static RequestPostProcessor admin() {
		return user("admin@hyrox-shop.local").roles("ADMIN");
	}

	private Product product(String name) {
		return products.findAll().stream().filter(p -> p.getName().equals(name) && !p.isReturnedGoods())
				.findFirst().orElseThrow();
	}

	private static long idOf(String json) {
		String afterId = json.substring(json.indexOf("\"id\":") + 5);
		return Long.parseLong(afterId.substring(0, afterId.indexOf(',')).trim());
	}

	private long order(RequestPostProcessor who, Product product, int quantity) throws Exception {
		return idOf(mvc.perform(post("/api/orders").with(who)
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{ "items": [ { "productId": %d, "quantity": %d } ],
							  "deliveryAddress": { "name": "Lena Muster", "street": "Beethovenstraße 1",
							    "postalCode": "73430", "city": "Aalen" } }
							""".formatted(product.getId(), quantity)))
			.andExpect(status().isCreated())
			.andReturn().getResponse().getContentAsString());
	}

	private void deliver(long orderId) throws Exception {
		for (String s : new String[] { "PROCESSING", "SHIPPED", "DELIVERED" }) {
			mvc.perform(patch("/api/orders/" + orderId).with(admin())
						.contentType(MediaType.APPLICATION_JSON).content("{ \"status\": \"" + s + "\" }"))
				.andExpect(status().isOk());
		}
	}

	private void remember(RequestPostProcessor who, Product product) throws Exception {
		mvc.perform(put("/api/wishlist/" + product.getId()).with(who)).andExpect(status().isNoContent());
	}

	@Test
	void rememberedProductsAreListedOnlyOnce() throws Exception {
		remember(lena(), product("EAA Mango"));
		remember(lena(), product("EAA Mango"));
		mvc.perform(get("/api/wishlist").with(lena()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.length()").value(1))
			.andExpect(jsonPath("$[0].product.name").value("EAA Mango"))
			.andExpect(jsonPath("$[0].cheaperBy").value(0));
	}

	/** Der eigentliche Nutzen: Seit dem Merken ist das Produkt in den Sale gekommen. */
	@Test
	void showsHowMuchCheaperAProductBecame() throws Exception {
		Product mango = product("EAA Mango");
		remember(lena(), mango);
		mango.startSale(new BigDecimal("22.90"), ShopTime.now().minusHours(1), ShopTime.now().plusHours(1));
		mvc.perform(get("/api/wishlist").with(lena()))
			.andExpect(jsonPath("$[0].priceWhenAdded").value(27.9))
			.andExpect(jsonPath("$[0].product.price").value(22.9))
			.andExpect(jsonPath("$[0].cheaperBy").value(5.0));
	}

	@Test
	void aHigherPriceIsNotShownAsNegativeSaving() throws Exception {
		Product mango = product("EAA Mango");
		remember(lena(), mango);
		mango.setPrice(new BigDecimal("30.00"));
		mvc.perform(get("/api/wishlist").with(lena())).andExpect(jsonPath("$[0].cheaperBy").value(0));
	}

	@Test
	void removingTwiceIsNotAnError() throws Exception {
		Product mango = product("EAA Mango");
		remember(lena(), mango);
		mvc.perform(delete("/api/wishlist/" + mango.getId()).with(lena())).andExpect(status().isNoContent());
		mvc.perform(delete("/api/wishlist/" + mango.getId()).with(lena())).andExpect(status().isNoContent());
		mvc.perform(get("/api/wishlist").with(lena())).andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void unknownProductIs404AndGuestsGet401() throws Exception {
		mvc.perform(put("/api/wishlist/999999").with(lena())).andExpect(status().isNotFound());
		mvc.perform(put("/api/wishlist/1")).andExpect(status().isUnauthorized());
	}

	/** Bewertungen und Merklisten zeigen auf das Produkt. Löschen muss trotzdem gehen, die Bestellung bleibt. */
	@Test
	void deletingAProductCleansUpReviewsAndWishlists() throws Exception {
		Product mango = product("EAA Mango");
		remember(lena(), mango);
		long orderId = order(lena(), mango, 1);
		deliver(orderId);
		mvc.perform(put("/api/products/" + mango.getId() + "/reviews/mine").with(lena())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"stars\": 5 }"))
			.andExpect(status().isOk());
		mvc.perform(delete("/api/products/" + mango.getId()).with(admin())).andExpect(status().isNoContent());
		mvc.perform(get("/api/wishlist").with(lena())).andExpect(jsonPath("$.length()").value(0));
		mvc.perform(get("/api/orders/" + orderId).with(lena()))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.lines[0].quantity").value(1));
		assertEquals(true, products.findById(mango.getId()).isEmpty());
	}
}
