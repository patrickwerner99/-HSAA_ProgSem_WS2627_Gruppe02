---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, M1 (eigenes Feature)"
adr: "ADR-0017"
---

# Merkliste mit Preisvergleich

## Grobe Anforderung (Vorgabe)

> M1: Ein eigenes Feature aus Sicht der Kunden, das der Shop noch nicht hat.

## UI/UX-Überlegung

* **Problem:** Der Shop hat Sales mit festem Zeitraum (0023). Wer ein Produkt erst im Sale kaufen will, muss es bisher jeden Tag selbst suchen. In den Warenkorb legen hilft nicht: Dort steht der alte Preis nicht, und der Warenkorb liegt nur in einem Browser.
* **Seiten:** Knopf „♡ Merken“ beim Produkt, Seite `/merkliste` mit heutigem Preis, Bestand, „In den Warenkorb“ und „Entfernen“.
* **Das Besondere:** Der Shop merkt sich den Preis beim Merken und zeigt „5,00 € günstiger als beim Merken“.
* **Entscheidung:** nur mit Konto, gespeichert in der Datenbank, damit die Liste auf Handy und Laptop gleich ist.
* **Entscheidung:** Wird ein Produkt teurer, sagen wir das nicht extra, der heutige Preis steht ja da.
* **Entscheidung:** Noch einmal merken ändert nichts, auch nicht den gemerkten Preis. Höchstens 50 Produkte.

## User Story

Als **Hyrox-Sportler mit knappem Budget** möchte ich mir Produkte merken und sehen, ob sie seitdem günstiger geworden sind, damit ich im richtigen Moment kaufe.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** ich bin angemeldet, **wenn** ich bei einem Produkt „Merken“ klicke, **dann** steht dort „Gemerkt“, auch nach dem Neuladen und auf anderen Geräten.
* **Gegeben** ich habe es bei 27,90 € gemerkt, und jetzt kostet es 22,90 €, **wenn** ich die Merkliste öffne, **dann** sehe ich „5,00 € günstiger als beim Merken“.
* **Gegeben** ein gemerktes Produkt ist auf Lager, **wenn** ich „In den Warenkorb“ klicke, **dann** liegt 1 Stück im Warenkorb, und es bleibt gemerkt.
* **Gegeben** ich brauche es nicht mehr, **wenn** ich „Entfernen“ klicke, **dann** ist es weg.

### Fehlerfälle

* **Gegeben** ich bin nicht angemeldet, **wenn** ich „Merken“ klicke, **dann** komme ich zur Anmeldung und danach zurück zum Produkt.
* **Gegeben** ein gemerktes Produkt ist ausverkauft, **wenn** ich die Merkliste öffne, **dann** steht das dort, und „In den Warenkorb“ ist gesperrt.
* **Gegeben** der Admin löscht ein gemerktes Produkt, **wenn** ich die Merkliste öffne, **dann** fehlt es dort, ohne Fehler.
* **Gegeben** ich lösche mein Konto, **wenn** es weg ist, **dann** ist auch die Merkliste gelöscht (0028).
* **Gegeben** ich rufe die API als anderer Kunde auf, **wenn** ich die Merkliste lese oder ändere, **dann** ist es immer nur meine eigene.

## Nicht umgesetzt, bewusst

* **E-Mail, wenn der Preis sinkt:** bräuchte einen Mail-Dienst, also einen neuen externen Dienst.
* **Mehrere Listen, Teilen, Notizen:** macht das Feature größer, löst aber das Problem nicht besser.
* **Merken direkt in der Produktliste:** Dort ist die ganze Karte ein Link. Ein Knopf im Link wäre für Tastatur und Screenreader kaputt.

## Tests

`WishlistApiTests`, `CustomerDataTests` (Merkliste), `wishlist.spec.ts`, `e2e/tests/sprint4.spec.ts` (Merkliste).
