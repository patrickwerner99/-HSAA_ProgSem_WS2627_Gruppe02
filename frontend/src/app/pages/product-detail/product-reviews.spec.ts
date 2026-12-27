import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeDe from '@angular/common/locales/de';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../api/auth.service';
import { MyReview } from '../../api/models';
import { ProductReviews } from './product-reviews';

registerLocaleData(localeDe);

const list = (average: number | null, ...stars: number[]) => ({
  average,
  reviews: {
    items: stars.map((value, index) => ({
      id: index + 1,
      author: 'Lena M.',
      stars: value,
      text: `Text ${index + 1}`,
      writtenAt: '2026-12-20T10:00:00Z',
    })),
    page: 0,
    size: 5,
    totalItems: stars.length,
    last: true,
  },
});

/** Sprint 4, K1: Bewertungen auf der Produktseite. */
describe('ProductReviews', () => {
  let fixture: ComponentFixture<ProductReviews>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const text = () => page().textContent ?? '';

  async function open(mine: MyReview | null, reviews = list(null)): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [ProductReviews],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'de-DE' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    if (mine) {
      TestBed.inject(AuthService).updateUser({
        id: 5,
        email: 'lena@example.de',
        name: 'Lena',
        role: 'CUSTOMER',
      });
    }
    fixture = TestBed.createComponent(ProductReviews);
    fixture.componentRef.setInput('productId', 7);
    fixture.detectChanges();
    http.expectOne('/api/products/7/reviews?page=0').flush(reviews);
    if (mine) {
      http.expectOne('/api/products/7/reviews/mine').flush(mine);
    }
    await fixture.whenStable();
  }

  const none: MyReview = { allowed: false, stars: null, text: null, hidden: false };
  const save = () => page().querySelector<HTMLButtonElement>('button[type=submit]')!.click();

  it('zeigt Gästen Durchschnitt und Texte, aber kein Formular', async () => {
    await open(null, list(4.5, 5, 4));
    expect(text()).toContain('4,5 von 5');
    expect(text()).toContain('2 Bewertungen');
    expect(text()).toContain('Lena M.');
    expect(text()).toContain('Melde dich an');
    expect(page().querySelector('form')).toBeNull();
  });

  it('ohne Kauf kein Formular, sondern die Erklärung', async () => {
    await open(none);
    expect(text()).toContain('Noch keine Bewertungen.');
    expect(text()).toContain('sobald du es bei uns gekauft und erhalten hast');
    expect(page().querySelector('form')).toBeNull();
  });

  it('Käufer: Sterne wählen, Text schreiben, speichern', async () => {
    await open({ ...none, allowed: true });
    page().querySelectorAll<HTMLInputElement>('input[type=radio]')[3].click();
    const field = page().querySelector('textarea')!;
    field.value = 'Löst sich gut';
    field.dispatchEvent(new Event('input'));
    save();
    const request = http.expectOne('/api/products/7/reviews/mine');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ stars: 4, text: 'Löst sich gut' });
    request.flush({ allowed: true, stars: 4, text: 'Löst sich gut', hidden: false });
    http.expectOne('/api/products/7/reviews?page=0').flush(list(4, 4));
    await fixture.whenStable();
    expect(text()).toContain('4,0 von 5');
    expect(text()).toContain('Deine Bewertung ändern');
  });

  it('ohne Sterne wird nichts gesendet', async () => {
    await open({ ...none, allowed: true });
    save();
    await fixture.whenStable();
    expect(text()).toContain('Bitte wähle 1 bis 5 Sterne.');
    http.verify();
  });

  it('ausgeblendete eigene Bewertung lässt sich nicht ändern', async () => {
    await open({ allowed: true, stars: 1, text: 'x', hidden: true });
    expect(text()).toContain('vom Shop ausgeblendet');
    expect(page().querySelector('form')).toBeNull();
  });
});
