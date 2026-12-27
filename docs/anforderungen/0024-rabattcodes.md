---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 3"
quelle: "Sprint 3, G2"
adr: "ADR-0006"
---

# Rabattcodes

## Grobe Anforderung (Vorgabe)

> G2: Der Admin legt Rabattcodes an; Kunden lösen sie beim Bestellen ein.

## UI/UX-Überlegung

* **Seiten:** Pflegeseite → Reiter „Rabattcodes“; Warenkorb → Feld „Rabattcode“.
* Ein Code hat Prozent (1–50) **oder** einen festen Betrag (0,01–100 €), Gültig von/bis, optional eine Höchstzahl an Einlösungen und kann abgeschaltet werden.
* Im Warenkorb prüft „Einlösen“ den Code sofort und zeigt Zwischensumme, Rabatt und Gesamtsumme. Ob er gilt, entscheidet
  trotzdem erst das Backend beim Bestellen (ADR-0005).
* **Entscheidung:** Ein schon benutzter Code kann nicht gelöscht, nur abgeschaltet werden, damit alte Bestellungen
  nachvollziehbar bleiben. Code, Prozent und Betrag werden in die Bestellung kopiert (E3).
* **Entscheidung:** Jeder Kunde kann jeden Code **einmal** einlösen, sonst würde ein Kunde mit „HYROX10“ dauerhaft 10 % sparen.
  Stornierte Bestellungen zählen nicht.
* Groß-/Kleinschreibung egal: `hyrox10` = `HYROX10`.
* Der Zähler wird beim Bestellen unter Sperre erhöht (wie der Bestand, ADR-0006), damit ein Code mit Limit 1 nicht
  zweimal gleichzeitig eingelöst wird.

## User Story

Als **Admin** möchte ich Rabattcodes für Aktionen anlegen. Als **Kunde** möchte ich einen Code beim Bestellen
eingeben und sehen, wie viel ich spare.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** der Admin gibt Code, Zeitraum und 10 % **oder** 5,00 € ein, **wenn** er „Code anlegen“ klickt, **dann** steht der Code in der Liste (`POST /api/discount-codes` → 201).
* **Gegeben** 49,80 € im Warenkorb, **wenn** ich `hyrox10` eintippe und „Einlösen“ klicke, **dann** sehe ich Zwischensumme 49,80 €, Rabatt −4,98 € und (seit 0031 mit 4,90 € Versand) Summe 49,72 €.
* **Gegeben** 49,80 € im Warenkorb, **wenn** ich `FUENFEURO` einlöse, **dann** zahle ich 44,80 € für die Ware. Ist der Betrag größer als der Warenwert, kostet die Ware 0 €, nie weniger. Der Versand (0031) kommt dazu.
* **Gegeben** ein eingelöster Code, **wenn** ich bestelle, **dann** stehen Code und Rabatt in der Bestellung, auch wenn der Admin den Code später ändert.
* **Gegeben** ich habe mit einem Code bestellt, **wenn** ich die Bestellung storniere, **dann** kann ich den Code wieder benutzen.

### Fehlerfälle

* **Gegeben** ich habe den Code schon einmal benutzt, **wenn** ich ihn wieder einlöse, **dann** steht dort „Du hast diesen Rabattcode schon eingelöst.“ (beim Prüfen 409, beim Bestellen 400).
* **Gegeben** ein Code mit höchstens 1 Einlösung, **wenn** zwei Kunden gleichzeitig damit bestellen, **dann** bekommt nur einer den Rabatt, der andere 400.
* **Gegeben** ein Code ist unbekannt / abgelaufen / abgeschaltet / aufgebraucht, **wenn** ich ihn einlöse, **dann** steht der Grund unter dem Feld (404 bzw. 409).
* **Gegeben** ein Code wird zwischen Einlösen und Bestellen ungültig, **wenn** ich bestelle, **dann** wird nichts bestellt und kein Bestand abgezogen (400, `discountCode`).
* **Gegeben** ich habe einen Code eingetippt, aber nicht eingelöst, **wenn** ich „Jetzt bestellen“ klicke, **dann** weist mich der Shop darauf hin, statt ohne Rabatt zu bestellen.
* **Gegeben** jemand schickt im Request einen eigenen Rabattbetrag mit, **wenn** er bestellt, **dann** wird der Wert ignoriert.
* **Gegeben** der Admin gibt Prozent **und** Betrag an oder keins von beiden, **wenn** er speichert, **dann** 400 mit Feldfehler.
* **Gegeben** ein Code wurde schon benutzt, **wenn** der Admin ihn löschen will, **dann** 409, abschalten geht.

## Nicht umgesetzt, bewusst

* **Mehrere Codes pro Bestellung** und **Mindestbestellwert**: für unsere Aktionen nicht nötig und schwer zu erklären, in welcher Reihenfolge gerechnet wird.
* **Umgehen mit einem zweiten Konto** verhindern wir nicht, das ginge nur mit einer geprüften Identität.

## Korrektur nach Review 3

Status stand auf „erfüllt“, obwohl „Einlösen“ im Browser die Seite neu lud (fehlendes `[formGroup]`, wie in 0022). Der Test
rief die Methode direkt auf und merkte das nicht. Jetzt klicken `cart.spec.ts` und der Browser-Test auf den Knopf.
Neu dazu: fester Betrag und ein Code je Kunde.

## Tests

`DiscountApiTests`, `cart.spec.ts`, `e2e/tests/kunde.spec.ts` (Rabattcode), `e2e/tests/admin.spec.ts` (Code anlegen).
