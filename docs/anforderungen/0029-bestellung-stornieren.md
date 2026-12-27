---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, I1"
adr: "ADR-0006, ADR-0014"
---

# Bestellung stornieren, bis sie versendet ist

## Grobe Anforderung (Vorgabe)

> I1: Kunden stornieren eine Bestellung, solange sie noch nicht versandt ist. Der Shop macht dabei alles rückgängig, was die
> Bestellung ausgelöst hat.

## UI/UX-Überlegung

* **Seite:** `/bestellungen/{id}`, Knopf „Bestellung stornieren“ mit Sicherheitsabfrage.
* **Änderung zu 0010:** Bisher ging das nur bei „Eingegangen“. Jetzt auch bei „In Bearbeitung“, also bis zum Versand.
* **Was macht eine Bestellung alles, und wie wird es rückgängig?**

| Ausgelöst beim Bestellen | Beim Stornieren |
| --- | --- |
| Bestand sinkt | Bestand kommt zurück |
| Rabattcode gilt als eingelöst (Zähler und „einmal je Kunde“) | Zähler −1, der Kunde kann den Code wieder benutzen |
| zählt im Umsatz (0034) | zählt nicht mehr |
| Versandkosten berechnet (0031) | fallen mit der ganzen Bestellung weg |
| Konto lässt sich nicht löschen (0028) | die Bestellung blockiert nicht mehr |

* Eine Zahlung gibt es im Shop nicht, deshalb gibt es auch keine Rückzahlung.

## User Story

Als **Kunde** möchte ich eine Bestellung stornieren, solange sie noch nicht unterwegs ist, damit ich nichts bekomme, was ich nicht mehr will.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** meine Bestellung ist „Eingegangen“ oder „In Bearbeitung“, **wenn** ich „Bestellung stornieren“ klicke und bestätige, **dann** ist sie „Storniert“ (`PATCH /api/orders/{id}` → 200).
* **Gegeben** ich habe 2 Stück bestellt, **wenn** ich storniere, **dann** ist der Bestand wieder um 2 höher.
* **Gegeben** ich habe einen Rabattcode eingelöst, **wenn** ich storniere, **dann** kann ich denselben Code noch einmal einlösen.
* **Gegeben** eine Bestellung von heute, **wenn** ich sie storniere, **dann** zählt sie in der Übersicht des Betreibers nicht mehr.

### Fehlerfälle

* **Gegeben** die Bestellung ist „Versendet“ oder „Zugestellt“, **wenn** ich sie öffne, **dann** gibt es keinen Storno-Knopf; über die API kommt 409 mit dem Grund.
* **Gegeben** ich habe die Seite offen, und der Shop verschickt inzwischen, **wenn** ich stornieren will, **dann** sehe ich „Diese Bestellung kann nicht mehr storniert werden“ und den neuen Status.
* **Gegeben** zwei Storno-Anfragen gleichzeitig, **wenn** beide ankommen, **dann** klappt genau eine, der Bestand kommt nur einmal zurück (Sperre, ADR-0014).
* **Gegeben** die Bestellung gehört jemand anderem, **wenn** ich sie über die API stornieren will, **dann** 404, und sie bleibt unverändert.
* **Gegeben** ein Produkt der Bestellung wurde inzwischen gelöscht, **wenn** ich storniere, **dann** klappt es trotzdem, nur für dieses Produkt gibt es keinen Bestand mehr.

## Nicht umgesetzt, bewusst

* **Einzelne Positionen stornieren:** Dann müssten Rabatt und Versandkosten neu berechnet werden. Wer etwas anderes will, storniert und bestellt neu (0030).
* **Nach dem Versand stornieren:** Dafür gibt es die Retoure (0025).

## Tests

`OrderApiTests` (`customerCanCancelUntilTheOrderIsShipped`, `cancellingTwiceReturnsTheStockOnlyOnce`), `DiscountApiTests`,
`ReportApiTests.cancelledOrdersDoNotCount`, `order-detail.spec.ts`, `e2e/tests/sprint4.spec.ts` (Stornieren mit Fehlerfall).
