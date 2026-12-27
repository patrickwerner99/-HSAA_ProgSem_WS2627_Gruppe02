import { defineConfig } from "@playwright/test";

/**
 * Browser-Tests (E2E): Sie klicken im laufenden Shop wie ein echter Nutzer. Vorher starten:
 *   docker compose up -d --build
 * Der Shop läuft auf http://localhost, sonst SHOP_URL setzen. Für die Admin-Tests ADMIN_PASSWORD setzen.
 */
export default defineConfig({
  testDir: "./tests",
  // Alle Tests benutzen denselben Shop, deshalb nacheinander.
  workers: 1,
  timeout: 30_000,
  reporter: "list",
  use: {
    baseURL: process.env["SHOP_URL"] ?? "http://localhost",
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    screenshot: "only-on-failure",
  },
});
