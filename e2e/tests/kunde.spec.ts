import { expect, test } from "@playwright/test";
import {
  ADRESSE,
  PASSWORT,
  adresseAusfuellen,
  inDenWarenkorb,
  registrieren,
} from "./helfer";

// Wege eines Kunden, nur mit Klicks. Die ersten beiden Tests sind Regressionstests für die Fehler aus
// Review 3: Beide Formulare haben die Seite neu geladen, statt etwas zu speichern.

test("Adresse im Konto speichern: Klick auf „Adresse speichern“ (0022)", async ({
  page,
}) => {
  await registrieren(page);
  await page.goto("/konto");
  await page.getByRole("button", { name: "Neue Adresse" }).click();
  await page.getByLabel("Bezeichnung (optional)").fill("Zuhause");
  await adresseAusfuellen(page);
  await page.getByRole("button", { name: "Adresse speichern" }).click();

  const adresse = page.getByRole("listitem").filter({ hasText: "Zuhause" });
  await expect(adresse).toContainText(ADRESSE.street);
  // Nach dem Neuladen immer noch da, also wirklich in der Datenbank.
  await page.reload();
  await expect(adresse).toContainText("Standard");
});

test("Rabattcode im Warenkorb: Klick auf „Einlösen“, bestellen, nur einmal je Kunde (0024)", async ({
  page,
}) => {
  await registrieren(page);
  await inDenWarenkorb(page, "Kreatin Neutral", 2);
  await page.goto("/warenkorb");
  await page.getByLabel("Rabattcode").fill("hyrox10");
  await page.getByRole("button", { name: "Einlösen" }).click();
  await expect(page.getByText("−10 %")).toBeVisible();

  await adresseAusfuellen(page);
  await page.getByRole("button", { name: "Jetzt bestellen" }).click();
  await expect(
    page.getByRole("heading", { name: /Bestellung #/ }),
  ).toBeVisible();
  await expect(page.getByText("Rabattcode HYROX10")).toBeVisible();

  // Zweites Mal: derselbe Kunde bekommt den Rabatt nicht noch einmal.
  await inDenWarenkorb(page, "Kreatin Neutral");
  await page.goto("/warenkorb");
  await page.getByLabel("Rabattcode").fill("HYROX10");
  await page.getByLabel("Rabattcode").press("Enter");
  await expect(
    page.getByText("Du hast diesen Rabattcode schon eingelöst."),
  ).toBeVisible();
});

test("Rabattcode mit festem Betrag wird abgezogen (0024)", async ({ page }) => {
  await registrieren(page);
  await inDenWarenkorb(page, "EAA Mango");
  await page.goto("/warenkorb");
  await page.getByLabel("Rabattcode").fill("FUENFEURO");
  await page.getByRole("button", { name: "Einlösen" }).click();
  await expect(page.getByText(/−5,00\s€/).first()).toBeVisible();
});

test("Eingetippter, aber nicht eingelöster Code geht nicht still verloren (0024)", async ({
  page,
}) => {
  await registrieren(page);
  await inDenWarenkorb(page, "EAA Mango");
  await page.goto("/warenkorb");
  await adresseAusfuellen(page);
  await page.getByLabel("Rabattcode").fill("HYROX10");
  await page.getByRole("button", { name: "Jetzt bestellen" }).click();
  await expect(
    page.getByText("Bitte löse den Rabattcode zuerst ein"),
  ).toBeVisible();
  await expect(page).toHaveURL(/warenkorb/);
});

test("Bestellung behält ihre Adresse, auch wenn sie im Konto gelöscht wird (0022, E3)", async ({
  page,
}) => {
  await registrieren(page);
  await inDenWarenkorb(page, "EAA Mango");
  await page.goto("/warenkorb");
  await adresseAusfuellen(page); // „In meinem Konto speichern“ ist angehakt
  await page.getByRole("button", { name: "Jetzt bestellen" }).click();
  await expect(
    page.getByRole("heading", { name: /Bestellung #/ }),
  ).toBeVisible();
  const bestellung = page.url();

  await page.goto("/konto");
  await page.getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(
    page.getByText("Du hast noch keine Adresse gespeichert."),
  ).toBeVisible();
  await page.goto(bestellung);
  await expect(page.getByText(ADRESSE.street)).toBeVisible();
});

test("Konto löschen: erst wenn nichts mehr offen ist, danach keine Anmeldung mehr (0028)", async ({
  page,
}) => {
  const email = await registrieren(page);
  await inDenWarenkorb(page, "EAA Mango");
  await page.goto("/warenkorb");
  await adresseAusfuellen(page);
  await page.getByRole("button", { name: "Jetzt bestellen" }).click();
  await expect(
    page.getByRole("heading", { name: /Bestellung #/ }),
  ).toBeVisible();
  const bestellung = page.url();

  const loeschen = async () => {
    await page.goto("/konto");
    await page.getByLabel("Passwort zur Bestätigung").fill(PASSWORT);
    await page.getByRole("button", { name: "Konto löschen" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Konto löschen" })
      .click();
  };
  await loeschen();
  await expect(
    page.getByText("Du hast noch offene Bestellungen."),
  ).toBeVisible();

  await page.goto(bestellung);
  await page.getByRole("button", { name: "Bestellung stornieren" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Stornieren" })
    .click();
  await expect(page.getByText("Storniert").first()).toBeVisible();

  await loeschen();
  await expect(page.getByText("Dein Konto ist gelöscht.")).toBeVisible();
  await page.goto("/anmelden");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORT);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(
    page.getByText("E-Mail oder Passwort ist falsch."),
  ).toBeVisible();
});

test("Produktseite zeigt Nährwerte oder einen Hinweis, kaufen geht immer (0027)", async ({
  page,
}) => {
  await inDenWarenkorb(page, "Whey Protein Schoko");
  await expect(
    page.getByText(/Nährwerte pro 100 g|Nährwerte sind gerade nicht verfügbar/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Warenkorb/ }).first(),
  ).toContainText("1");
});
