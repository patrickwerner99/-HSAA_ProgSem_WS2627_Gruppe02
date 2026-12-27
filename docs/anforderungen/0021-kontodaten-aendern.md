---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 3"
quelle: "Sprint 3, E1"
adr: "ADR-0003, ADR-0004"
---

# Eigene Kontodaten ändern

## Grobe Anforderung (Vorgabe)

> E1: Kunden können ihre eigenen Kontodaten ändern.

## UI/UX-Überlegung

* **Seite:** „Mein Konto“ (`/konto`), in der Navigation nur sichtbar, wenn man angemeldet ist.
* Drei getrennte Bereiche: **Name & E-Mail**, **Passwort**, **Adressen** (0022). Jeder Bereich hat seinen eigenen
  Speichern-Knopf, damit eine Änderung am Namen nicht versehentlich das Passwort mitschickt.
* **Entscheidung:** Für eine neue E-Mail-Adresse muss das aktuelle Passwort eingegeben werden. Die E-Mail ist der
  Anmeldename; wer kurz an einem fremden, angemeldeten Rechner sitzt, soll das Konto nicht übernehmen können.
  Nur den Namen zu ändern geht ohne Passwort.
* Nach dem Speichern bleibt man angemeldet, auch wenn sich die E-Mail geändert hat.

## User Story

Als **Kunde** möchte ich Name, E-Mail und Passwort selbst ändern, damit meine Daten stimmen, ohne dass ich ein neues
Konto anlegen muss.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** ich bin angemeldet, **wenn** ich nur meinen Namen ändere und speichere, **dann** steht der neue Name in der Kopfzeile, ein Passwort brauche ich dafür nicht (`PATCH /api/account` → 200).
* **Gegeben** ich ändere meine E-Mail, **wenn** ich mein aktuelles Passwort mitschicke, **dann** ist die E-Mail geändert und ich bleibe angemeldet (200).
* **Gegeben** ich kenne mein aktuelles Passwort, **wenn** ich ein neues mit mindestens 8 Zeichen setze, **dann** klappt die Anmeldung nur noch mit dem neuen (`PUT /api/account/password` → 204).

### Fehlerfälle

* **Gegeben** ich bin nicht angemeldet, **wenn** ich `GET /api/account` aufrufe, **dann** bekomme ich 401.
* **Gegeben** ich ändere meine E-Mail, **wenn** das aktuelle Passwort fehlt oder falsch ist, **dann** steht die Meldung am Passwortfeld (400, `currentPassword`) und nichts ändert sich.
* **Gegeben** die neue E-Mail gehört schon einem anderen Konto, **wenn** ich speichere, **dann** bekomme ich 409.
* **Gegeben** das neue Passwort ist zu kurz oder länger als 72 Bytes (Umlaute zählen doppelt), **wenn** ich speichere, **dann** steht die Meldung am Feld (400, `newPassword`).

## Nicht umgesetzt, bewusst

* **Andere Geräte abmelden** nach einer Passwortänderung. Sitzungen laufen nach 2 Stunden ohne Aktivität ab (ADR-0004), das reicht für einen Shop ohne Zahlungsdaten.
* Konto löschen ist eine eigene Story: [0028](0028-konto-loeschen.md).

## Tests

`AccountApiTests` (accountRequiresLogin, customerChangesName, changingEmailNeedsTheCurrentPassword,
emailOfAnotherAccountIsAConflict, passwordChangeChecksTheOldPassword, tooShortNewPasswordIsRejected,
tooManyBytesInThePasswordIsAFieldErrorNotAServerError).
