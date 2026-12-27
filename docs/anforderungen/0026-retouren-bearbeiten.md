---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 3"
quelle: "Sprint 3, F2"
adr: "ADR-0010, ADR-0014"
---

# Retouren bearbeiten, originalverschlossene Ware reduziert verkaufen

## Grobe Anforderung (Vorgabe)

> F2: Der Admin bearbeitet Retouren. Unbenutzte zurückgeschickte Ware kommt als reduzierte Ware wieder in den Verkauf.

## UI/UX-Überlegung

* **Seite:** Pflegeseite → Reiter „Retouren“, Filter nach Status, neueste zuerst.
* Ablauf: **Angemeldet → Eingegangen → Erstattet**; „Abgelehnt“ geht aus „Angemeldet“ und „Eingegangen“.
* Bei „Eingegangen“ wählt der Admin pro Position **Originalverschlossen** (Siegel intakt) oder **Geöffnet / beschädigt**.
  Wieder verkauft wird die Ware erst mit der Erstattung, denn bis dahin kann der Admin noch ablehnen. In der API heißen die Werte `UNUSED` und `USED`.
* **Entscheidung – Lebensmittel:** „Unbenutzt“ allein reicht bei Lebensmitteln nicht. Wieder verkauft wird nur, was
  **originalverschlossen** ist, denn nur dann ist sicher, dass niemand an den Inhalt gekommen ist.
* **Entscheidung (ADR-0010):** Originalverschlossene Ware wird nicht zum normalen Bestand gezählt, sondern als eigenes Produkt
  „Retourenware“ geführt, 30 % reduziert (Sale ohne Enddatum). So sieht der Kunde, dass es Rückläufer sind, und der
  normale Preis bleibt unangetastet. Gibt es das Retourenprodukt schon, wird nur der Bestand erhöht.
* Geöffnete Ware (z. B. angebrochenes Pulver) wird aus Hygienegründen nicht wieder verkauft.

## User Story

Als **Admin** möchte ich eingegangene Retouren prüfen und abschließen, damit Kunden ihr Geld bekommen und originalverschlossene
Ware nicht verloren geht.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** eine angemeldete Retoure, **wenn** der Admin pro Position den Zustand wählt und „Eingegangen und geprüft“ klickt, **dann** sieht der Kunde diesen Stand. Die Ware ist noch nicht im Verkauf.
* **Gegeben** eine geprüfte Retoure mit originalverschlossener Ware, **wenn** der Admin „Erstattung abschließen“ klickt, **dann** ist der Betrag gesetzt und die Ware steht als „Retourenware“ mit −30 % im Sale.
* **Gegeben** es gibt schon Retourenware von diesem Produkt in dieser Größe, **wenn** wieder etwas zurückkommt, **dann** steigt nur deren Bestand.
* **Gegeben** die Ware war geöffnet, **wenn** erstattet wird, **dann** kommt sie nicht in den Verkauf.
* **Gegeben** eine geprüfte Retoure, **wenn** der Admin sie ablehnt, **dann** kommt nichts in den Verkauf und der Kunde sieht die Notiz.

### Fehlerfälle

* **Gegeben** ich bin Kunde, **wenn** ich den Status ändern will, **dann** 403.
* **Gegeben** der Zustand fehlt bei einer Position, **wenn** der Admin „Eingegangen“ setzt, **dann** 400 mit Feldfehler `conditions`.
* **Gegeben** ein unerlaubter Übergang (z. B. `REQUESTED → REFUNDED`, alles nach `REFUNDED`), **wenn** er gesetzt wird, **dann** 409.
* **Gegeben** zwei Admins schließen dieselbe Erstattung gleichzeitig ab, **wenn** beide klicken, **dann** zählt nur einer, der andere bekommt 409 (ADR-0014).

## Tests

`ReturnApiTests` (Abschnitt „F2“), `e2e/tests/admin.spec.ts` (Retoure).
