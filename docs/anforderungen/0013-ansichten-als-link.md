---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 2"
quelle: "Vorgabe Sprint 2, C2"
adr: "ADR-0002, ADR-0005"
---

# Jede Ansicht als Link speicherbar

## Grobe Anforderung (Vorgabe)

> C2: Jede Ansicht als Link speicherbar und sieht beim Öffnen gleich aus.

## Entscheidung

Filter, Sortierung, Seite und Reiter stehen in der URL. Bewusste Ausnahmen stehen unter „Grenzen“.

| Ansicht | Beispiel-Link |
| --- | --- |
| Produktliste mit Suche, Kategorie, Sortierung, Filter | `/?q=whey&kategorie=2&sort=price-desc&verfuegbar=ja` |
| Sale, gleiche Filter wie die Produktliste | `/sale?sort=saving&art=riegel` |
| Produkt | `/produkte/5` |
| Meine Bestellungen, Seite 2 | `/bestellungen?seite=2` |
| Eine Bestellung | `/bestellungen/12` |
| Meine Retouren, Seite 2 | `/retouren?seite=2` |
| Mein Konto | `/konto` |
| Pflege-Reiter | `/pflege/produkte`, `/pflege/kategorien`, `/pflege/rabattcodes` |
| Pflege mit Filter | `/pflege/bestellungen?status=RECEIVED&seite=2`, `/pflege/retouren?status=RECEIVED`, `/pflege/retouren?status=alle` |

## User Story

Als **Nutzer** möchte ich eine Ansicht als Lesezeichen speichern oder verschicken, damit sie beim Öffnen genauso aussieht.

## Akzeptanzkriterien

* **Gegeben** ein Link aus der Tabelle, **wenn** ich ihn in einem neuen Tab öffne, **dann** sind Filter, Sortierung, Seite und Reiter genauso eingestellt.
* **Gegeben** ich habe in der Pflege Retouren nach „Zu erstatten“ gefiltert, **wenn** ich die Seite neu lade, **dann** ist der Filter noch gesetzt.
* **Gegeben** ich wechsle zwischen Ansichten, **wenn** ich im Browser „Zurück“ klicke, **dann** komme ich zur vorherigen Ansicht.
* **Gegeben** ich bin nicht angemeldet, **wenn** ich `/pflege/bestellungen?status=CANCELLED` öffne und mich anmelde, **dann** lande ich genau auf diesem Link.

### Fehlerfälle

* **Gegeben** ein ungültiger Wert in der URL (`sort=quatsch`, `seite=-3`, `status=FOO`), **wenn** ich den Link öffne, **dann** sehe ich die Standardansicht, keine Fehlerseite.

## Grenzen

* **Der Warenkorb ist kein teilbarer Link.** Sein Inhalt liegt im Browser (ADR-0005), `/warenkorb` zeigt auf einem anderen Gerät also einen anderen Inhalt. Das ist eine bewusste Einschränkung von C2.
* Persönliche Seiten (`/bestellungen`, `/retouren`, `/konto`) zeigen jedem nur die eigenen Daten.
* Beim endlosen Scrollen steht nicht in der URL, wie weit gescrollt wurde. Der Link zeigt die Liste von oben, mit gleichem Filter und gleicher Sortierung (ADR-0002).

## Tests

`product-list.spec.ts` („übernimmt Sortierung und Nur verfügbare aus der URL“), `auth.spec.ts` (Rücksprung-Link), `e2e/tests/admin.spec.ts` („Links auf gefilterte Pflege-Ansichten“).
