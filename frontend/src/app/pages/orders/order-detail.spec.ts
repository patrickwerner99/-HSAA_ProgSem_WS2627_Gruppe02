import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeDe from '@angular/common/locales/de';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Order } from '../../api/models';
import { OrderDetailPage } from './order-detail';

registerLocaleData(localeDe);

const order: Order = {
  id: 42,
  createdAt: '2026-12-20T10:00:00Z',
  updatedAt: '2026-12-20T10:00:00Z',
  status: 'PROCESSING',
  total: 32.8,
  itemCount: 1,
  customer: { id: 5, name: 'Lena', email: 'lena@example.de' },
  deliveryAddress: null,
  lines: [{ productId: 1, productName: 'EAA', unitPrice: 27.9, quantity: 1, lineTotal: 27.9 }],
  allowedNextStatuses: ['CANCELLED'],
  subtotal: 27.9,
  discountCode: null,
  discountPercent: null,
  discountAmount: null,
  shippingCost: 4.9,
};

describe('OrderDetailPage', () => {
  let fixture: ComponentFixture<OrderDetailPage>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const text = () => page().textContent ?? '';
  const button = (label: string) =>
    [...page().querySelectorAll('button')].find((b) => b.textContent?.trim() === label);

  async function open(value: Order): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [OrderDetailPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'de-DE' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OrderDetailPage);
    fixture.componentRef.setInput('id', '42');
    fixture.detectChanges();
    http.expectOne('/api/orders/42').flush(value);
    await fixture.whenStable();
  }

  it('lädt die Bestellung genau einmal (vorher lud sich die Seite endlos neu)', async () => {
    await open(order);
    http.expectNone('/api/orders/42');
  });

  it('zeigt Versandkosten und den Storno-Knopf auch in Bearbeitung', async () => {
    await open(order);
    expect(text()).toMatch(/Versand\s*4,90\s€/);
    expect(button('Bestellung stornieren')).toBeDefined();
  });

  it('nach dem Versand kein Storno-Knopf mehr', async () => {
    await open({ ...order, status: 'SHIPPED', allowedNextStatuses: [] });
    expect(button('Bestellung stornieren')).toBeUndefined();
  });

  it('„Nochmal bestellen“ legt die Artikel in den Warenkorb und sagt es', async () => {
    localStorage.clear();
    await open(order);
    button('Nochmal bestellen')!.click();
    http.expectOne('/api/products/1').flush({ id: 1, stock: 5 });
    await fixture.whenStable();
    expect(text()).toContain('1 Artikel in den Warenkorb gelegt');
  });
});
