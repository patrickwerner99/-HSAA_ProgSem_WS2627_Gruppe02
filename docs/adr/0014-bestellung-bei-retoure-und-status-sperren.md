---
status: "angenommen"
date: "2026-12-27"
decision-makers: "Gruppe 02"
---

# Bestellung bei Retoure und Statuswechsel sperren

Ergänzt [ADR-0006](0006-bestand-beim-bestellen-sperren.md) und [ADR-0010](0010-retourenware-als-eigenes-produkt.md).

## Kontext und Problembeschreibung

Im Review 3 gingen mehrere gleichzeitige Retouren zur selben Bestellung alle durch, es kam mehr zurück als gekauft war.
Der Grund: Jede Anfrage las „noch 1 Stück möglich“, bevor die andere gespeichert hatte. Dasselbe galt beim Stornieren
(Bestand doppelt zurück) und beim Erstatten. Wie verhindern wir das?

## Entscheidungstreiber

* Nie mehr zurücknehmen, als gekauft wurde, auch bei gleichzeitigen Anfragen
* Gleiches Muster wie beim Bestand und beim Rabattcode, damit es alle erklären können

## Betrachtete Optionen

* **Pessimistische Sperre** auf die Bestellung (`SELECT … FOR UPDATE`)
* Optimistische Sperre (`@Version`)
* Nur den Knopf im Browser nach dem Klick deaktivieren

## Entscheidungsergebnis

Gewählte Option: „Pessimistische Sperre“, weil wir sie schon beim Bestand benutzen.

* `ReturnService.create` und `OrderService.changeStatus` laden die Bestellung mit `findByIdForUpdate`. Eine zweite
  Anfrage wartet, bis die erste fertig ist, sieht dann deren Retoure und bekommt 409.
* `ReturnService.update` sperrt genauso die Retoure, damit sie nicht zweimal erstattet wird.
* **Isolation READ COMMITTED** (`application.properties`). MariaDB benutzt sonst REPEATABLE READ: Eine Transaktion sieht
  dort nur den Stand von ihrem ersten Lesen. Die wartende Anfrage hätte die neue Retoure trotz Sperre nicht gesehen.
* **Änderung zu ADR-0010:** Originalverschlossene Ware kommt erst bei `REFUNDED` in den Verkauf, nicht schon bei `RECEIVED`.
  Vorher konnte der Admin nach dem Eingang noch ablehnen, die Ware stand dann aber schon im Shop, und der Kunde konnte
  dieselben Stücke noch einmal anmelden.

### Konsequenzen

* Gut, weil „höchstens so viel wie gekauft“ jetzt immer gilt, egal welcher Client die API aufruft.
* Schlecht, weil gleichzeitige Anfragen zur selben Bestellung kurz warten. Das betrifft nur einen Kunden, also egal.
* Der deaktivierte Knopf im Browser bleibt, ist aber nur Komfort: Die API lässt sich auch ohne Browser aufrufen.

### Bestätigung

`ConcurrentReturnTests` (8 gleichzeitige Retouren, genau eine klappt), `e2e/tests/admin.spec.ts` (10 gleichzeitig, gegen die
echte MariaDB).
