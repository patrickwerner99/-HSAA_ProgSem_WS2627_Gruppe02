package de.hsaa.shop.security;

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

/** Sprint 4, R1: Kunden sehen und ändern nur ihre eigenen Daten, auch beim direkten Aufruf der API.
 * Ein Test je Endpunkt mit Kundendaten; die Tabelle dazu steht in docs/anforderungen/0036. Immer gleich aufgebaut:
 * Lena legt etwas an, Markus versucht es zu lesen oder zu ändern. */
@SpringBootTest
@Transactional
class CustomerDataTests {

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
	void setUp() throws Exception {
		mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
		users.save(new AppUser("lena@example.de", "Lena Muster", passwordEncoder.encode("geheim1234"), Role.CUSTOMER));
		users.save(new AppUser("markus@example.de", "Markus", passwordEncoder.encode("geheim1234"), Role.CUSTOMER));
		createLenasData();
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

	private static final String ADDRESS = """
			{ "label": "Zuhause", "name": "Lena Muster", "street": "Beethovenstraße 1", "postalCode": "73430", "city": "Aalen" }
			""";

	private Product mango;
	private long lenasOrder;
	private long lenasAddress;

	/** Lena hat eine Adresse, eine zugestellte Bestellung, eine Bewertung und etwas auf der Merkliste. */
	private void createLenasData() throws Exception {
		mango = product("EAA Mango");
		lenasAddress = idOf(mvc.perform(post("/api/account/addresses").with(lena())
					.contentType(MediaType.APPLICATION_JSON).content(ADDRESS))
			.andReturn().getResponse().getContentAsString());
		lenasOrder = order(lena(), mango, 2);
		deliver(lenasOrder);
		mvc.perform(put("/api/wishlist/" + mango.getId()).with(lena())).andExpect(status().isNoContent());
		mvc.perform(put("/api/products/" + mango.getId() + "/reviews/mine").with(lena())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"stars\": 5, \"text\": \"Von Lena\" }"))
			.andExpect(status().isOk());
	}

	private String returnJson() {
		return "{ \"orderId\": %d, \"reason\": \"Test\", \"items\": [ { \"productId\": %d, \"quantity\": 1 } ] }"
				.formatted(lenasOrder, mango.getId());
	}

	private long lenasReturn() throws Exception {
		return idOf(mvc.perform(post("/api/returns").with(lena())
					.contentType(MediaType.APPLICATION_JSON).content(returnJson()))
			.andExpect(status().isCreated())
			.andReturn().getResponse().getContentAsString());
	}

	// ---- Bestellungen ----

	@Test
	void getOrdersListsOnlyOwnOrders() throws Exception {
		mvc.perform(get("/api/orders").with(markus())).andExpect(jsonPath("$.totalItems").value(0));
		mvc.perform(get("/api/orders").with(lena())).andExpect(jsonPath("$.totalItems").value(1));
	}

	@Test
	void getOrderOfSomeoneElseIs404() throws Exception {
		mvc.perform(get("/api/orders/" + lenasOrder).with(markus())).andExpect(status().isNotFound());
	}

