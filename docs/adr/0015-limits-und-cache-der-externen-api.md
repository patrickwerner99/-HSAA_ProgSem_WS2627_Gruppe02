---
status: "angenommen"
date: "2026-12-27"
decision-makers: "Gruppe 02"
---

# Limits und Zwischenspeicher für Open Food Facts

Ergänzt [ADR-0011](0011-open-food-facts-als-externe-api.md) und [ADR-0012](0012-externe-api-serverseitig-mit-timeout-und-cache.md).

## Kontext und Problembeschreibung

ADR-0011 und ADR-0012 nennen keine Limits, und der Cache war anders gebaut als beschrieben: „Unbekannt“ wurde bis zum
Neustart gemerkt statt 24 Stunden. Welche Grenzen gelten, und wie halten wir sie ein?

## Limits laut Dokumentation (gelesen am 27.12.2026)

* 15 Produktabfragen pro Minute und IP-Adresse, Suche 10 pro Minute (nutzen wir nicht)
* Bei Überschreitung kann die IP gesperrt werden; ein allgemeines Limit antwortet mit 503
* Eigener `User-Agent` ist Pflicht, kein API-Key
* Quelle: <https://openfoodfacts.github.io/openfoodfacts-server/api/>

Weil unser Backend für alle Kunden fragt, teilen sich alle Kunden dieses eine Limit. Ohne Cache wären 16 Aufrufe in einer
Minute schon zu viel.

## Betrachtete Optionen

* **Cache im Speicher plus kurze Pause nach Fehlern**
* Abfragen selbst zählen und ab 15 pro Minute blockieren
* Alle Nährwerte in der Datenbank speichern

## Entscheidungsergebnis

Gewählte Option: „Cache plus Pause“, weil damit höchstens eine Abfrage pro Barcode und Tag nötig ist.

* **Jede** Antwort gilt 24 Stunden, auch „Produkt unbekannt“. Danach wird beim nächsten Aufruf neu gefragt.
* Nach einem Fehler oder Timeout fragt der Shop **30 Sekunden** gar nicht. In dieser Zeit bekommen Kunden sofort die alten
  Werte (`stale: true`) oder 503, statt wieder 2,5 s zu warten.

### Konsequenzen

* Gut, weil wir mit wenigen Barcodes weit unter dem Limit bleiben und eine langsame API nur den ersten Kunden bremst.
* Schlecht, weil bei mehr als 15 neuen Barcodes in einer Minute nach einem Neustart das Limit erreicht wäre. Dann müssten die
  Werte in die Datenbank.
* Offen: Open Food Facts wünscht im `User-Agent` eine Kontaktadresse. Wir nennen nur Projekt und Hochschule, weil keine private
  E-Mail ins öffentliche Repo soll.

### Bestätigung

`NutritionApiTests.unknownBarcodeIsCachedAndAskedAgainAfterADay`, `afterAnErrorTheApiIsNotAskedAgainImmediately`.
