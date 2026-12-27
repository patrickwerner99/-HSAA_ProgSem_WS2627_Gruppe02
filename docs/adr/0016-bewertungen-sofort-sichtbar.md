---
status: "angenommen"
date: "2026-12-27"
decision-makers: "Gruppe 02"
---

# Bewertungen sind sofort sichtbar, der Admin prüft danach

## Kontext und Problembeschreibung

Admins sollen neue Bewertungen finden und unpassende ausblenden (0033). Wann wird eine Bewertung für alle sichtbar?

## Entscheidungstreiber

* Der Shop hat einen Admin, der nicht jeden Tag hineinschaut.
* Unpassendes soll schnell verschwinden können und darf nicht im Durchschnitt bleiben.
* Die Vorgabe sagt „ausblenden“, nicht „freigeben“.

## Betrachtete Optionen

* **Sofort sichtbar, danach prüfen**
* Erst nach Freigabe sichtbar
* Automatischer Wortfilter

## Entscheidungsergebnis

Gewählte Option: „Sofort sichtbar, danach prüfen“, weil Bewertungen sonst liegen bleiben, bis der Admin Zeit hat.

* Ein Status reicht: `NEW` (sichtbar, ungeprüft), `APPROVED` (geprüft), `HIDDEN` (weg, zählt nicht mit).
* Ändert der Kunde seine Bewertung, wird sie wieder `NEW`. Eine ausgeblendete kann er nicht mehr ändern.
* Der Durchschnitt wird bei jeder Abfrage neu berechnet (`avg` in der Datenbank), nicht beim Produkt gespeichert. So kann er
  nie falsch sein.

### Konsequenzen

* Gut, weil Kunden ihre Bewertung sofort sehen.
* Schlecht, weil eine Beleidigung kurz sichtbar sein kann. Missbrauch ist aber begrenzt: Bewerten kann nur, wer das Produkt
  gekauft und bekommen hat, und nur einmal.
* Schlecht, weil bei sehr vielen Bewertungen das Rechnen langsamer wird. Für unseren Shop spielt das keine Rolle.

### Bestätigung

`ReviewApiTests` (Abschnitt K2), `e2e/tests/sprint4.spec.ts` (Bewerten).
