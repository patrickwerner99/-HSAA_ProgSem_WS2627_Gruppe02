import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeDe from '@angular/common/locales/de';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CartService } from '../../shared/cart.service';
import { WishlistPage } from './wishlist';

registerLocaleData(localeDe);

const entry = (id: number, stock: number, cheaperBy: number) => ({
  product: {
    id,
    name: `Produkt ${id}`,
    size: null,
    price: 22.9,
    stock,
    stockStatus: stock ? 'IN_STOCK' : 'SOLD_OUT',
  },
  addedAt: '2026-12-01T10:00:00Z',
  priceWhenAdded: 22.9 + cheaperBy,
  cheaperBy,
});

/** Sprint 4, M1: Merkliste. */
describe('WishlistPage', () => {
  let fixture: ComponentFixture<WishlistPage>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const text = () => page().textContent ?? '';
  const button = (label: string, index = 0) =>
    [...page().querySelectorAll('button')].filter((b) => b.textContent?.trim() === label)[index];

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [WishlistPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'de-DE' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(WishlistPage);
  });

  it('zeigt die Ersparnis seit dem Merken nur, wenn es eine gibt', async () => {
    http.expectOne('/api/wishlist').flush([entry(1, 10, 5), entry(2, 10, 0)]);
    await fixture.whenStable();
    expect(text()).toMatch(/5,00\s€ günstiger als beim Merken/);
    expect(text().match(/günstiger/g)?.length).toBe(1);
  });

  it('legt nur in den Warenkorb, was verfügbar ist', async () => {
    http.expectOne('/api/wishlist').flush([entry(1, 1, 0), entry(2, 0, 0)]);
    await fixture.whenStable();
    expect(button('In den Warenkorb', 1).disabled).toBe(true);
    button('In den Warenkorb').click();
    await fixture.whenStable();
    expect(TestBed.inject(CartService).quantityOf(1)).toBe(1);
    expect(button('In den Warenkorb').disabled).toBe(true); // das einzige Stück liegt schon drin
  });

  it('entfernt ein Produkt und zeigt danach den Hinweis für eine leere Liste', async () => {
    http.expectOne('/api/wishlist').flush([entry(1, 1, 0)]);
    await fixture.whenStable();
    button('Entfernen').click();
    const request = http.expectOne('/api/wishlist/1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    await fixture.whenStable();
    expect(text()).toContain('Du hast noch nichts gemerkt.');
  });
});
