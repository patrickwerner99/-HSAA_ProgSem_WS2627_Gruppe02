package de.hsaa.shop.review;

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

/** Sprint 4, K1 und K2: bewerten, Durchschnitt, ausblenden (docs/anforderungen/0032, 0033). */
@SpringBootTest
@Transactional
class ReviewApiTests {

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

	private Product mango() {
		return product("EAA Mango");
	}

	private void buyAndReceive(RequestPostProcessor who) throws Exception {
		deliver(order(who, mango(), 1));
	}

	private void review(RequestPostProcessor who, int stars, String text, int expected) throws Exception {
		mvc.perform(put("/api/products/" + mango().getId() + "/reviews/mine").with(who)
					.contentType(MediaType.APPLICATION_JSON)
					.content("{ \"stars\": %d, \"text\": \"%s\" }".formatted(stars, text)))
			.andExpect(status().is(expected));
	}

	/** ID der neuesten Bewertung aus der Admin-Liste. */
	private long newestId() throws Exception {
		return idOf(mvc.perform(get("/api/reviews").with(admin()))
			.andReturn().getResponse().getContentAsString());
	}

	private void setStatus(RequestPostProcessor who, long id, String status, int expected) throws Exception {
		mvc.perform(patch("/api/reviews/" + id).with(who)
					.contentType(MediaType.APPLICATION_JSON).content("{ \"status\": \"" + status + "\" }"))
			.andExpect(status().is(expected));
	}

	// ---- K1 ----

	@Test
	void buyersReviewAndEverybodySeesTheAverage() throws Exception {
		buyAndReceive(lena());
		buyAndReceive(markus());
		review(lena(), 5, "Schmeckt super", 200);
		review(markus(), 4, "", 200);
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.average").value(4.5))
			.andExpect(jsonPath("$.reviews.totalItems").value(2));
	}

	/** Bewertungen sind öffentlich: Weder Nachname noch E-Mail dürfen darin stehen (R1). */
	@Test
	void publicReviewsDoNotShowTheFullName() throws Exception {
		buyAndReceive(lena());
		review(lena(), 5, "Gut", 200);
		String json = mvc.perform(get("/api/products/" + mango().getId() + "/reviews"))
			.andExpect(jsonPath("$.reviews.items[0].author").value("Lena M."))
			.andReturn().getResponse().getContentAsString();
		assertEquals(false, json.contains("Muster") || json.contains("example.de"));
	}

	@Test
	void onlyDeliveredProductsCanBeReviewed() throws Exception {
		review(lena(), 5, "Nie gekauft", 403);
		long id = order(lena(), mango(), 1);
		review(lena(), 5, "Noch unterwegs", 403);
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews/mine").with(lena()))
			.andExpect(jsonPath("$.allowed").value(false));
		deliver(id);
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews/mine").with(lena()))
			.andExpect(jsonPath("$.allowed").value(true));
		review(lena(), 5, "Ist da", 200);
	}

	@Test
	void reviewingTwiceChangesTheReviewInsteadOfAddingOne() throws Exception {
		buyAndReceive(lena());
		review(lena(), 1, "Falsch geklickt", 200);
		review(lena(), 5, "So meinte ich das", 200);
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews"))
			.andExpect(jsonPath("$.reviews.totalItems").value(1))
			.andExpect(jsonPath("$.average").value(5.0))
			.andExpect(jsonPath("$.reviews.items[0].text").value("So meinte ich das"));
	}

	@Test
	void starsMustBeBetweenOneAndFiveAndTheTextNotTooLong() throws Exception {
		buyAndReceive(lena());
		review(lena(), 0, "", 400);
		review(lena(), 6, "", 400);
		review(lena(), 5, "x".repeat(1001), 400);
	}

	@Test
	void productWithoutReviewsHasNoAverage() throws Exception {
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.average").doesNotExist())
			.andExpect(jsonPath("$.reviews.totalItems").value(0));
		mvc.perform(get("/api/products/999999/reviews")).andExpect(status().isNotFound());
	}

	// ---- K2 ----

	@Test
	void hiddenReviewsDoNotCountAndCanBeShownAgain() throws Exception {
		buyAndReceive(lena());
		buyAndReceive(markus());
		review(markus(), 5, "Top", 200);
		review(lena(), 1, "Werbung für etwas anderes", 200);
		long id = newestId();
		setStatus(admin(), id, "HIDDEN", 200);
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews"))
			.andExpect(jsonPath("$.average").value(5.0))
			.andExpect(jsonPath("$.reviews.totalItems").value(1));
		setStatus(admin(), id, "APPROVED", 200);
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews"))
			.andExpect(jsonPath("$.average").value(3.0));
	}

	@Test
	void adminFindsNewReviewsAndEditedOnesAreNewAgain() throws Exception {
		buyAndReceive(lena());
		review(lena(), 4, "Gut", 200);
		setStatus(admin(), newestId(), "APPROVED", 200);
		mvc.perform(get("/api/reviews").param("status", "NEW").with(admin()))
			.andExpect(jsonPath("$.totalItems").value(0));
		review(lena(), 4, "Jetzt mit anderem Text", 200);
		mvc.perform(get("/api/reviews").param("status", "NEW").with(admin()))
			.andExpect(jsonPath("$.totalItems").value(1));
	}

	/** Sonst könnte man eine ausgeblendete Bewertung durch Ändern wieder sichtbar machen. */
	@Test
	void hiddenReviewCannotBeEditedByTheCustomer() throws Exception {
		buyAndReceive(lena());
		review(lena(), 1, "Unpassend", 200);
		setStatus(admin(), newestId(), "HIDDEN", 200);
		review(lena(), 5, "Wieder da?", 409);
		mvc.perform(get("/api/products/" + mango().getId() + "/reviews/mine").with(lena()))
			.andExpect(jsonPath("$.hidden").value(true));
	}

	@Test
	void onlyAdminsModerate() throws Exception {
		buyAndReceive(lena());
		review(lena(), 4, "Gut", 200);
		setStatus(lena(), newestId(), "HIDDEN", 403);
		setStatus(admin(), newestId(), "NEW", 400);
		setStatus(admin(), 999999, "HIDDEN", 404);
	}
}
