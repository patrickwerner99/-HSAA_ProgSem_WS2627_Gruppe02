---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, K1"
adr: "ADR-0016"
---

# Gekaufte Produkte bewerten

## Grobe Anforderung (Vorgabe)

> K1: Kunden bewerten Produkte, die sie gekauft haben. Alle sehen Bewertungen und Durchschnitt eines Produkts.

## UI/UX-Überlegung

* **Seite:** unter dem Produkt. Oben der Durchschnitt, dann das Formular (1 bis 5 Sterne, Text optional), dann die Bewertungen, neueste zuerst.
* In einer zugestellten Bestellung steht bei jedem Produkt ein Link „Bewerten“.
* **Entscheidung:** „Gekauft“ heißt: in einer **zugestellten** Bestellung. Vorher kennt man die Ware nicht, und sonst könnte man bestellen, bewerten und stornieren.
* **Entscheidung:** eine Bewertung je Kunde und Produkt. Noch einmal bewerten ändert die alte. Die Datenbank sichert das ab (Unique).
* **Entscheidung:** Andere sehen „Lena M.“, nie den vollen Namen oder die E-Mail (R1). Das Kürzen macht das Backend.
* Wer die Ware zurückgeschickt hat, darf trotzdem bewerten. Gerade diese Meinung hilft anderen.

## User Story

Als **Kunde** möchte ich ein Produkt bewerten, das ich bekommen habe, und die Meinung anderer Käufer lesen, damit ich weiß, was sich lohnt.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** das Produkt wurde mir zugestellt, **wenn** ich 4 Sterne wähle und speichere, **dann** steht meine Bewertung beim Produkt (`PUT /api/products/{id}/reviews/mine` → 200).
* **Gegeben** Bewertungen mit 5 und 4 Sternen, **wenn** jemand das Produkt öffnet, auch ohne Anmeldung, **dann** sieht er „4,5 von 5 (2 Bewertungen)“ und beide Texte.
* **Gegeben** ich habe schon bewertet, **wenn** ich noch einmal speichere, **dann** ist die alte Bewertung geändert, es sind nicht zwei.
* **Gegeben** ich lösche mein Konto, **wenn** jemand meine Bewertung liest, **dann** steht dort „Ehemaliger Kunde“.

### Fehlerfälle

* **Gegeben** ich habe das Produkt nicht gekauft, oder es ist noch unterwegs, **wenn** ich das Produkt öffne, **dann** sehe ich statt des Formulars, warum ich nicht bewerten kann; über die API 403.
* **Gegeben** ich habe keine Sterne gewählt, **wenn** ich speichere, **dann** steht dort „Bitte wähle 1 bis 5 Sterne.“, nichts wird gesendet.
* **Gegeben** 0 oder 6 Sterne oder mehr als 1.000 Zeichen über die API, **wenn** ich speichere, **dann** 400 mit Feldfehler.
* **Gegeben** meine Bewertung wurde ausgeblendet, **wenn** ich sie ändern will, **dann** geht das nicht (409), sonst könnte ich sie so wieder sichtbar machen.

## Nicht umgesetzt, bewusst

* **Eigene Bewertung löschen:** Ändern reicht uns. Beim Löschen des Kontos verschwindet der Name.
* **Bilder, „hilfreich“-Klicks, Antworten des Shops:** nicht gefordert.
* **Durchschnitt auf den Karten der Produktliste:** Gefordert ist er beim Produkt.

## Tests

`ReviewApiTests`, `product-reviews.spec.ts`, `e2e/tests/sprint4.spec.ts` (Bewerten mit Fehlerfall).
