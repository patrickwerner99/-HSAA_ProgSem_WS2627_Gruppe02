package de.hsaa.shop.account;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import de.hsaa.shop.account.AccountDtos.AccountDeleteRequest;
import de.hsaa.shop.account.AccountDtos.AccountUpdateRequest;
import de.hsaa.shop.account.AccountDtos.AddressRequest;
import de.hsaa.shop.account.AccountDtos.AddressResponse;
import de.hsaa.shop.account.AccountDtos.PasswordChangeRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;

/**
 * Das eigene Konto unter /api/account (nur angemeldet, Sprint 3 E1/E2).
 *
 * <pre>
 * GET    /api/account                    eigene Kontodaten                     200 / 401
 * PATCH  /api/account                    Name / E-Mail ändern                  200 / 400 / 401 / 409
 * DELETE /api/account                    Konto löschen (mit Passwort)         204 / 400 / 401 / 403 / 409
 * PUT    /api/account/password           Passwort ändern                       204 / 400 / 401
 * GET    /api/account/addresses          gespeicherte Adressen                 200 / 401
 * POST   /api/account/addresses          Adresse anlegen                       201 / 400 / 401 / 409
 * PUT    /api/account/addresses/{id}     Adresse ändern (auch: Standard)       200 / 400 / 401 / 404
 * DELETE /api/account/addresses/{id}     Adresse löschen                       204 / 401 / 404
 * </pre>
 */
@RestController
@RequestMapping("/api/account")
public class AccountController {

	private final AccountSettingsService service;

	public AccountController(AccountSettingsService service) {
		this.service = service;
	}

	@GetMapping
	public UserResponse get() {
		return service.get();
	}

	@PatchMapping
	public UserResponse update(@Valid @RequestBody AccountUpdateRequest request) {
		return UserResponse.from(service.update(request));
	}

	/** Konto löschen und gleich abmelden, denn das Konto zur Sitzung gibt es danach nicht mehr. */
	@DeleteMapping
	public ResponseEntity<Void> delete(@Valid @RequestBody AccountDeleteRequest request,
			HttpServletRequest httpRequest) {
		service.deleteAccount(request.currentPassword());
		HttpSession session = httpRequest.getSession(false);
		if (session != null) {
			session.invalidate();
		}
		SecurityContextHolder.clearContext();
		return ResponseEntity.noContent().build();
	}

	@PutMapping("/password")
	public ResponseEntity<Void> changePassword(@Valid @RequestBody PasswordChangeRequest request) {
		service.changePassword(request);
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/addresses")
	public List<AddressResponse> addresses() {
		return service.addresses();
	}

	@PostMapping("/addresses")
	public ResponseEntity<AddressResponse> addAddress(@Valid @RequestBody AddressRequest request) {
		AddressResponse created = service.addAddress(request);
		return ResponseEntity.created(URI.create("/api/account/addresses/" + created.id())).body(created);
	}

	@PutMapping("/addresses/{id}")
	public AddressResponse updateAddress(@PathVariable Long id, @Valid @RequestBody AddressRequest request) {
		return service.updateAddress(id, request);
	}

	@DeleteMapping("/addresses/{id}")
	public ResponseEntity<Void> deleteAddress(@PathVariable Long id) {
		service.deleteAddress(id);
		return ResponseEntity.noContent().build();
	}
}
