import { APIRequestContext, Page, expect } from "@playwright/test";

export const ADRESSE = {
  name: "Lena Muster",
  street: "Beethovenstraße 1",
  postalCode: "73430",
  city: "Aalen",
};
export const PASSWORT = "geheim1234";
export const ADMIN_PASSWORT = process.env["ADMIN_PASSWORD"] ?? "";

/** Neuen Kunden über das Formular registrieren. Jeder Test bekommt einen eigenen. */
export async function registrieren(page: Page): Promise<string> {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.de`;
  await page.goto("/registrieren");
  await page.getByLabel("Name").fill("Lena Muster");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort", { exact: false }).first().fill(PASSWORT);
  const wiederholen = page.getByLabel(/wiederholen|bestätigen/i);
  if (await wiederholen.count()) {
    await wiederholen.fill(PASSWORT);
  }
  await page.getByRole("button", { name: "Konto anlegen" }).click();
  await expect(page.getByRole("button", { name: /Abmelden/ })).toBeVisible();
  return email;
}

export async function anmelden(
  page: Page,
  email: string,
  passwort: string,
): Promise<void> {
  await page.goto("/anmelden");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(passwort);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByRole("button", { name: /Abmelden/ })).toBeVisible();
}

/** Ein Produkt suchen (über die API) und auf seiner Seite in den Warenkorb legen. */
export async function inDenWarenkorb(
  page: Page,
  suche: string,
  menge = 1,
): Promise<number> {
  const antwort = await page.request.get("/api/products", {
    params: { q: suche, inStock: "true" },
  });
  const produkt = (await antwort.json()).items.find(
    (p: { returnedGoods: boolean; stock: number }) =>
      !p.returnedGoods && p.stock >= menge,
  );
  await page.goto(`/produkte/${produkt.id}`);
  for (let i = 1; i < menge; i++) {
    await page.getByRole("button", { name: "Eins mehr" }).click();
  }
  await page.getByRole("button", { name: "In den Warenkorb" }).click();
  return produkt.id;
}

export async function adresseAusfuellen(page: Page): Promise<void> {
  await page.getByLabel("Name des Empfängers").fill(ADRESSE.name);
  await page.getByLabel("Straße und Hausnummer").fill(ADRESSE.street);
  await page.getByLabel("PLZ").fill(ADRESSE.postalCode);
  await page.getByLabel("Ort", { exact: true }).fill(ADRESSE.city);
}

/** Als Admin eine Bestellung bis „Zugestellt“ weitersetzen (über die API, das testet api.http schon). */
export async function zustellen(
  admin: APIRequestContext,
  bestellung: number,
): Promise<void> {
  await adminApi(admin);
  for (const status of ["PROCESSING", "SHIPPED", "DELIVERED"]) {
    const antwort = await admin.patch(`/api/orders/${bestellung}`, {
      data: { status },
    });
    expect(antwort.status()).toBe(200);
  }
}

/** Aktueller Bestand, wie ihn der Shop anzeigt. */
export async function bestand(page: Page, produkt: number): Promise<number> {
  return (await (await page.request.get(`/api/products/${produkt}`)).json())
    .stock;
}

/** Aus dem gefüllten Warenkorb bestellen. Liefert die Bestellnummer von der Bestellseite. */
export async function bestellen(page: Page): Promise<number> {
  await page.goto("/warenkorb");
  // Nur beim ersten Mal gibt es noch keine gespeicherte Adresse.
  await expect(
    page.getByRole("heading", { name: "Lieferadresse" }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  if (await page.getByLabel("Name des Empfängers").isVisible()) {
    await adresseAusfuellen(page);
  }
  await page.getByRole("button", { name: "Jetzt bestellen" }).click();
  await expect(
    page.getByRole("heading", { name: /Bestellung #/ }),
  ).toBeVisible();
  return Number(page.url().split("/").pop());
}

export async function adminApi(admin: APIRequestContext): Promise<void> {
  const login = await admin.post("/api/auth/login", {
    data: { email: "admin@hyrox-shop.local", password: ADMIN_PASSWORT },
  });
  expect(
    login.status(),
    "Admin-Anmeldung: Ist ADMIN_PASSWORD richtig gesetzt?",
  ).toBe(200);
}
