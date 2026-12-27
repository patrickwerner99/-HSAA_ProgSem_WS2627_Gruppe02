---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, L1"
adr: "keine"
---

# Umsatz und Bestellungen für einen Zeitraum

## Grobe Anforderung (Vorgabe)

> L1: Admins sehen Umsatz und Anzahl der Bestellungen für einen frei wählbaren Zeitraum.

## UI/UX-Überlegung

* **Seite:** Pflegeseite → Reiter „Übersicht“, Felder „Von“ und „Bis“. Standard: vom Monatsersten bis heute. Der Zeitraum steht in der URL.
* Vier Zahlen: Bestellungen, Umsatz, davon erstattet, was bleibt.
* **Entscheidung:** Umsatz = was Kunden bezahlt haben, also nach Rabatt und mit Versand.
* **Entscheidung:** Stornierte Bestellungen zählen nicht, weder beim Umsatz noch bei der Anzahl.
* **Entscheidung:** Erstattungen stehen extra. Sie gehören zum Tag der **Bestellung**, damit Umsatz und Erstattung zusammenpassen.
* **Entscheidung:** Beide Tage zählen ganz mit, nach deutscher Zeit.
* Die Summe rechnet die Datenbank (`sum`, `count`), nicht Java. Sonst müssten alle Bestellungen geladen werden.

## User Story

Als **Admin** möchte ich Umsatz und Anzahl der Bestellungen für einen Zeitraum sehen, damit ich weiß, wie der Shop läuft.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** heute wurden für 32,80 € und 55,80 € bestellt, **wenn** ich den Zeitraum heute bis heute wähle, **dann** sehe ich 2 Bestellungen und 88,60 € Umsatz.
* **Gegeben** eine der Bestellungen wird storniert, **wenn** ich neu lade, **dann** zählt sie nicht mehr.
* **Gegeben** Ware für 27,90 € wurde erstattet, **wenn** ich den Zeitraum der Bestellung öffne, **dann** steht dort „Davon erstattet 27,90 €“.
* **Gegeben** ich habe einen Zeitraum gewählt, **wenn** ich den Link speichere und später öffne, **dann** sehe ich denselben Zeitraum.

### Fehlerfälle

* **Gegeben** „Bis“ liegt vor „Von“, **wenn** ich das wähle, **dann** steht dort „Das Ende darf nicht vor dem Beginn liegen.“ (400).
* **Gegeben** in dem Zeitraum gab es nichts, **wenn** ich ihn öffne, **dann** sehe ich 0 und 0,00 €, keinen Fehler.
* **Gegeben** ich bin kein Admin, **wenn** ich `/api/reports/sales` aufrufe, **dann** 401 oder 403.

## Nicht umgesetzt, bewusst

* **Diagramme, Umsatz je Produkt, Export:** nicht gefordert, zwei Zahlen und ein Zeitraum reichen.

## Tests

`ReportApiTests`, `e2e/tests/sprint4.spec.ts` (Übersicht).
