---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 3"
quelle: "Sprint 3, E2 und E3"
adr: "ADR-0009"
---

# Mehrere Adressen speichern, eine pro Bestellung wählen

## Grobe Anforderung (Vorgabe)

> E2: Kunden können mehrere Adressen speichern und pro Bestellung eine davon auswählen.
> E3: Eine Bestellung behält die Adresse und die Preise, mit denen sie aufgegeben wurde.

## UI/UX-Überlegung

* **Seiten:** „Mein Konto“ → Adressen; Warenkorb → Lieferadresse.
* Jede Adresse hat eine Bezeichnung („Zuhause“, „Arbeit“). Eine Adresse ist **Standard** und im Warenkorb vorausgewählt.
* Im Warenkorb: Liste der gespeicherten Adressen zum Anklicken, darunter „Andere Adresse eingeben“. Eine neue Adresse
  kann mit „In meinem Konto speichern“ gleich für später gemerkt werden.
* **Entscheidung (ADR-0009):** Die Bestellung bekommt eine **Kopie** der Adresse. Ändert oder löscht der Kunde die
  gespeicherte Adresse später, bleibt die Bestellung unverändert (E3). Die Preise werden schon seit Sprint 2 in die
  Bestellpositionen kopiert (B3); Rabatt und Sale-Preis ebenfalls (0023, 0024).
* Höchstens 10 Adressen pro Konto, damit die Auswahl übersichtlich bleibt.

## User Story

Als **Kunde** möchte ich mehrere Lieferadressen speichern und beim Bestellen eine auswählen, damit ich z. B. mal nach
Hause und mal ins Büro liefern lassen kann, ohne jedes Mal alles neu einzutippen.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** ich habe noch keine Adresse, **wenn** ich unter „Mein Konto“ eine ausfülle und „Adresse speichern“ klicke, **dann** erscheint sie in der Liste, ist Standard und nach dem Neuladen noch da.
* **Gegeben** ich habe zwei Adressen, **wenn** ich bei der zweiten „Als Standard“ klicke, **dann** ist nur noch sie Standard und im Warenkorb vorausgewählt.
* **Gegeben** ich lösche meine Standardadresse, **wenn** noch andere da sind, **dann** wird die älteste davon Standard.
* **Gegeben** ich habe mehrere Adressen, **wenn** ich im Warenkorb eine auswähle und bestelle, **dann** geht die Bestellung an diese (`POST /api/orders` mit `addressId`).
* **Gegeben** ich habe bestellt, **wenn** ich die Adresse später im Konto ändere oder lösche, **dann** zeigt die Bestellung weiter die alte Adresse und die alten Preise (E3).

### Fehlerfälle

* **Gegeben** das Adressformular ist unvollständig, **wenn** ich speichere, **dann** stehen die Meldungen an den Feldern und nichts wird gespeichert (400).
* **Gegeben** ich habe 10 Adressen, **wenn** ich eine elfte speichern will, **dann** bekomme ich 409.
* **Gegeben** eine Adresse gehört jemand anderem, **wenn** ich sie ändern oder löschen will, **dann** bekomme ich 404. **Wenn** ich damit bestellen will, **dann** 400 mit Feldfehler `addressId`.
* **Gegeben** ich speichere im Warenkorb eine neue Adresse und das Bestellen scheitert danach, **wenn** ich es noch einmal versuche, **dann** wird die Adresse nicht doppelt angelegt.

## Korrektur nach Review 3

Status stand auf „erfüllt“, obwohl „Adresse speichern“ im Browser die Seite neu lud. Ursache: Dem `<form>` fehlte
`[formGroup]`, deshalb schickte der Browser das Formular selbst ab. Behoben, und die Tests klicken jetzt auf den Knopf.

## Tests

`e2e/tests/kunde.spec.ts` (Adresse speichern, Bestellung behält ihre Adresse), `account-settings.spec.ts`, `cart.spec.ts`,
`AccountApiTests` (Abschnitt „E2“ und „E2 + E3“).
