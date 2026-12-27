import { expect, test } from "@playwright/test";
import {
  ADMIN_PASSWORT,
  adminApi,
  adresseAusfuellen,
  anmelden,
  bestand,
  bestellen,
  inDenWarenkorb,
  registrieren,
  zustellen,
} from "./helfer";

// Sprint 4, R2 (docs/anforderungen/0036): die wichtigsten Kundenwege im Browser, jeweils mit einem Fehlerfall.
// Geprüft wird, was der Kunde sieht. Abkürzungen über die API gibt es nur für das, was der Admin nebenbei tut.

const ADMIN = "admin@hyrox-shop.local";

// ---- Bestellen ----

test("Bestellen: Versandkosten stehen vor dem Bestellen da und genauso in der Bestellung (0031)", async ({
  page,
}) => {
  await registrieren(page);
  await inDenWarenkorb(page, "EAA Mango");
  await page.goto("/warenkorb");
  const summe = page.locator(".summary");
  await expect(summe).toContainText(/Versand\s*4,90\s€/);
  await expect(summe).toContainText("dann ist der Versand kostenlos");
  await expect(summe).toContainText(/Summe\s*32,80\s€/);

  // Zweites Stück: 55,80 € liegen über der Grenze von 50 €.
  await page.getByRole("button", { name: "Eins mehr" }).click();
  await expect(summe).toContainText(/Versand\s*kostenlos/);

  await bestellen(page);
  await expect(page.getByRole("row", { name: /Versand/ })).toContainText(
    "kostenlos",
  );
  await expect(page.getByRole("row", { name: /Gesamt/ })).toContainText(
    /55,80\s€/,
  );
});

test("Bestellen, Fehlerfall: Preis ändert sich, während der Warenkorb offen ist (0031)", async ({
  page,
  playwright,
  baseURL,
}) => {
  const admin = await playwright.request.newContext({ baseURL });
  await adminApi(admin);
  await registrieren(page);
  const produkt = await inDenWarenkorb(page, "EAA Mango");
  await page.goto("/warenkorb");
  await adresseAusfuellen(page);
  await expect(page.locator(".summary")).toContainText(/Summe\s*32,80\s€/);

  await admin.patch(`/api/products/${produkt}`, { data: { price: 28.9 } });
  try {
    await page.getByRole("button", { name: "Jetzt bestellen" }).click();
    await expect(
      page.getByText("Inzwischen hat sich ein Preis geändert."),
    ).toBeVisible();
    await expect(page.locator(".summary")).toContainText(/Summe\s*33,80\s€/);
    await expect(page).toHaveURL(/warenkorb/);
  } finally {
    await admin.patch(`/api/products/${produkt}`, { data: { price: 27.9 } });
  }
  await page.goto("/bestellungen");
  await expect(page.getByText("Du hast noch nichts bestellt.")).toBeVisible();
});

// ---- Stornieren ----

