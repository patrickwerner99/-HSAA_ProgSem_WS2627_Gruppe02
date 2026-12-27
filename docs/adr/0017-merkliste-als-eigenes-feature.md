---
status: "angenommen"
date: "2026-12-27"
decision-makers: "Gruppe 02"
---

# Eigenes Feature: Merkliste mit Preisvergleich

## Kontext und Problembeschreibung

In Sprint 4 leiten wir ein eigenes Feature aus Sicht der Kunden her (M1). Was fehlt unseren Kunden am meisten?

Supplements sind teuer und werden immer wieder gekauft. Unser Shop hat Sales mit Start- und Endzeit (0023), aber ein Kunde
erfährt davon nur, wenn er zufällig nachsieht. Er weiß auch nicht mehr, was das Produkt vorher gekostet hat.

## Entscheidungstreiber

* Es löst ein echtes Problem des Kunden und ist keine reine Optik.
* Es nutzt, was der Shop schon kann (Sale, Bestand, Konto), ohne neuen externen Dienst.
* Es ist etwa so groß wie eine andere Anforderung, und wir können es ganz erklären.

## Betrachtete Optionen

* **Merkliste, die zeigt, was günstiger geworden ist**
* Produkte vergleichen (Preis und Nährwerte nebeneinander)
* „Reicht noch bis …“: Der Kunde gibt seine Tagesmenge an, der Shop rechnet aus, wann er nachbestellen muss
* Merkliste nur im Browser speichern (`localStorage`), wie den Warenkorb

## Entscheidungsergebnis

Gewählte Option: „Merkliste mit Preisvergleich“, in der Datenbank gespeichert.

**Was gehört dazu:** merken, entfernen, Liste mit heutigem Preis und Bestand, Ersparnis seit dem Merken, in den Warenkorb legen.

**Was lassen wir weg:** E-Mail bei Preissenkung (neuer externer Dienst), mehrere Listen, Teilen, Merken direkt in der
Produktliste (0035).

**Umsetzung:** Tabelle `wishlist_item` mit Kunde, Produkt und dem Preis beim Merken. Die Ersparnis rechnet das Backend, weil dort
auch der heutige Preis entsteht (`Product.currentPrice`).

### Konsequenzen

* Gut, weil Sales jetzt bei denen ankommen, die auf das Produkt warten.
* Gut, weil die Liste auf allen Geräten gleich ist.
* Schlecht, weil man ein Konto braucht. Gäste kommen zur Anmeldung und danach zurück zum Produkt.
* Schlecht, weil der Kunde die Liste selbst öffnen muss. Ohne E-Mail geht es nicht anders.
* Beim Löschen eines Produkts oder Kontos müssen die Einträge mit gelöscht werden.

## Vor- und Nachteile der anderen Optionen

* **Produkte vergleichen:** Nährwerte haben nur Produkte mit Barcode, bei vielen wäre die Tabelle leer.
* **„Reicht noch bis …“:** nützlich, aber wir müssten Portionsgrößen für jedes Produkt pflegen, die wir nicht haben.
* **Nur im Browser:** einfacher, aber am Handy gemerkt fehlt es am Laptop. Beim Warenkorb ist das okay (ADR-0005), weil er
  kurz lebt. Eine Merkliste soll Wochen halten.

### Bestätigung

`WishlistApiTests`, `CustomerDataTests`, `wishlist.spec.ts`, `e2e/tests/sprint4.spec.ts` (Merkliste).
