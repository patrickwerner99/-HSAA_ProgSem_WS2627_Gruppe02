---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 3"
quelle: "Sprint 3, F1"
adr: "ADR-0014"
---

# Retoure anmelden und Stand verfolgen

## Grobe Anforderung (Vorgabe)

> F1: Kunden können Ware aus einer gelieferten Bestellung zurückschicken und sehen jederzeit den Stand der Retoure.

## UI/UX-Überlegung

* **Seiten:** Bestelldetails → „Artikel zurückschicken“; Navigation „Retouren“ (`/retouren`).
* Der Knopf erscheint nur bei Bestellungen mit Status „Geliefert“ und innerhalb von 30 Tagen.
* Pro Position wählt der Kunde die Menge (0 bis „noch zurückschickbar“) und gibt einen Grund an.
  Teilretouren sind möglich; wer schon 1 von 3 zurückgeschickt hat, kann noch 2 zurückschicken.
* Hinweis im Formular: Zurückgenommen wird nur **originalverschlossene** Ware; Geöffnetes nur bei Mängeln
  (Lebensmittel, Hygiene).
* Der Stand wird als Schrittanzeige gezeigt: **Angemeldet → Eingegangen → Erstattet** (oder „Abgelehnt“ mit Hinweis
  des Admins). Dazu der voraussichtliche Erstattungsbetrag.

## User Story

Als **Kunde** möchte ich einzelne Artikel aus einer gelieferten Bestellung zurückschicken und sehen, wie weit meine
Retoure ist, damit ich weiß, wann ich mein Geld bekomme.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** eine zugestellte Bestellung mit 3 Stück, **wenn** ich 2 davon mit Grund zurückschicke, **dann** ist die Retoure „Angemeldet“ und ich sehe den voraussichtlichen Betrag (`POST /api/returns` → 201).
* **Gegeben** ich habe 1 von 3 zurückgeschickt, **wenn** ich das Formular wieder öffne, **dann** kann ich noch höchstens 2 wählen.
* **Gegeben** eine angemeldete Retoure, **wenn** der Shop sie bearbeitet, **dann** sehe ich unter „Retouren“ und in der Bestellung den aktuellen Stand.
* **Gegeben** ich habe mit Rabattcode bestellt, **wenn** ich einen Teil zurückschicke, **dann** wird der Rabatt anteilig abgezogen (Prozent und fester Betrag).
* **Gegeben** eine Retoure wurde abgelehnt, **wenn** ich dieselbe Ware noch einmal anmelde, **dann** geht das.

### Fehlerfälle

* **Gegeben** 1 Stück gekauft, **wenn** ich das Formular mehrmals **gleichzeitig** abschicke, **dann** geht genau eine Retoure durch, alle anderen bekommen 409 (ADR-0014).
* **Gegeben** die Bestellung ist nicht zugestellt oder die Zustellung ist mehr als 30 Tage her, **wenn** ich etwas zurückschicken will, **dann** gibt es keinen Knopf, und die API antwortet 409.
* **Gegeben** ich will mehr zurückschicken als möglich, **wenn** ich absende, **dann** 409 „Von „…“ kannst du höchstens N Stück zurückschicken.“
* **Gegeben** der Grund fehlt oder keine Menge ist gewählt, **wenn** ich absende, **dann** 400 mit Meldung.
* **Gegeben** die Bestellung oder Retoure gehört jemand anderem, **wenn** ich sie aufrufe, **dann** 404.

## Tests

`ReturnApiTests` (Abschnitt „F1“), `ConcurrentReturnTests`, `e2e/tests/admin.spec.ts` (Retoure, gleichzeitige Retouren).
