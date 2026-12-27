---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 3"
quelle: "Sprint 3, H1 und H2"
adr: "ADR-0011, ADR-0012, ADR-0015"
---

# Nährwerte aus Open Food Facts (externe API)

## Grobe Anforderung (Vorgabe)

> H1: Der Shop zeigt Inhalte aus mindestens einer externen API, die zum Shop passen.
> H2: Der Shop bleibt nutzbar, wenn die API langsam oder nicht erreichbar ist.

## UI/UX-Überlegung

* **Seite:** Produktdetails, Abschnitt „Nährwerte pro 100 g“ unter der Beschreibung; Pflegeseite: Feld „Barcode / EAN“.
* Für Sportnahrung sind Eiweiß, Kalorien und Zucker die wichtigsten Kaufkriterien. Open Food Facts ist eine offene
  Lebensmitteldatenbank mit genau diesen Werten (ADR-0011).
* Ehrlich zur Herkunft: Unter der Tabelle steht „Quelle: Open Food Facts (Vergleichsprodukt „…“ von …)“, mit Link.
  Unser Shop ist ausgedacht; in den Beispieldaten hängt am „Whey Protein Schoko“ der Barcode eines echten,
  vergleichbaren Produkts.
* Die Produktseite wartet **nicht** auf die Nährwerte: Erst kommt das Produkt, dann lädt der Abschnitt nach
  („Nährwerte werden geladen …“).
* Ist Open Food Facts weg: Waren die Werte schon einmal geladen, zeigen wir die gespeicherten mit „Stand …, gerade nicht
  aktualisierbar“. Sonst steht dort „Nährwerte sind gerade nicht verfügbar“. Kaufen geht in jedem Fall.
* Produkte ohne Barcode zeigen keinen Nährwert-Abschnitt.

## User Story

Als **Kunde** möchte ich die Nährwerte eines Produkts sehen, damit ich vergleichen kann, wie viel Eiweiß und Zucker drin
ist, bevor ich kaufe.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** ein Produkt mit Barcode, **wenn** ich seine Seite öffne, **dann** sehe ich zuerst das Produkt und kurz danach „Nährwerte pro 100 g“ mit Quelle und Link.
* **Gegeben** die Nährwerte wurden in den letzten 24 Stunden schon geholt, **wenn** jemand die Seite öffnet, **dann** kommen sie aus dem Zwischenspeicher, ohne Open Food Facts zu fragen.
* **Gegeben** ein Produkt ohne Barcode, **wenn** ich es öffne, **dann** gibt es keinen Nährwert-Abschnitt.

### Fehlerfälle

* **Gegeben** Open Food Facts antwortet nicht innerhalb von 2,5 s oder mit einem Fehler, **wenn** ich ein Produkt öffne, **dann** steht dort „Nährwerte sind gerade nicht verfügbar“ und ich kann trotzdem kaufen (API: 503).
* **Gegeben** Open Food Facts ist weg und es gibt ältere Werte, **wenn** ich das Produkt öffne, **dann** sehe ich diese mit „Stand …, gerade nicht aktualisierbar“ (200, `stale: true`).
* **Gegeben** gerade ist eine Abfrage gescheitert, **wenn** in den nächsten 30 Sekunden jemand ein Produkt öffnet, **dann** wartet er nicht wieder auf den Timeout (ADR-0015).
* **Gegeben** Open Food Facts kennt den Barcode nicht oder es gibt keinen, **wenn** ich `GET /api/products/{id}/nutrition` aufrufe, **dann** 404.
* **Gegeben** der Admin gibt einen ungültigen Barcode ein, **wenn** er speichert, **dann** 400 mit Feldfehler `ean`.

## Tests

`NutritionApiTests` (ein kleiner Test-Server ersetzt Open Food Facts), `product-detail.spec.ts`, `e2e/tests/kunde.spec.ts` (Nährwerte).
