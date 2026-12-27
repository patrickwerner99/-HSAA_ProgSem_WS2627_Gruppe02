---
status: "erfüllt"
prioritaet: "Must"
sprint: "Sprint 4"
quelle: "Sprint 4, R1 und R2"
adr: "ADR-0004"
---

# Nur eigene Daten, und Tests für die wichtigsten Wege

## Grobe Anforderung (Vorgabe)

> R1: Kunden sehen und ändern nur ihre eigenen Daten, auch beim direkten Aufruf der API. Ein Test für jeden Endpunkt mit Kundendaten.
>
> R2: Die wichtigsten Kundenwege laufen als E2E-Tests im Browser, mindestens Bestellen, Stornieren und Bewerten, jeweils mit einem Fehlerfall.

## Wie wir es lösen

* **Ohne ID, wo es geht:** `/api/account`, `/api/wishlist` und `/reviews/mine` nehmen den Kunden aus der Sitzung. Eine fremde ID kann man gar nicht angeben.
* **Mit ID:** Der Service prüft, wem die Daten gehören. Fremdes liefert **404**, nicht 403, damit niemand erfährt, dass es existiert.
* Die Sitzung merkt sich die **ID** des Kontos, nicht die E-Mail. Sonst könnte eine alte Sitzung nach einer E-Mail-Änderung in einem fremden Konto landen.

## User Story

Als **Kunde** möchte ich, dass niemand außer mir und dem Shop meine Bestellungen, Adressen und meine Merkliste sieht oder ändert, damit ich dem Shop meine Daten geben kann.

## Akzeptanzkriterien

* **Gegeben** Lena hat Daten angelegt, **wenn** Markus denselben Endpunkt aufruft, **dann** bekommt er 404 oder nur seine eigenen Daten, und bei Lena hat sich nichts geändert.
* **Gegeben** niemand ist angemeldet, **wenn** einer dieser Endpunkte aufgerufen wird, **dann** 401.
* **Gegeben** Lena ändert ihre E-Mail, und jemand anderes registriert sich mit der alten, **wenn** Lenas zweites Gerät weiter benutzt wird, **dann** bleibt es in Lenas Konto.
* **Gegeben** Lena löscht ihr Konto, **wenn** ein anderes Gerät noch angemeldet war, **dann** ist es abgemeldet (401).

## Ein Test je Endpunkt mit Kundendaten

Alle in `security/CustomerDataTests.java`:

| Endpunkt | Test |
| --- | --- |
| `GET /api/orders` | `getOrdersListsOnlyOwnOrders` |
| `GET /api/orders/{id}` | `getOrderOfSomeoneElseIs404` |
| `PATCH /api/orders/{id}` | `patchOrderOfSomeoneElseIs404AndChangesNothing` |
| `POST /api/orders` (fremde Adresse) | `postOrderWithTheAddressOfSomeoneElseIsRejected` |
| `GET /api/orders/{id}/returns` | `getReturnsOfAnOrderOfSomeoneElseIs404` |
| `POST /api/returns` | `postReturnForAnOrderOfSomeoneElseIs404` |
| `GET /api/returns` | `getReturnsListsOnlyOwnReturns` |
| `GET /api/returns/{id}` | `getReturnOfSomeoneElseIs404` |
| `PATCH /api/returns/{id}` | `patchReturnIsOnlyForAdmins` |
| `GET /api/account` | `getAccountShowsTheOwnAccount` |
| `PATCH /api/account` | `patchAccountChangesOnlyTheOwnAccount` |
| `PUT /api/account/password` | `putPasswordChangesOnlyTheOwnPassword` |
| `DELETE /api/account` | `deleteAccountDeletesOnlyTheOwnAccount` |
| `GET /api/account/addresses` | `getAddressesListsOnlyOwnAddresses` |
| `POST /api/account/addresses` | `postAddressIsSavedInTheOwnAccount` |
| `PUT /api/account/addresses/{id}` | `putAddressOfSomeoneElseIs404` |
| `DELETE /api/account/addresses/{id}` | `deleteAddressOfSomeoneElseIs404` |
| `GET /api/products/{id}/reviews/mine` | `getMyReviewDoesNotShowTheReviewOfSomeoneElse` |
| `PUT /api/products/{id}/reviews/mine` | `putMyReviewDoesNotChangeTheReviewOfSomeoneElse` |
| `GET /api/reviews` (volle Namen) | `reviewListWithFullNamesIsOnlyForAdmins` |
| `GET /api/wishlist` | `getWishlistShowsOnlyTheOwnList` |
| `PUT` / `DELETE /api/wishlist/{id}` | `putAndDeleteWishlistChangeOnlyTheOwnList` |
| alle, ohne Anmeldung | `guestsGet401EverywhereWithCustomerData` |

Dazu: `ReviewApiTests.publicReviewsDoNotShowTheFullName` (öffentliche Bewertungen), `DiscountApiTests` (Code je Kunde) und
`AuthApiTests` (`GET /api/auth/me`, alte Sitzungen).

## Browser-Tests (R2)

| Weg | Erfolg und Fehlerfall in `e2e/tests/sprint4.spec.ts` |
| --- | --- |
| Bestellen | Versandkosten vorher sichtbar · Preis ändert sich, während der Warenkorb offen ist |
| Stornieren | auch in Bearbeitung, Bestand und Code zurück · inzwischen verschickt |
| Bewerten | nach Zustellung, Admin blendet aus · ohne Sterne, ohne Kauf, vor der Zustellung |
| Weitere | Nochmal bestellen, Merkliste, Versand festlegen, Übersicht |

## Nicht umgesetzt, bewusst

* **Browser-Tests bei jedem Push (CI):** Wir lassen sie vor jeder Abgabe laufen (README, „Tests“).
