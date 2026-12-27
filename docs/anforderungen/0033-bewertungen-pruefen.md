---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, K2"
adr: "ADR-0016"
---

# Bewertungen prüfen und ausblenden

## Grobe Anforderung (Vorgabe)

> K2: Admins finden neue Bewertungen und blenden unpassende aus. Ausgeblendete Bewertungen zählen nicht mehr mit.

## UI/UX-Überlegung

* **Seite:** Pflegeseite → Reiter „Bewertungen“, Filter „Neu“ (Standard), „Ausgeblendet“, „Alle“. Filter und Seite stehen in der URL.
* „In Ordnung“ nimmt eine Bewertung aus „Neu“ heraus, „Ausblenden“ versteckt sie. Beides lässt sich rückgängig machen.
* **Entscheidung (ADR-0016):** Neue Bewertungen sind sofort sichtbar, geprüft wird danach.
* **Entscheidung:** Ändert ein Kunde seine Bewertung, ist sie wieder „Neu“, sonst könnte er nach der Prüfung etwas Unpassendes hineinschreiben.

## User Story

Als **Admin** möchte ich neue Bewertungen schnell finden und unpassende ausblenden, damit im Shop keine Beleidigungen oder Werbung stehen.

## Akzeptanzkriterien

### Erwartetes Verhalten

* **Gegeben** ein Kunde hat bewertet, **wenn** ich „Bewertungen“ öffne, **dann** steht die Bewertung unter „Neu“.
* **Gegeben** Bewertungen mit 5 und 1 Stern, **wenn** ich die mit 1 Stern ausblende, **dann** sehen Kunden nur noch die andere, und der Durchschnitt ist 5,0.
* **Gegeben** eine ausgeblendete Bewertung, **wenn** ich „Wieder einblenden“ klicke, **dann** ist sie wieder sichtbar und zählt mit.
* **Gegeben** ich habe eine Bewertung geprüft, **wenn** der Kunde sie ändert, **dann** steht sie wieder unter „Neu“.

### Fehlerfälle

* **Gegeben** ich bin kein Admin, **wenn** ich `/api/reviews` aufrufe, **dann** 401 oder 403.
* **Gegeben** die Bewertung gibt es nicht, **wenn** ich sie ausblende, **dann** 404.
* **Gegeben** in der URL steht `?status=quatsch`, **wenn** ich den Reiter öffne, **dann** sehe ich die neuen.

## Nicht umgesetzt, bewusst

* **Löschen:** Ausblenden reicht und lässt sich zurücknehmen.
* **Begründung an den Kunden:** Er sieht nur, dass seine Bewertung ausgeblendet ist.
* **Automatischer Wortfilter:** erkennt zu viel falsch.

## Tests

`ReviewApiTests` (Abschnitt K2), `e2e/tests/sprint4.spec.ts` (Bewerten).
