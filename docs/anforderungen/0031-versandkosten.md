---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, J1"
adr: "keine"
---

# Versandkosten, ab einem Bestellwert kostenlos

## Grobe Anforderung (Vorgabe)

> J1: Der Shop berechnet Versandkosten. Ab einem Bestellwert ist der Versand kostenlos. Beides legen Admins selbst fest.
> Kunden sehen die Versandkosten, bevor sie bestellen.

## UI/UX-Überlegung

* **Seiten:** Warenkorb und Bestellung zeigen Zwischensumme, Rabatt, Versand und Summe. Pflegeseite → Reiter „Versand“.
* Im Warenkorb steht auch „Noch 5,00 €, dann ist der Versand kostenlos“. Man sieht das ohne Anmeldung.
* Startwerte: 4,90 €, kostenlos ab 50 €.
* **Entscheidung:** Für die Grenze zählt der Warenwert **nach** Rabatt, also was der Kunde wirklich für Ware bezahlt.
* **Entscheidung:** Der Rabattcode gilt nur für die Ware, nicht für den Versand.
* **Entscheidung:** Die Versandkosten werden in die Bestellung kopiert, wie Preise (E3). Ändert der Admin sie, bleiben alte Bestellungen gleich.
* **Entscheidung:** Bei einer Retoure gibt es die Ware zurück, nicht den Versand. Beim Stornieren fällt alles weg.
* **Entscheidung:** Der Browser schickt die angezeigte Summe mit (`expectedTotal`). Das Backend rechnet immer selbst und vergleicht nur. Stimmt sie nicht, wird nichts bestellt.

## User Story

Als **Kunde** möchte ich vor dem Bestellen sehen, was der Versand kostet und ab wann er kostenlos ist, damit es keine Überraschung gibt. Als **Admin** möchte ich beides selbst festlegen, damit ich dafür keinen Entwickler brauche.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** 1 × EAA Mango für 27,90 € im Warenkorb, **wenn** ich den Warenkorb öffne, **dann** sehe ich Versand 4,90 € und Summe 32,80 €, bevor ich bestelle.
* **Gegeben** die Grenze ist 50 €, **wenn** mein Warenwert genau 50,00 € ist, **dann** ist der Versand kostenlos.
* **Gegeben** 49,80 € Ware, Grenze 49,80 €, dazu 10 % Rabatt, **wenn** ich bestelle, **dann** zahle ich Versand, weil nach Rabatt nur 44,82 € übrig sind.
* **Gegeben** der Admin speichert 6,50 € und 100 €, **wenn** ein Kunde den Warenkorb öffnet, **dann** gelten sofort die neuen Werte (`PUT /api/shipping` → 200).
* **Gegeben** eine alte Bestellung, **wenn** der Admin die Versandkosten ändert, **dann** steht in der alten Bestellung weiter der alte Betrag.
* **Gegeben** ich schicke Ware für 24,90 € zurück, **wenn** der Shop erstattet, **dann** bekomme ich 24,90 €, ohne Versandkosten.

### Fehlerfälle

* **Gegeben** ein Preis oder der Versand ändert sich, während mein Warenkorb offen ist, **wenn** ich „Jetzt bestellen“ klicke, **dann** wird nichts bestellt (409), und ich sehe die neue Summe.
* **Gegeben** der Admin gibt „abc“ oder −1 ein, **wenn** er speichert, **dann** sieht er den Fehler am Feld (400), und nichts ändert sich.
* **Gegeben** ich bin kein Admin, **wenn** ich `PUT /api/shipping` aufrufe, **dann** 401 oder 403.
* **Gegeben** die Versandkosten lassen sich nicht laden, **wenn** ich den Warenkorb öffne, **dann** sehe ich einen Fehler statt einer falschen Summe.

## Nicht umgesetzt, bewusst

* **Verschiedene Versandarten, Gewicht, Ausland:** Wir liefern nur in Deutschland (0017), ein Preis reicht.

## Tests

`ShippingApiTests`, `OrderApiTests.orderIsRejectedWhenTheTotalHasChanged`, `cart.spec.ts`, `e2e/tests/sprint4.spec.ts` (Bestellen, Admin legt Versandkosten fest).
