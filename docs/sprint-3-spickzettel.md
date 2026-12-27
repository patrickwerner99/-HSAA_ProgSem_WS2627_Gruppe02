# Spickzettel Sprint 3: vom Knopf bis in die Datenbank

Zum Üben, nicht zum Ablesen. Öffnet beim Lernen immer die genannte Datei daneben. In IntelliJ: zweimal `Shift`, Namen
eintippen.

## 1. Rabattcode einlösen und bestellen (G2)

Im Review 3 konnten wir diesen Weg nicht zeigen. Es sind zwei Anfragen.

**Anfrage 1: Klick auf „Einlösen“**

| Station | Datei | Was passiert |
| --- | --- | --- |
| 1 | `pages/cart/cart.html` | `<form [formGroup]="codeForm" (ngSubmit)="applyCode()">`: Klick auf den Submit-Knopf ruft `applyCode()` auf |
| 2 | `pages/cart/cart.ts`, `applyCode()` | liest den Code aus dem Feld, fragt den Service, merkt sich das Ergebnis im Signal `discount` |
| 3 | `api/discount.service.ts`, `check()` | `GET /api/discount-codes/HYROX10` |
| 4 | `security/SecurityConfig.java` | Ist jemand angemeldet? Sonst 401 |
| 5 | `discount/DiscountController.java`, `check()` | nimmt die Anfrage an, ruft den Service |
| 6 | `discount/DiscountService.java`, `check()` | Code suchen (404), gültig? (409), schon benutzt? (409) |
| 7 | `discount/DiscountCodeRepository.java` | `findByCode` → `SELECT … FROM discount_code WHERE code = ?` |

Diese Anfrage ändert nichts. Sie ist nur für die Anzeige.

**Anfrage 2: Klick auf „Jetzt bestellen“**

| Station | Datei | Was passiert |
| --- | --- | --- |
| 1 | `pages/cart/cart.ts`, `order()` → `place()` | schickt Produkt-IDs, Mengen, Adresse und den Code. **Keinen Preis, keinen Rabattbetrag** |
| 2 | `api/order.service.ts`, `place()` | `POST /api/orders` |
| 3 | `order/OrderController.java`, `place()` | `@Valid` prüft die Eingabe (400), dann der Service |
| 4 | `order/OrderService.java`, `place()` | eine Transaktion: Produkte sperren → Bestand prüfen → Code einlösen → Bestand abziehen → speichern |
| 5 | `discount/DiscountService.java`, `redeem()` | Code **sperren**, alles noch einmal prüfen, Zähler +1 |
| 6 | `discount/DiscountCode.java`, `discountFor()` | rechnet den Rabatt: Prozent oder fester Betrag |
| 7 | `order/ShopOrder.java`, `applyDiscount()` | kopiert Code und Betrag in die Bestellung |
| 8 | `order/ShopOrderRepository.java`, `save()` | `INSERT INTO shop_order …` und `INSERT INTO order_line …` |

**Warum wird der Code zweimal geprüft?** Zwischen Einlösen und Bestellen kann er ablaufen oder aufgebraucht sein. Und wer die
API direkt aufruft, hat nie auf „Einlösen“ geklickt.

## 2. Was war im Review 3 kaputt, und warum?

* **Formulare:** `(ngSubmit)` allein reicht nicht. Erst `[formGroup]` sorgt dafür, dass Angular das Absenden übernimmt. Ohne das
  macht der Browser, was er bei jedem Formular macht: Er lädt die Seite neu.
* **Warum hat der Test das nicht gemerkt?** Er rief `applyCode()` direkt auf. Der Knopf und das Formular wurden nie benutzt. Jetzt
  klickt der Test.
* **Retoure:** Zwei Anfragen lasen gleichzeitig „noch 1 Stück möglich“, beide speicherten.

## 3. Sperre bei der Retoure (F1, ADR-0014)

`ReturnService.create()` lädt die Bestellung mit `findByIdForUpdate`. Das ist `SELECT … FOR UPDATE`.

```
Anfrage A: Bestellung sperren ─ prüfen (1 möglich) ─ speichern ─ fertig, Sperre weg
Anfrage B: Bestellung sperren … wartet …                        ─ prüfen (0 möglich) ─ 409
```

**Warum steht READ COMMITTED in `application.properties`?** MariaDB zeigt einer Transaktion sonst den Stand vom Anfang. B hätte
gewartet und danach trotzdem noch den alten Stand gelesen.

**Warum wird die Bestellung gesperrt und nicht die Retoure?** Die Retoure gibt es noch gar nicht. Die Bestellung gibt es immer,
und alle Anfragen treffen sich dort.

## 4. Kurze Antworten auf wahrscheinliche Fragen

* **Was passiert beim Konto löschen mit den Bestellungen?** Sie bleiben. Das Konto wird anonymisiert, nicht die Zeile gelöscht,
  weil `shop_order.customer_id` darauf zeigt. `AccountSettingsService.deleteAccount()`, ADR-0013.
* **Wie wird bei einem festen Rabatt erstattet?** Anteilig: Warenwert × bezahlt ÷ Zwischensumme. `ReturnService.refundFor()`.
* **Wann kommt Retourenware in den Verkauf?** Bei „Erstattet“, weil der Admin vorher noch ablehnen kann. `restockUnused()`.
* **Wie startet ein Sale ohne Neustart?** Es startet nichts. Bei jeder Anfrage rechnet `Product.currentPrice(now)`, ob der
  Zeitraum gerade läuft.
* **Wie viele Anfragen erlaubt Open Food Facts?** 15 pro Minute und IP. Darum 24 Stunden Zwischenspeicher und 30 Sekunden Pause
  nach einem Fehler. `NutritionService`, ADR-0015.
* **Wo ist „ein Code je Kunde“ geprüft?** `DiscountService.alreadyUsedBy()`: Gibt es schon eine nicht stornierte Bestellung dieses
  Kunden mit dem Code?

## 5. Vor jeder Abgabe

1. `docker compose down -v`, dann `docker compose up -d --build`
2. Browser-Tests laufen lassen (README, Abschnitt „Tests“)
3. Einmal selbst durchklicken: registrieren, Adresse speichern, Code einlösen, bestellen, zurückschicken
4. Erst dann den Status einer Story auf „erfüllt“ setzen
