# Spickzettel Sprint 4: vom Knopf bis in die Datenbank

Zum Üben, nicht zum Ablesen. Datei öffnen: in IntelliJ zweimal `Shift`, Namen eintippen.

## 1. Stornieren (I1)

| Station | Datei | Was passiert |
| --- | --- | --- |
| 1 | `pages/orders/order-detail.html` | Knopf „Bestellung stornieren“, sichtbar nur wenn `canCancel()` stimmt |
| 2 | `order-detail.ts`, `cancel()` | Sicherheitsabfrage, dann `setStatus('CANCELLED')` |
| 3 | `api/order.service.ts`, `changeStatus()` | `PATCH /api/orders/42` mit `{ "status": "CANCELLED" }` |
| 4 | `security/SecurityConfig.java` | angemeldet? Sonst 401 |
| 5 | `order/OrderController.java` | nimmt die Anfrage an, prüft mit `@Valid`, ruft den Service |
| 6 | `order/OrderService.java`, `changeStatus()` | Bestellung **sperren**, gehört sie mir? (404), noch nicht versendet? (409) |
| 7 | `OrderService.restoreStock()` | Produkte sperren, Bestand zurücklegen |
| 8 | `discount/DiscountService.java`, `giveBack()` | Zähler des Rabattcodes −1 |
| 9 | `order/ShopOrder.java` | Status auf CANCELLED. Beim Ende der Transaktion schreibt Hibernate `UPDATE shop_order …`, `UPDATE product …` |

**Woher weiß der Browser, ob der Knopf da sein darf?** Das Backend schickt `allowedNextStatuses` mit. Die Regel steht nur an einer
Stelle: `OrderStatus.next()`.

**Was, wenn mittendrin etwas schiefgeht?** Alles ist eine Transaktion (`@Transactional`). Dann wird alles zurückgerollt.

**Warum die Sperre?** Zwei Storno-Anfragen gleichzeitig würden den Bestand sonst zweimal zurücklegen.

**Warum kein DELETE?** Die Bestellung bleibt als Beleg. Nur ihr Status ändert sich, darum PATCH.

**Und der Umsatz?** Da muss nichts zurückgerechnet werden. Er wird bei jeder Abfrage neu berechnet und lässt Stornierte weg.

## 2. Versandkosten (J1)

Reihenfolge in `OrderService.place()`: Positionen → Rabatt → Versand → Summe vergleichen.

* Beispiel: 49,80 € Ware − 4,98 € Rabatt = 44,82 €. Das ist unter 50 €, also + 4,90 € = 49,72 €.
* `ShippingSettings.costFor()` entscheidet, ob der Versand frei ist. „Ab 50 €“ heißt: bei genau 50,00 € schon frei.
* **Warum liegt der Betrag in der Bestellung?** Der Admin kann ihn ändern. Alte Bestellungen sollen gleich bleiben (E3).
* **Was ist `expectedTotal`?** Die Summe, die der Kunde gesehen hat. Das Backend rechnet selbst und vergleicht nur. Weicht sie ab,
  kommt 409, und der Warenkorb zeigt die neue Summe.
* **Kann ein Kunde damit den Preis fälschen?** Nein. Eine falsche Zahl führt nur dazu, dass nichts bestellt wird.

## 3. Bewerten (K1, K2)

`product-reviews.ts` → `review.service.ts` → `PUT /api/products/18/reviews/mine` → `ReviewController` → `ReviewService.write()` →
`ReviewRepository` → Tabelle `review`.

* **Wie prüft ihr „gekauft“?** `hasReceived()`: Gibt es eine zugestellte Bestellung dieses Kunden mit dem Produkt?
* **Warum PUT und nicht POST?** Jeder hat pro Produkt genau eine Bewertung. Zweimal schicken ergibt dasselbe wie einmal.
* **Wo wird der Durchschnitt gespeichert?** Nirgends. `averageStars()` rechnet ihn in der Datenbank, ohne ausgeblendete.
* **Warum „Lena M.“?** Bewertungen sind öffentlich. `ReviewService.shortName()` kürzt im Backend, der volle Name verlässt den
  Server nicht.

## 4. Übersicht (L1)

* `ReportService.sales()` macht aus „1. bis 31. Dezember“ zwei Zeitpunkte: 1.12. 0:00 Uhr bis 1.1. 0:00 Uhr, deutsche Zeit.
* `ShopOrderRepository.revenueBetween()` ist ein `SELECT sum(total) … WHERE status <> 'CANCELLED'`.
* **Warum steht „erstattet“ extra?** Sonst sähe man nicht, ob wenig verkauft oder viel zurückgeschickt wurde.

## 5. Merkliste (M1)

* **Warum dieses Feature?** Der Shop hat Sales, aber keiner erfährt davon. Die Merkliste zeigt „5,00 € günstiger als beim Merken“.
* **Welche Alternativen?** Produktvergleich, „Reicht noch bis …“, Merkliste nur im Browser. Gründe in ADR-0017.
* **Weg:** `product-detail.ts`, `toggleRemembered()` → `PUT /api/wishlist/18` → `WishlistService.add()` → `INSERT INTO wishlist_item`
  mit dem Preis von heute.
* **Wo wird verglichen?** `WishlistService.toEntry()`: gemerkter Preis − heutiger Preis, mindestens 0.

## 6. Nur eigene Daten (R1)

* **Wie verhindert ihr, dass ich fremde Bestellungen sehe?** `OrderService` prüft den Kunden und antwortet 404. Bei der Merkliste gibt
  es gar keine Kunden-ID in der URL.
* **Zeigt es!** `CustomerDataTests` öffnen: Lena legt etwas an, Markus versucht es. Ein Test je Endpunkt, Tabelle in 0036.
* **Woher weiß das Backend, wer ich bin?** Aus der Sitzung, `CurrentUser.require()`. Dort steht die ID des Kontos.

## 7. Fehler, den wir selbst gefunden haben

Die Seite einer Bestellung hat sich endlos neu geladen, rund 20 Anfragen pro Sekunde. In `order-detail.ts` lief `load()` in einem
`effect`. `load()` liest `order()`, also hing der `effect` davon ab und startete nach jeder Antwort neu. Lösung: `untracked()`.
Gefunden hat es der Browser-Test für „Nochmal bestellen“. Der Test „lädt die Bestellung genau einmal“ passt jetzt darauf auf.

## 8. Vor jeder Abgabe

1. `docker compose up -d --build` (die Backend-Tests laufen dabei mit)
2. Browser-Tests laufen lassen (README, Abschnitt „Tests“)
3. Einmal selbst durchklicken: bestellen, stornieren, nochmal bestellen, zustellen, bewerten, ausblenden, merken
