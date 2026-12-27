package de.hsaa.shop.shipping;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import de.hsaa.shop.product.Product;
import de.hsaa.shop.product.ProductRepository;

/** Sprint 4, J1: Versandkosten berechnen und festlegen (docs/anforderungen/0031). */
@SpringBootTest
@Transactional
class ShippingApiTests {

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

	private void change(RequestPostProcessor who, String cost, String freeFrom, int expected) throws Exception {
		mvc.perform(put("/api/shipping").with(who)
					.contentType(MediaType.APPLICATION_JSON)
					.content("{ \"cost\": %s, \"freeFrom\": %s }".formatted(cost, freeFrom)))
			.andExpect(status().is(expected));
	}

	@Test
	void everybodySeesTheShippingCosts() throws Exception {
		mvc.perform(get("/api/shipping"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.cost").value(4.9))
			.andExpect(jsonPath("$.freeFrom").value(50.0));
	}

	@Test
	void onlyAdminsChangeThem() throws Exception {
		change(lena(), "0", "0", 403);
		mvc.perform(put("/api/shipping").contentType(MediaType.APPLICATION_JSON)
					.content("{ \"cost\": 0, \"freeFrom\": 0 }"))
			.andExpect(status().isUnauthorized());
		change(admin(), "3.50", "30", 200);
		mvc.perform(get("/api/shipping")).andExpect(jsonPath("$.cost").value(3.5));
	}

	@Test
	void invalidValuesAreRejected() throws Exception {
		change(admin(), "-1", "50", 400);
		change(admin(), "4.999", "50", 400);
		change(admin(), "null", "50", 400);
		change(admin(), "4.90", "-5", 400);
	}

	/** Kreatin kostet 24,90 €. Grenze genau auf 49,80 €: 2 Stück sind frei, 1 Stück nicht. */
	@Test
	void shippingIsFreeFromExactlyTheLimit() throws Exception {
		change(admin(), "4.90", "49.80", 200);
		Product kreatin = product("Kreatin Neutral");
		mvc.perform(get("/api/orders/" + order(lena(), kreatin, 2)).with(lena()))
			.andExpect(jsonPath("$.shippingCost").value(0))
			.andExpect(jsonPath("$.total").value(49.8));
		mvc.perform(get("/api/orders/" + order(lena(), kreatin, 1)).with(lena()))
			.andExpect(jsonPath("$.shippingCost").value(4.9))
			.andExpect(jsonPath("$.total").value(29.8));
	}

	/** Die Grenze gilt für den Warenwert nach Rabatt: 49,80 € minus 10 % reichen nicht mehr. */
	@Test
	void theLimitCountsAfterTheDiscount() throws Exception {
		change(admin(), "4.90", "49.80", 200);
		mvc.perform(post("/api/orders").with(lena())
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{ "items": [ { "productId": %d, "quantity": 2 } ], "discountCode": "HYROX10",
							  "deliveryAddress": { "name": "Lena Muster", "street": "Beethovenstraße 1",
							    "postalCode": "73430", "city": "Aalen" } }
							""".formatted(product("Kreatin Neutral").getId())))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.shippingCost").value(4.9))
			.andExpect(jsonPath("$.total").value(49.72));
	}

	@Test
	void oldOrdersKeepTheirShippingCosts() throws Exception {
		long id = order(lena(), product("Kreatin Neutral"), 1);
		change(admin(), "9.90", "100", 200);
		mvc.perform(get("/api/orders/" + id).with(lena()))
			.andExpect(jsonPath("$.shippingCost").value(4.9));
	}

	/** Bei einer Retoure gibt es den Warenwert zurück, nicht den Versand. */
	@Test
	void shippingIsNotPartOfTheRefund() throws Exception {
		Product kreatin = product("Kreatin Neutral");
		long id = order(lena(), kreatin, 1);
		deliver(id);
		mvc.perform(post("/api/returns").with(lena())
					.contentType(MediaType.APPLICATION_JSON)
					.content("{ \"orderId\": %d, \"reason\": \"Falsch bestellt\", \"items\": [ { \"productId\": %d, \"quantity\": 1 } ] }"
							.formatted(id, kreatin.getId())))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.expectedRefund").value(24.9));
		assertEquals(false, kreatin.isReturnedGoods());
	}
}