test("Stornieren: geht auch noch in Bearbeitung, Bestand und Rabattcode kommen zurück (0029)", async ({
  page,
  playwright,
  baseURL,
}) => {
  const admin = await playwright.request.newContext({ baseURL });
  await adminApi(admin);
  await registrieren(page);
  const produkt = await inDenWarenkorb(page, "Kreatin Neutral", 2);
  const vorher = await bestand(page, produkt);
  await page.goto("/warenkorb");
  await page.getByLabel("Rabattcode").fill("HYROX10");
  await page.getByRole("button", { name: "Einlösen" }).click();
  await expect(page.getByText("−10 %")).toBeVisible();
  await adresseAusfuellen(page);
  await page.getByRole("button", { name: "Jetzt bestellen" }).click();
  await expect(
    page.getByRole("heading", { name: /Bestellung #/ }),
  ).toBeVisible();
  const nummer = Number(page.url().split("/").pop());
  expect(await bestand(page, produkt)).toBe(vorher - 2);

  await admin.patch(`/api/orders/${nummer}`, {
    data: { status: "PROCESSING" },
  });
  await page.reload();
  await expect(page.getByText("In Bearbeitung").first()).toBeVisible();
  await page.getByRole("button", { name: "Bestellung stornieren" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Stornieren" })
    .click();
  await expect(page.getByText("Storniert").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Bestellung stornieren" }),
  ).toHaveCount(0);
  expect(await bestand(page, produkt)).toBe(vorher);

  // Der Code ist wieder frei: Derselbe Kunde kann ihn noch einmal einlösen.
  await inDenWarenkorb(page, "Kreatin Neutral");
  await page.goto("/warenkorb");
  await page.getByLabel("Rabattcode").fill("HYROX10");
  await page.getByRole("button", { name: "Einlösen" }).click();
  await expect(page.getByText("−10 %")).toBeVisible();
});

test("Stornieren, Fehlerfall: Bestellung wurde inzwischen verschickt (0029)", async ({
  page,
  playwright,
  baseURL,
}) => {
  const admin = await playwright.request.newContext({ baseURL });
  await adminApi(admin);
  await registrieren(page);
  const produkt = await inDenWarenkorb(page, "EAA Mango");
  const nummer = await bestellen(page);
  const nachher = await bestand(page, produkt);

  // Die Seite ist noch offen und zeigt den Knopf, währenddessen verschickt der Shop.
  for (const status of ["PROCESSING", "SHIPPED"]) {
    await admin.patch(`/api/orders/${nummer}`, { data: { status } });
  }
  await page.getByRole("button", { name: "Bestellung stornieren" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Stornieren" })
    .click();
  await expect(
    page.getByText("Diese Bestellung kann nicht mehr storniert werden"),
  ).toBeVisible();
  await expect(page.getByText("Versendet").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Bestellung stornieren" }),
  ).toHaveCount(0);
  expect(await bestand(page, produkt)).toBe(nachher);
});

// ---- Bewerten ----

test("Bewerten: nach der Zustellung bewerten, Admin blendet aus, Durchschnitt ändert sich (0032, 0033)", async ({
  page,
  browser,
  playwright,
  baseURL,
}) => {
  const admin = await playwright.request.newContext({ baseURL });
  await registrieren(page);
  const produkt = await inDenWarenkorb(page, "EAA Mango");
  await zustellen(admin, await bestellen(page));
  await page.reload();
  await page.getByRole("link", { name: "Bewerten" }).click();
  await expect(page).toHaveURL(new RegExp(`/produkte/${produkt}$`));

  // Fehlerfall: ohne Sterne passiert nichts, der Kunde sieht warum.
  await page.getByLabel("Dein Text (optional)").fill("Schmeckt super");
  await page.getByRole("button", { name: "Bewertung speichern" }).click();
  await expect(page.getByText("Bitte wähle 1 bis 5 Sterne.")).toBeVisible();

  const text = `Schmeckt super ${Date.now()}`;
  await page.getByLabel("Dein Text (optional)").fill(text);
  await page.getByLabel("4 ★").check();
  await page.getByRole("button", { name: "Bewertung speichern" }).click();
  await expect(page.getByText("Danke für deine Bewertung!")).toBeVisible();

  // Ein Gast sieht sie, mit gekürztem Namen.
  const gast = await browser.newPage();
  await gast.goto(`/produkte/${produkt}`);
  const eintrag = gast.getByRole("listitem").filter({ hasText: text });
  await expect(eintrag).toContainText("Lena M.");
  await expect(gast.getByText(/\d,\d von 5/)).toBeVisible();

  // Der Admin findet sie unter „Neu“ und blendet sie aus.
  const pflege = await browser.newPage();
  await anmelden(pflege, ADMIN, ADMIN_PASSWORT);
  await pflege.goto("/pflege/bewertungen");
  const zeile = pflege.getByRole("row").filter({ hasText: text });
  await zeile.getByRole("button", { name: "Ausblenden" }).click();
  await expect(zeile).toHaveCount(0);

  await gast.reload();
  await expect(
    gast.getByRole("heading", { name: "Bewertungen" }),
  ).toBeVisible();
  await expect(eintrag).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByText("Deine Bewertung wurde vom Shop ausgeblendet."),
  ).toBeVisible();
});

test("Bewerten, Fehlerfall: ohne Kauf und vor der Zustellung geht es nicht (0032)", async ({
  page,
}) => {
  await registrieren(page);
  const produkt = await inDenWarenkorb(page, "EAA Mango");
  const hinweis = page.getByText(
    "sobald du es bei uns gekauft und erhalten hast",
  );
  await expect(hinweis).toBeVisible();
  await bestellen(page);
  await page.goto(`/produkte/${produkt}`);
  await expect(hinweis).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Bewertung speichern" }),
  ).toHaveCount(0);
});

// ---- Nochmal bestellen ----

test("Nochmal bestellen: ein Klick, dann liegt alles im Warenkorb (0030)", async ({
  page,
}) => {
  await registrieren(page);
  await inDenWarenkorb(page, "EAA Mango", 2);
  await bestellen(page);
  await expect(
    page.getByRole("link", { name: /^Warenkorb/ }),
  ).not.toContainText("2");
  await page.getByRole("button", { name: "Nochmal bestellen" }).click();
  await expect(
    page.getByText("2 Artikel in den Warenkorb gelegt"),
  ).toBeVisible();
  await page.getByRole("link", { name: "Zum Warenkorb" }).click();
  await expect(page.locator(".line")).toHaveCount(1);
  await expect(page.locator(".line .value")).toHaveText("2");
});

// ---- Merkliste ----

test("Merkliste: Gast wird angemeldet, merkt ein Produkt und sieht, dass es günstiger wurde (0035)", async ({
  page,
  playwright,
  baseURL,
}) => {
  const admin = await playwright.request.newContext({ baseURL });
  await adminApi(admin);
  await registrieren(page);
  const produkt = await inDenWarenkorb(page, "EAA Mango");
  await page.getByRole("button", { name: "Merken" }).click();
  await expect(page.getByRole("button", { name: "Gemerkt" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Gemerkt" })).toBeVisible();

  await admin.patch(`/api/products/${produkt}`, { data: { price: 22.9 } });
  try {
    await page.getByRole("link", { name: "Merkliste" }).click();
    await expect(
      page.getByText(/5,00\s€ günstiger als beim Merken/),
    ).toBeVisible();
  } finally {
    await admin.patch(`/api/products/${produkt}`, { data: { price: 27.9 } });
  }
  await page.getByRole("button", { name: "Entfernen" }).click();
  await expect(page.getByText("Du hast noch nichts gemerkt.")).toBeVisible();

  await page.getByRole("button", { name: /Abmelden/ }).click();
  await expect(page.getByRole("link", { name: "Anmelden" })).toBeVisible();
  await page.goto(`/produkte/${produkt}`);
  await page.getByRole("button", { name: "Merken" }).click();
  await expect(page).toHaveURL(/anmelden\?zurueck=.*produkte/);
});

// ---- Betreiber ----

test("Admin legt Versandkosten fest, der Warenkorb zeigt sie sofort (0031)", async ({
  page,
  browser,
}) => {
  await anmelden(page, ADMIN, ADMIN_PASSWORT);
  await page.goto("/pflege/versand");
  const speichern = async (kosten: string, grenze: string) => {
    await page.getByLabel("Versandkosten pro Bestellung").fill(kosten);
    await page.getByLabel("Kostenlos ab Bestellwert").fill(grenze);
    await page.getByRole("button", { name: "Speichern" }).click();
  };
  await speichern("abc", "50");
  await expect(page.getByText("Betrag von 0 bis 100 €")).toBeVisible();
  try {
    await speichern("6,50", "100");
    await expect(page.getByText("Versandkosten gespeichert")).toBeVisible();
    const gast = await browser.newPage();
    await inDenWarenkorb(gast, "EAA Mango", 2);
    await gast.goto("/warenkorb");
    await expect(gast.locator(".summary")).toContainText(/Versand\s*6,50\s€/);
  } finally {
    await speichern("4,90", "50");
    await page.waitForLoadState("networkidle");
  }
});

test("Übersicht: neue Bestellung zählt, stornierte nicht, Zeitraum steht in der Adresse (0034)", async ({
  page,
  browser,
}) => {
  await anmelden(page, ADMIN, ADMIN_PASSWORT);
  const anzahl = async () => {
    await page.goto("/pflege/uebersicht");
    const feld = page.locator("dl div").filter({ hasText: "Bestellungen" });
    await expect(feld).toBeVisible();
    return Number(await feld.locator("dd").innerText());
  };
  const vorher = await anzahl();
  const kunde = await browser.newPage();
  await registrieren(kunde);
  await inDenWarenkorb(kunde, "EAA Mango");
  await bestellen(kunde);
  expect(await anzahl()).toBe(vorher + 1);

  await kunde.getByRole("button", { name: "Bestellung stornieren" }).click();
  await kunde
    .getByRole("dialog")
    .getByRole("button", { name: "Stornieren" })
    .click();
  await expect(kunde.getByText("Storniert").first()).toBeVisible();
  expect(await anzahl()).toBe(vorher);

  await page.goto("/pflege/uebersicht?von=2026-02-01&bis=2026-01-01");
  await expect(
    page.getByText("Das Ende darf nicht vor dem Beginn liegen."),
  ).toBeVisible();
  await page.getByLabel("Bis").fill("2026-02-28");
  await expect(page).toHaveURL(/bis=2026-02-28/);
  await expect(page.getByText("Umsatz", { exact: true })).toBeVisible();
});
