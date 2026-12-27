package de.hsaa.shop.report;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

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

/** Sprint 4, L1: Umsatz und Anzahl für einen Zeitraum (docs/anforderungen/0034). */
@SpringBootTest
@Transactional
class ReportApiTests {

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

	private org.springframework.test.web.servlet.ResultActions report(LocalDate from, LocalDate to) throws Exception {
		return mvc.perform(get("/api/reports/sales").param("from", from.toString()).param("to", to.toString())
				.with(admin()));
	}

	/** 1 × 27,90 € und 2 × 27,90 €: 27,90 + 4,90 Versand + 55,80 (Versand frei) = 88,60 €. */
	@Test
	void sumsUpOrdersOfTheDay() throws Exception {
		LocalDate today = ShopTime.today();
		order(lena(), product("EAA Mango"), 1);
		order(markus(), product("EAA Mango"), 2);
		report(today, today)
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.orderCount").value(2))
			.andExpect(jsonPath("$.revenue").value(88.6))
			.andExpect(jsonPath("$.refunded").value(0));
	}

	@Test
	void cancelledOrdersDoNotCount() throws Exception {
		LocalDate today = ShopTime.today();
		long id = order(lena(), product("EAA Mango"), 1);
		mvc.perform(patch("/api/orders/" + id).with(lena())
					.contentType(MediaType.APPLICATION_JSON).content("{ \"status\": \"CANCELLED\" }"))
			.andExpect(status().isOk());
		report(today, today)
			.andExpect(jsonPath("$.orderCount").value(0))
			.andExpect(jsonPath("$.revenue").value(0));
	}

	@Test
	void ordersOutsideThePeriodDoNotCount() throws Exception {
		LocalDate today = ShopTime.today();
		order(lena(), product("EAA Mango"), 1);
		report(today.minusDays(10), today.minusDays(1)).andExpect(jsonPath("$.orderCount").value(0));
		report(today.plusDays(1), today.plusDays(10)).andExpect(jsonPath("$.orderCount").value(0));
		report(today.minusDays(1), today.plusDays(1)).andExpect(jsonPath("$.orderCount").value(1));
	}

	@Test
	void showsWhatWasRefunded() throws Exception {
		LocalDate today = ShopTime.today();
		Product mango = product("EAA Mango");
		long orderId = order(lena(), mango, 1);
		deliver(orderId);
		long returnId = idOf(mvc.perform(post("/api/returns").with(lena())
					.contentType(MediaType.APPLICATION_JSON)
					.content("{ \"orderId\": %d, \"reason\": \"Falsch bestellt\", \"items\": [ { \"productId\": %d, \"quantity\": 1 } ] }"
							.formatted(orderId, mango.getId())))
			.andReturn().getResponse().getContentAsString());
		for (String json : new String[] {
				"{ \"status\": \"RECEIVED\", \"conditions\": [ { \"productId\": %d, \"condition\": \"USED\" } ] }"
						.formatted(mango.getId()),
				"{ \"status\": \"REFUNDED\" }" }) {
			mvc.perform(patch("/api/returns/" + returnId).with(admin())
						.contentType(MediaType.APPLICATION_JSON).content(json))
				.andExpect(status().isOk());
		}
		report(today, today)
			.andExpect(jsonPath("$.revenue").value(32.8))
			.andExpect(jsonPath("$.refunded").value(27.9));
		assertEquals(1, users.findAll().stream().filter(u -> u.getEmail().equals("lena@example.de")).count());
	}

	@Test
	void endBeforeStartIsRejectedAndOnlyAdminsSeeTheReport() throws Exception {
		LocalDate today = ShopTime.today();
		mvc.perform(get("/api/reports/sales").with(admin())).andExpect(status().isBadRequest());
		report(today, today.minusDays(1))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.errors[0].field").value("to"));
		mvc.perform(get("/api/reports/sales").param("from", "2026-01-01").param("to", "2026-12-31").with(lena()))
			.andExpect(status().isForbidden());
		mvc.perform(get("/api/reports/sales").param("from", "2026-01-01").param("to", "2026-12-31"))
			.andExpect(status().isUnauthorized());
	}
}
