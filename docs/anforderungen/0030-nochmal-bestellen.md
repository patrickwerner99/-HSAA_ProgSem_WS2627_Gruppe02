---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, I2"
adr: "ADR-0005"
---

# Frühere Bestellung nochmal bestellen

## Grobe Anforderung (Vorgabe)

> I2: Kunden legen die Artikel einer früheren Bestellung mit einem Klick wieder in den Warenkorb.

## UI/UX-Überlegung

* **Seite:** `/bestellungen/{id}`, Knopf „Nochmal bestellen“, bei jedem Status.
* Danach steht direkt darunter, wie viele Artikel im Warenkorb liegen und was nicht ging, mit Link zum Warenkorb.
* **Entscheidung:** kein neuer Endpunkt. Der Warenkorb liegt im Browser (ADR-0005), das Frontend lädt nur die Produkte neu.
* **Entscheidung:** Es gelten die heutigen Preise. Alte Preise gibt es nicht zurück, auch keinen alten Rabatt.
* **Entscheidung:** Was schon im Warenkorb liegt, bleibt. Die Artikel kommen dazu.

## User Story

Als **Kunde** möchte ich eine frühere Bestellung mit einem Klick wieder in den Warenkorb legen, damit ich meine üblichen Supplements nicht jedes Mal neu suchen muss.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** eine Bestellung mit 2 × EAA Mango, **wenn** ich „Nochmal bestellen“ klicke, **dann** liegen 2 × EAA Mango im Warenkorb, und ich sehe „2 Artikel in den Warenkorb gelegt“.
* **Gegeben** das Produkt ist heute im Sale, **wenn** ich nochmal bestelle, **dann** steht im Warenkorb der heutige Preis.

### Fehlerfälle

* **Gegeben** es sind nur noch 2 von 3 Stück da, **wenn** ich klicke, **dann** kommen 2 in den Warenkorb, und ich sehe, dass mehr nicht verfügbar ist.
* **Gegeben** ein Produkt ist ausverkauft oder gelöscht, **wenn** ich klicke, **dann** kommt der Rest in den Warenkorb, und das fehlende Produkt wird genannt.
* **Gegeben** der Shop ist nicht erreichbar, **wenn** ich klicke, **dann** sehe ich eine Fehlermeldung, und der Warenkorb bleibt, wie er war.

## Nicht umgesetzt, bewusst

* **Ersatzprodukte vorschlagen** und **Abo / automatische Nachbestellung:** wären eigene Features.

## Tests

`reorder.service.spec.ts`, `order-detail.spec.ts`, `e2e/tests/sprint4.spec.ts` (Nochmal bestellen).