	@Test
	void patchOrderOfSomeoneElseIs404AndChangesNothing() throws Exception {
		long open = order(lena(), mango, 1);
		mvc.perform(patch("/api/orders/" + open).with(markus())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"status\": \"CANCELLED\" }"))
			.andExpect(status().isNotFound());
		mvc.perform(get("/api/orders/" + open).with(lena())).andExpect(jsonPath("$.status").value("RECEIVED"));
	}

	@Test
	void postOrderWithTheAddressOfSomeoneElseIsRejected() throws Exception {
		mvc.perform(post("/api/orders").with(markus())
					.contentType(MediaType.APPLICATION_JSON)
					.content("{ \"items\": [ { \"productId\": %d, \"quantity\": 1 } ], \"addressId\": %d }"
							.formatted(mango.getId(), lenasAddress)))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.errors[0].field").value("addressId"));
	}

	// ---- Retouren ----

	@Test
	void getReturnsOfAnOrderOfSomeoneElseIs404() throws Exception {
		lenasReturn();
		mvc.perform(get("/api/orders/" + lenasOrder + "/returns").with(markus())).andExpect(status().isNotFound());
	}

	@Test
	void postReturnForAnOrderOfSomeoneElseIs404() throws Exception {
		mvc.perform(post("/api/returns").with(markus())
					.contentType(MediaType.APPLICATION_JSON).content(returnJson()))
			.andExpect(status().isNotFound());
	}

	@Test
	void getReturnsListsOnlyOwnReturns() throws Exception {
		lenasReturn();
		mvc.perform(get("/api/returns").with(markus())).andExpect(jsonPath("$.totalItems").value(0));
		mvc.perform(get("/api/returns").param("status", "REQUESTED").with(markus()))
			.andExpect(jsonPath("$.totalItems").value(0));
	}

	@Test
	void getReturnOfSomeoneElseIs404() throws Exception {
		mvc.perform(get("/api/returns/" + lenasReturn()).with(markus())).andExpect(status().isNotFound());
	}

	@Test
	void patchReturnIsOnlyForAdmins() throws Exception {
		mvc.perform(patch("/api/returns/" + lenasReturn()).with(markus())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"status\": \"REJECTED\" }"))
			.andExpect(status().isForbidden());
	}

	// ---- Konto (ohne ID in der URL, deshalb gibt es kein fremdes Konto zum Aufrufen) ----

	@Test
	void getAccountShowsTheOwnAccount() throws Exception {
		mvc.perform(get("/api/account").with(markus())).andExpect(jsonPath("$.email").value("markus@example.de"));
	}

	@Test
	void patchAccountChangesOnlyTheOwnAccount() throws Exception {
		mvc.perform(patch("/api/account").with(markus())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"id\": 1, \"name\": \"Markus Neu\" }"))
			.andExpect(status().isOk());
		mvc.perform(get("/api/account").with(lena())).andExpect(jsonPath("$.name").value("Lena Muster"));
	}

	@Test
	void putPasswordChangesOnlyTheOwnPassword() throws Exception {
		mvc.perform(put("/api/account/password").with(markus())
					.contentType(MediaType.APPLICATION_JSON)
					.content("{ \"currentPassword\": \"geheim1234\", \"newPassword\": \"neuesPasswort1\" }"))
			.andExpect(status().isNoContent());
		assertEquals(true, passwordEncoder.matches("geheim1234",
				users.findByEmail("lena@example.de").orElseThrow().getPasswordHash()));
	}

	@Test
	void deleteAccountDeletesOnlyTheOwnAccount() throws Exception {
		mvc.perform(delete("/api/account").with(markus())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"currentPassword\": \"geheim1234\" }"))
			.andExpect(status().isNoContent());
		mvc.perform(get("/api/account/addresses").with(lena())).andExpect(jsonPath("$.length()").value(1));
	}

	// ---- Adressen ----

	@Test
	void getAddressesListsOnlyOwnAddresses() throws Exception {
		mvc.perform(get("/api/account/addresses").with(markus())).andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void postAddressIsSavedInTheOwnAccount() throws Exception {
		mvc.perform(post("/api/account/addresses").with(markus())
					.contentType(MediaType.APPLICATION_JSON).content(ADDRESS))
			.andExpect(status().isCreated());
		mvc.perform(get("/api/account/addresses").with(lena())).andExpect(jsonPath("$.length()").value(1));
	}

	@Test
	void putAddressOfSomeoneElseIs404() throws Exception {
		mvc.perform(put("/api/account/addresses/" + lenasAddress).with(markus())
					.contentType(MediaType.APPLICATION_JSON).content(ADDRESS.replace("Aalen", "Ulm")))
			.andExpect(status().isNotFound());
		mvc.perform(get("/api/account/addresses").with(lena())).andExpect(jsonPath("$[0].city").value("Aalen"));
	}

	@Test
	void deleteAddressOfSomeoneElseIs404() throws Exception {
		mvc.perform(delete("/api/account/addresses/" + lenasAddress).with(markus())).andExpect(status().isNotFound());
		mvc.perform(get("/api/account/addresses").with(lena())).andExpect(jsonPath("$.length()").value(1));
	}

	// ---- Bewertungen ----

	@Test
	void getMyReviewDoesNotShowTheReviewOfSomeoneElse() throws Exception {
		mvc.perform(get("/api/products/" + mango.getId() + "/reviews/mine").with(markus()))
			.andExpect(jsonPath("$.text").doesNotExist());
	}

	@Test
	void putMyReviewDoesNotChangeTheReviewOfSomeoneElse() throws Exception {
		deliver(order(markus(), mango, 1));
		mvc.perform(put("/api/products/" + mango.getId() + "/reviews/mine").with(markus())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"stars\": 1, \"text\": \"Von Markus\" }"))
			.andExpect(status().isOk());
		mvc.perform(get("/api/products/" + mango.getId() + "/reviews/mine").with(lena()))
			.andExpect(jsonPath("$.stars").value(5))
			.andExpect(jsonPath("$.text").value("Von Lena"));
	}

	@Test
	void reviewListWithFullNamesIsOnlyForAdmins() throws Exception {
		mvc.perform(get("/api/reviews").with(markus())).andExpect(status().isForbidden());
	}

	// ---- Merkliste ----

	@Test
	void getWishlistShowsOnlyTheOwnList() throws Exception {
		mvc.perform(get("/api/wishlist").with(markus())).andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void putAndDeleteWishlistChangeOnlyTheOwnList() throws Exception {
		mvc.perform(put("/api/wishlist/" + mango.getId()).with(markus())).andExpect(status().isNoContent());
		mvc.perform(delete("/api/wishlist/" + mango.getId()).with(markus())).andExpect(status().isNoContent());
		mvc.perform(get("/api/wishlist").with(lena())).andExpect(jsonPath("$.length()").value(1));
	}

	// ---- Ohne Anmeldung ----

	@Test
	void guestsGet401EverywhereWithCustomerData() throws Exception {
		for (String url : new String[] { "/api/auth/me", "/api/orders", "/api/orders/" + lenasOrder,
				"/api/orders/" + lenasOrder + "/returns", "/api/returns", "/api/returns/1", "/api/account",
				"/api/account/addresses", "/api/wishlist", "/api/reviews",
				"/api/products/" + mango.getId() + "/reviews/mine", "/api/discount-codes/HYROX10" }) {
			mvc.perform(get(url)).andExpect(status().isUnauthorized());
		}
	}
}
