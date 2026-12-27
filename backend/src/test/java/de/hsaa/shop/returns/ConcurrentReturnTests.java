package de.hsaa.shop.returns;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import de.hsaa.shop.account.AppUser;
import de.hsaa.shop.account.AppUserRepository;
import de.hsaa.shop.account.Role;
import de.hsaa.shop.common.ConflictException;
import de.hsaa.shop.order.DeliveryAddress;
import de.hsaa.shop.order.OrderLine;
import de.hsaa.shop.order.OrderStatus;
import de.hsaa.shop.order.ShopOrder;
import de.hsaa.shop.order.ShopOrderRepository;
import de.hsaa.shop.product.Product;
import de.hsaa.shop.product.ProductRepository;
import de.hsaa.shop.returns.ReturnDtos.ReturnItemRequest;
import de.hsaa.shop.returns.ReturnDtos.ReturnRequest;

/**
 * Fehler aus Review 3: Mehrere gleichzeitige Retouren zur selben Bestellung gingen alle durch (ADR-0014).
 * Ohne @Transactional, denn jeder Thread braucht seine eigene, echte Transaktion. Deshalb räumt der Test
 * hinterher selbst auf.
 */
@SpringBootTest
class ConcurrentReturnTests {

	private static final int REQUESTS = 8;
	private static final String EMAIL = "parallel@example.de";

	@Autowired
	private ReturnService returnService;

	@Autowired
	private ProductReturnRepository returns;

	@Autowired
	private ShopOrderRepository orders;

	@Autowired
	private ProductRepository products;

	@Autowired
	private AppUserRepository users;

	private AppUser customer;
	private ShopOrder order;
	private Long productId;

	@BeforeEach
	void deliveredOrderWithOnePiece() {
		Product product = products.findAll().getFirst();
		productId = product.getId();
		customer = users.save(new AppUser(EMAIL, "Parallel", "-", Role.CUSTOMER));
		order = new ShopOrder(customer, new DeliveryAddress("Lena Muster", "Beethovenstraße 1", "73430", "Aalen"));
		order.addLine(new OrderLine(productId, product.getName(), product.getPrice(), 1));
		order.setStatus(OrderStatus.DELIVERED);
		order = orders.save(order);
	}

	@AfterEach
	void cleanUp() {
		returns.deleteAll(returns.findByOrderIdOrderByCreatedAtAsc(order.getId()));
		orders.delete(order);
		users.delete(customer);
	}

	@Test
	void onlyOneOfManySimultaneousReturnsSucceeds() throws Exception {
		Callable<Boolean> request = () -> {
			SecurityContextHolder.getContext().setAuthentication(
					UsernamePasswordAuthenticationToken.authenticated(EMAIL, null, List.of()));
			try {
				returnService.create(new ReturnRequest(order.getId(),
						List.of(new ReturnItemRequest(productId, 1)), "Doppelklick"));
				return true;
			}
			catch (ConflictException ex) {
				return false; // "kannst du höchstens 0 Stück zurückschicken"
			}
			finally {
				SecurityContextHolder.clearContext();
			}
		};

		int succeeded = 0;
		try (ExecutorService threads = Executors.newFixedThreadPool(REQUESTS)) {
			List<Callable<Boolean>> all = new ArrayList<>();
			for (int i = 0; i < REQUESTS; i++) {
				all.add(request);
			}
			for (Future<Boolean> result : threads.invokeAll(all)) {
				if (result.get()) {
					succeeded++;
				}
			}
		}
		assertEquals(1, succeeded);
		assertEquals(1, returns.findByOrderIdOrderByCreatedAtAsc(order.getId()).size());
	}
}
