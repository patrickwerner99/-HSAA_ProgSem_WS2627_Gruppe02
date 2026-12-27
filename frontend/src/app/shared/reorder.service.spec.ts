import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Order } from '../api/models';
import { CartService } from './cart.service';
import { ReorderResult, ReorderService } from './reorder.service';

/** Sprint 4, I2: Artikel einer früheren Bestellung wieder in den Warenkorb legen. */
describe('ReorderService', () => {
  let http: HttpTestingController;
  let cart: CartService;
  let result: ReorderResult | undefined;
  let failed: boolean;

  const order = {
    lines: [
      { productId: 1, productName: 'Whey', quantity: 3 },
      { productId: 2, productName: 'Gel', quantity: 2 },
    ],
  } as Order;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    cart = TestBed.inject(CartService);
    result = undefined;
    failed = false;
  });

  const start = () =>
    TestBed.inject(ReorderService)
      .reorder(order)
      .subscribe({ next: (r) => (result = r), error: () => (failed = true) });
  const answer = (id: number, stock: number) =>
    http.expectOne(`/api/products/${id}`).flush({ id, stock });

  it('legt alles mit den alten Mengen in den Warenkorb', () => {
    start();
    answer(1, 10);
    answer(2, 10);
    expect(result).toEqual({ added: 5, problems: [] });
    expect(cart.quantityOf(1)).toBe(3);
    expect(cart.quantityOf(2)).toBe(2);
  });

  it('nimmt höchstens, was noch da ist, und sagt es', () => {
    cart.add(1, 1); // liegt schon im Warenkorb und zählt zum Bestand
    start();
    answer(1, 2);
    answer(2, 0);
    expect(cart.quantityOf(1)).toBe(2);
    expect(cart.quantityOf(2)).toBe(0);
    expect(result?.added).toBe(1);
    expect(result?.problems).toEqual([
      'Whey: nur 1 von 3 dazugelegt, mehr ist nicht verfügbar.',
      'Gel: gerade ausverkauft.',
    ]);
  });

  it('gelöschtes Produkt: der Rest kommt trotzdem in den Warenkorb', () => {
    start();
    http
      .expectOne('/api/products/1')
      .flush({ detail: 'weg' }, { status: 404, statusText: 'Not Found' });
    answer(2, 10);
    expect(result).toEqual({ added: 2, problems: ['Whey: gibt es nicht mehr.'] });
  });

  it('Backend nicht erreichbar: Fehler, und der Warenkorb bleibt unverändert', () => {
    start();
    answer(2, 10);
    http.expectOne('/api/products/1').flush(null, { status: 503, statusText: 'Unavailable' });
    expect(failed).toBe(true);
    expect(cart.count()).toBe(0);
  });
});
