import { expect, test } from "@playwright/test";
import {
  ADMIN_PASSWORT,
  adresseAusfuellen,
  anmelden,
  inDenWarenkorb,
  registrieren,
  zustellen,
} from "./helfer";

// Wege, die den Admin brauchen. Vorher ADMIN_PASSWORD setzen (Passwort aus dem Backend-Log).
test.skip(!ADMIN_PASSWORT, "ADMIN_PASSWORD ist nicht gesetzt");

const ADMIN = "admin@hyrox-shop.local";

test("Sale: fehlender Zeitraum wird gemeldet, normaler Preis bleibt beim Bearbeiten (0023)", async ({
  page,
}) => {
  await anmelden(page, ADMIN, ADMIN_PASSWORT);
  await page.goto("/pflege/produkte");
  const zeile = page
    .getByRole("row")
    .filter({ hasText: "Energieriegel Banane" });
  await zeile.getByRole("button", { name: "Bearbeiten" }).click();
  const dialog = page.getByRole("dialog");

  await dialog.getByLabel("Sale-Preis").fill("1,49");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(
    dialog.getByText("Bitte angeben, ab wann der Sale gilt."),
  ).toBeVisible();
  await expect(
    dialog.getByText("Bitte angeben, bis wann der Sale gilt."),
  ).toBeVisible();

  await dialog.getByLabel("von", { exact: true }).fill("2026-01-01T08:00");
  await dialog.getByLabel("bis", { exact: true }).fill("2025-12-31T18:00");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(
    dialog.getByText("Das Ende muss nach dem Beginn liegen."),
  ).toBeVisible();

  await dialog.getByLabel("bis", { exact: true }).fill("2099-12-31T18:30");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(dialog).toBeHidden();
  await expect(zeile).toContainText(/Sale 1,49\s€ bis 31\.12\., 18:30/);

  // Noch einmal öffnen und nur speichern: Der normale Preis darf nicht zum Sale-Preis werden.
  await zeile.getByRole("button", { name: "Bearbeiten" }).click();
  await expect(dialog.getByLabel("Preis", { exact: true })).toHaveValue("2,19");
  await dialog.getByLabel("Sale-Preis").fill("");
  await dialog.getByLabel("von", { exact: true }).fill("");
  await dialog.getByLabel("bis", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(dialog).toBeHidden();
  await expect(zeile).not.toContainText("Sale");
  await expect(zeile.getByLabel(/^Preis von/)).toHaveValue("2,19");
});

test("Rabattcode mit festem Betrag anlegen (0024)", async ({ page }) => {
  await anmelden(page, ADMIN, ADMIN_PASSWORT);
  await page.goto("/pflege/rabattcodes");
  const code = `E2E-${Date.now() % 1000000}`;
  await page.getByLabel("Code", { exact: true }).fill(code);
  await page.getByLabel("Rabatt", { exact: true }).fill("60");
  await page.getByRole("button", { name: "Code anlegen" }).click();
  await expect(page.getByText("Ganze Zahl von 1 bis 50.")).toBeVisible();
  await page.getByLabel("Art").click();
  await page.getByRole("option", { name: "Fester Betrag (€)" }).click();
  await page.getByLabel("Rabatt", { exact: true }).fill("7,50");
  await page.getByRole("button", { name: "Code anlegen" }).click();
  await expect(page.getByRole("row").filter({ hasText: code })).toContainText(
    /7,50\s€/,
  );
});

test("Retoure vom Kunden bis zur reduzierten Retourenware (0025, 0026)", async ({
  page,
  playwright,
  browser,
}, info) => {
  const baseURL = info.project.use.baseURL!;
  await registrieren(page);
  await inDenWarenkorb(page, "Hyrox-Supplement Orange", 2);
  await page.goto("/warenkorb");
  await adresseAusfuellen(page);
  await page.getByRole("button", { name: "Jetzt bestellen" }).click();
  await expect(
    page.getByRole("heading", { name: /Bestellung #/ }),
  ).toBeVisible();
  const nummer = Number(page.url().split("/").pop());
  const adminApi = await playwright.request.newContext({ baseURL });
  await zustellen(adminApi, nummer);

  await page.reload();
  await page.getByRole("button", { name: "Ware zurückschicken" }).click();
  await page.getByRole("spinbutton").fill("9"); // mehr als gekauft → wird auf 2 begrenzt
  await page.getByLabel("Grund").fill("Falsche Sorte bestellt");
  await expect(page.getByRole("spinbutton")).toHaveValue("2");
  await page.getByRole("spinbutton").fill("1");
  await page.getByRole("button", { name: "Retoure anmelden" }).click();
  await expect(page.getByText(/Retoure #/)).toBeVisible();

  const adminSeite = await (await browser.newContext({ baseURL })).newPage();
  await anmelden(adminSeite, ADMIN, ADMIN_PASSWORT);
  await adminSeite.goto("/pflege/retouren");
  const karte = adminSeite
    .getByRole("article")
    .filter({ hasText: `Bestellung #${nummer}` });
  await karte.getByRole("button", { name: "Eingegangen und geprüft" }).click();
  await expect(karte).toBeHidden(); // nicht mehr „Offen“
  await adminSeite.goto("/pflege/retouren?status=RECEIVED");
  await karte.getByRole("button", { name: "Erstattung abschließen" }).click();
  await expect(karte).toBeHidden();

  await page.goto("/retouren");
  await expect(
    page.getByText(/Erstattet: 39,90\s€|Erstattet: 29,90\s€/),
  ).toBeVisible();
  await page.goto("/sale?q=Hyrox-Supplement Orange");
  await expect(
    page.getByText("Retourenware, originalverschlossen"),
  ).toBeVisible();
});

test("Gleichzeitige Retouren: Es geht nie mehr zurück als gekauft (0025, ADR-0014)", async ({
  page,
  playwright,
}, info) => {
  await registrieren(page);
  const productId = await inDenWarenkorb(page, "Energy-Gel Cola");
  const bestellt = await page.request.post("/api/orders", {
    data: {
      items: [{ productId, quantity: 1 }],
      deliveryAddress: {
        name: "Lena Muster",
        street: "Beethovenstraße 1",
        postalCode: "73430",
        city: "Aalen",
      },
    },
  });
  const orderId = (await bestellt.json()).id;
  const adminApi = await playwright.request.newContext({
    baseURL: info.project.use.baseURL!,
  });
  await zustellen(adminApi, orderId);

  // Zehnmal gleichzeitig abschicken, wie beim schnellen Mehrfachklick.
  const antworten = await Promise.all(
    Array.from({ length: 10 }, () =>
      page.request.post("/api/returns", {
        data: {
          orderId,
          reason: "Doppelklick",
          items: [{ productId, quantity: 1 }],
        },
      }),
    ),
  );
  const codes = antworten.map((a) => a.status()).sort();
  expect(codes).toEqual([201, ...Array(9).fill(409)]);
});

test("Links auf gefilterte Pflege-Ansichten öffnen genau diese Ansicht (0013)", async ({
  page,
}) => {
  // Ohne Anmeldung: erst anmelden, dann genau dorthin zurück.
  await page.goto("/pflege/bestellungen?status=CANCELLED");
  await page.getByLabel("E-Mail").fill(ADMIN);
  await page.getByLabel("Passwort").fill(ADMIN_PASSWORT);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).toHaveURL(/\/pflege\/bestellungen\?status=CANCELLED$/);
  await expect(page.getByRole("button", { name: "Storniert" })).toHaveClass(
    /selected/,
  );

  await page.goto("/pflege/retouren?status=alle");
  await expect(
    page.getByRole("button", { name: "Alle", exact: true }),
  ).toHaveClass(/selected/);
  await expect(page).toHaveURL(/status=alle$/);
  await page.goto("/pflege/retouren?status=quatsch");
  await expect(page.getByRole("button", { name: "Offen" })).toHaveClass(
    /selected/,
  );
});
