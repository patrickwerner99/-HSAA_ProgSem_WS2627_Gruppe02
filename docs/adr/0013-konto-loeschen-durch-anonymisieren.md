---
status: "angenommen"
date: "2026-12-27"
decision-makers: "Gruppe 02"
---

# Konto löschen durch Anonymisieren

## Kontext und Problembeschreibung

Kunden sollen ihr Konto löschen können (0028). Jede Bestellung und jede Retoure verweist aber auf das Konto
(`customer_id`). Was passiert mit diesen Bestellungen?

## Entscheidungstreiber

* Persönliche Daten des Kontos sollen wirklich weg sein.
* Ein Betreiber braucht Bestellungen weiter als Beleg, und E3 sagt, dass Bestellungen sich nicht ändern.
* Einfach, ohne Umbau der Bestellungen.

## Betrachtete Optionen

* **Anonymisieren:** Name, E-Mail und Passwort überschreiben, Adressen löschen, Zeile behalten
* Konto mit allen Bestellungen löschen
* Konto nur sperren (`active = false`)

## Entscheidungsergebnis

Gewählte Option: „Anonymisieren“, weil die Daten des Kontos weg sind und trotzdem jede Bestellung gültig bleibt.

* `AppUser.anonymize()` setzt Name „Gelöschtes Konto“, eine zufällige E-Mail und ein Passwort, das nie passt.
* Endpunkt `DELETE /api/account`. Das Passwort steht im Body, nicht in der URL, weil URLs in Logs landen.
* Erst möglich, wenn keine Bestellung und keine Retoure mehr offen ist (sonst 409).

### Konsequenzen

* Gut, weil die E-Mail danach wieder frei ist und eine neue Registrierung ein leeres Konto ergibt.
* Schlecht, weil die Lieferadresse in alten Bestellungen stehen bleibt. Ein echter Shop müsste sie nach Ablauf der
  Aufbewahrungsfrist löschen. Das setzen wir nicht um.
* Schlecht, weil man nach dem Löschen nichts mehr zurückschicken kann. Darauf weist die Sicherheitsabfrage hin.

### Bestätigung

`AccountApiTests` (Abschnitt „Konto löschen“), `e2e/tests/kunde.spec.ts`.
