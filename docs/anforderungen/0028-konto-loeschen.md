---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 3"
quelle: "Sprint 3, E1; Feedback Review 3"
adr: "ADR-0013"
---

# Konto löschen

## Grobe Anforderung (Vorgabe)

> E1: Kunden pflegen ihre Kontodaten selbst.

Dazu gehört für uns auch, das Konto wieder loszuwerden. Im Review 3 fehlte das ohne Begründung.

## UI/UX-Überlegung

* **Seite:** „Mein Konto“, ganz unten, eigener Bereich „Konto löschen“.
* **Ablauf:** Passwort eingeben → „Konto löschen“ → Sicherheitsabfrage → abgemeldet auf der Startseite.
* **Entscheidung (ADR-0013):** Name, E-Mail, Passwort, Adressen und Merkliste (0035) werden gelöscht. Bewertungen (0032) bleiben ohne Namen. Bestellungen bleiben als Beleg, hängen
  aber an einem „Gelöschten Konto“.
* **Entscheidung:** Löschen geht erst, wenn nichts mehr offen ist. Sonst wüsste der Shop nicht, wohin mit Ware oder Geld.

## User Story

Als **Kunde** möchte ich mein Konto löschen, damit der Shop meine Daten nicht länger speichert, als ich ihn nutze.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** alle meine Bestellungen sind zugestellt oder storniert, **wenn** ich mein Passwort eingebe und bestätige, **dann** ist das Konto gelöscht und ich bin abgemeldet (`DELETE /api/account` → 204).
* **Gegeben** mein Konto ist gelöscht, **wenn** ich mich damit anmelden will, **dann** bekomme ich dieselbe Meldung wie bei einem unbekannten Konto (401).
* **Gegeben** mein Konto ist gelöscht, **wenn** der Admin meine alte Bestellung öffnet, **dann** steht dort „Gelöschtes Konto“ als Kunde.
* **Gegeben** mein Konto ist gelöscht, **wenn** ich mich mit derselben E-Mail neu registriere, **dann** bekomme ich ein leeres, neues Konto.

### Fehlerfälle

* **Gegeben** eine Bestellung ist noch nicht zugestellt oder eine Retoure offen, **wenn** ich löschen will, **dann** 409 mit dem Grund.
* **Gegeben** das Passwort ist falsch, **wenn** ich löschen will, **dann** 400 mit Feldfehler `currentPassword`.
* **Gegeben** ich bin der Admin, **wenn** ich löschen will, **dann** 403, sonst könnte niemand mehr den Shop pflegen.

## Tests

`AccountApiTests` (Abschnitt „Konto löschen“), `account-settings.spec.ts`, `e2e/tests/kunde.spec.ts` (Konto löschen).
