# CLAUDE.md

Project guidance for AI agents. opencode reaches this file through the pointer
in `AGENTS.md`; Claude Code reads it directly.

## What this is

The E-Commerce-Hub of Gruppe 02 (Projektseminar Programmierung, HS Aalen):
a supplement shop for Hyrox athletes. Angular SPA + Spring Boot REST API + MariaDB,
wired together by `docker compose`. The domain language (UI texts, docs, error
messages) is **German**; code identifiers are English.

| | |
| --- | --- |
| Frontend | Angular 22 + Angular Material → static files, served by nginx:80 |
| Backend | Spring Boot 4.1.1, Java 21, REST under `/api` |
| Database | MariaDB 11.4 (container `db`, volume `db-data`), see ADR-0001 |
| Auth | Spring Security, session cookie (`SameSite=Strict`), roles CUSTOMER/ADMIN, see ADR-0004 |
| Uploads | product images in volume `images` → `/data/images`, served at `/api/images/{uuid}.ext`, ADR-0007 |
| Tests | JUnit + MockMvc against H2 (backend), Vitest via `ng test` (frontend) |

## Architecture

```
browser ──▶ nginx :80 ──▶ index.html + hashed JS/CSS + /images/*.svg
                │
                └──▶ /api/* ──▶ backend:8080 ──▶ db:3306 (Compose network only)
```

- The frontend always requests **relative** paths (`/api/products`). Never hard-code
  a host, port or absolute URL into the Angular app — that keeps CORS out of the project.
- `backend` and `db` are **not published** to the host. That is deliberate.
- Startup order is enforced by healthchecks: `db` (healthcheck.sh) → `backend`
  (`/api/health`) → `frontend`. Do not add sleeps or restart loops.
- Schema is created by Hibernate (`ddl-auto=update`). Sample data is
  inserted by `SampleDataLoader` only when there are no categories yet.
- `AdminAccountInitializer` creates the single admin on first start. Password from
  `ADMIN_PASSWORD`, otherwise random and logged once. **Never put a real password in the repo**
  (Q3, ADR-0008); tests set `shop.admin.password` in `src/test/resources/application.properties`.

## Domain rules (see docs/anforderungen/)

- One product per flavour in Sprint 1 ("Whey Protein Schoko"); variants come later.
- Customers see `stockStatus` (`IN_STOCK` > 5, `LOW_STOCK` 1–5, `SOLD_OUT` 0), computed
  only in `StockStatus.java`. The admin page shows the exact `stock`.
- Product list = infinite scroll, 12 per page (ADR-0002). Search (`q`) and category
  (`kategorie`) live in the URL.
- A category with products cannot be deleted (409). Category names are unique, case-insensitive.
- Validation is binding in the backend; the frontend mirrors the rules with the same
  German messages (ADR-0003). Errors are Problem Details with an `errors` list per field.
- **Access (A2):** reading products/categories/images is public; every write on them is ADMIN
  (`SecurityConfig`). Orders need a login; `OrderService` additionally hides other customers'
  orders (404, not 403). Frontend guards are convenience only — always enforce in the backend.
- **Cart (ADR-0005):** lives in the browser (localStorage), only `{productId, quantity}`.
  The backend ignores any client price; `OrderService.place` locks products
  (`findAllByIdForUpdate`, ADR-0006), checks stock for all lines, then decrements (all or nothing → 409 with `items`).
- **Order status:** RECEIVED → PROCESSING → SHIPPED → DELIVERED, CANCELLED from RECEIVED/PROCESSING
  (restores stock). Transitions live only in `OrderStatus.next()`; the API returns
  `allowedNextStatuses` per viewer and the UI just renders them. Customers may cancel until SHIPPED (0029).
- **Forms:** every `<form (ngSubmit)>` needs `[formGroup]`. Without it the browser submits the form itself and
  reloads the page. Tests must click the button, never call the component method directly.
- **Locks (ADR-0006, ADR-0014):** stock, discount code, order (return/status) and return (refund) are loaded with
  `...ForUpdate`. Isolation is READ COMMITTED, otherwise a waiting transaction reads old data.
- **Discount codes:** `percent` or `amount`, never both; one use per customer; cancelling gives the use back.
- **Order total:** lines − discount + shipping. `applyShipping` comes last, the free-shipping limit counts after the discount (0031).
  Refunds use `getGoodsTotal()`, never `getTotal()`. The client sends `expectedTotal`; a mismatch is 409.
- **Reviews (ADR-0016):** only after a DELIVERED order, one per customer and product, visible at once; `HIDDEN` never counts.
- **Wishlist (ADR-0017):** server side, stores the price when added. Deleting a product or account must clean it up.
- **Session:** holds the account ID (`Authentication.details`), not the e-mail. Use `CurrentUser`.
- **Customer data (R1):** every new endpoint with customer data needs a test in `CustomerDataTests`.
- **Angular `effect`:** wrap loading in `untracked()`, otherwise the effect depends on what `load()` reads and loops.
- **URLs = state (C2):** every view's filters are query params (`q`, `kategorie`, `sort`,
  `verfuegbar`, `status`, `seite`); admin tabs are `/pflege/:reiter`. Invalid values fall back to defaults.
- Every endpoint must appear in `http/api.http` with a success and an error case (N2).

## Conventions

**Backend** (`de.hsaa.shop`, packages by feature: `product`, `category`, `account`, `security`, `order`, `discount`, `returns`, `shipping`, `review`, `wishlist`, `report`, `nutrition`, `image`, `common`, `sampledata`)

- Entities are plain JPA classes; API in/out are Java `record`s (`ProductRequest`,
  `ProductPatch`, `ProductResponse`, …). No Lombok. Never return an entity from a controller.
- Controllers stay thin; business rules live in `@Service` classes with `@Transactional`.
- Throw `NotFoundException` (404), `ConflictException` (409), `InvalidFieldException`
  (400 + field), `UnauthorizedException` (401) or `ForbiddenException` (403);
  `GlobalExceptionHandler` turns them into Problem Details.
- Who is calling: inject `CurrentUser` (`require()`, `isAdmin()`), never read the session directly.
- MockMvc tests: `.apply(springSecurity())` and `.with(user("…").roles("ADMIN"))` for writes.
- User-facing messages are German, complete sentences, no technical details.

**Frontend**

- Standalone components, signals for state, `inject()` for DI.
- All HTTP goes through services in `src/app/api/`; components never use `HttpClient` directly.
- Error texts come from `shared/errors.ts` (`userMessage`, `fieldErrors`); price/stock
  parsing and the stock labels from `shared/format.ts`.
- German locale is registered in `app.config.ts`; use the `currency` pipe for prices.
- Formatting: Prettier (`frontend/.prettierrc`). Run `npx prettier --write src` in `frontend/`.
- Tests use Vitest through `ng test` (jsdom, no browser needed). `e2e/` holds Playwright tests against the running shop.

**Docker**

- Images are built the production way, no hot reload in containers.
- Reset data (DB, accounts, orders, uploaded images, admin password): `docker compose down -v`.

## Gotchas

- **Corporate TLS interception.** Maven Central may arrive re-signed by a proxy CA and
  the build fails with `PKIX path building failed`. Put the root CA into
  `backend/docker/certs/` as `.pem` (gitignored, never commit it).
- **Tests run on H2, production on MariaDB.** SQL that only works in one of them will
  pass the tests and fail at runtime (or vice versa). Stick to JPA/Spring Data queries.
- **Dev proxy.** `ng serve` needs `proxy.conf.json`
  (`{ "/api": { "target": "http://localhost:8080", "secure": false } }`).
- **nginx config is load-bearing.** `frontend/nginx.conf` hosts the SPA *and* proxies `/api/`.

## Architecture Decision Records

Significant choices are recorded as ADRs in `docs/adr/` (MADR 4.0, German), file name
`NNNN-kurztitel.md`. Use the project skill ("ein ADR erstellen"). ADRs are immutable once
`angenommen` — supersede with a new record instead of editing an old one. Commit ADRs together
with the code they describe.

Requirements (user stories with acceptance criteria) live in `docs/anforderungen/`
(skill `anforderung`).
