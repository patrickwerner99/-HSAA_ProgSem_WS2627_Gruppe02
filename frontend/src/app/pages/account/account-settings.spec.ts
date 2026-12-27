import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../api/auth.service';
import { AccountSettingsPage } from './account-settings';

/** Alle Tests klicken auf die Knöpfe, statt die Methoden direkt aufzurufen (Lehre aus Review 3). */
describe('AccountSettingsPage', () => {
  let fixture: ComponentFixture<AccountSettingsPage>;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountSettingsPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).updateUser({
      id: 5,
      email: 'lena@example.de',
      name: 'Lena',
      role: 'CUSTOMER',
    });
    fixture = TestBed.createComponent(AccountSettingsPage);
    page = fixture.nativeElement;
    http.expectOne('/api/account/addresses').flush([]);
    await fixture.whenStable();
  });

  function click(label: string) {
    const button = [...page.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === label,
    );
    button!.click();
  }

  function type(selector: string, value: string) {
    const field = page.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }

  it('schickt die neue Adresse beim Klick auf „Adresse speichern“ ans Backend', async () => {
    click('Neue Adresse');
    await fixture.whenStable();
    type('.address-editor [formControlName=name]', 'Lena Muster');
    type('.address-editor [formControlName=street]', 'Beethovenstraße 1');
    type('.address-editor [formControlName=postalCode]', '73430');
    type('.address-editor [formControlName=city]', 'Aalen');
    click('Adresse speichern');

    const request = http.expectOne('/api/account/addresses');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      label: null,
      name: 'Lena Muster',
      street: 'Beethovenstraße 1',
      postalCode: '73430',
      city: 'Aalen',
      standard: true,
    });
  });

  it('zeigt Fehler am Feld, wenn die Adresse unvollständig ist', async () => {
    click('Neue Adresse');
    await fixture.whenStable();
    click('Adresse speichern');
    await fixture.whenStable();

    http.expectNone('/api/account/addresses');
    expect(page.textContent).toContain('Bitte gib Straße und Hausnummer an.');
  });

  it('fragt vor dem Löschen des Kontos nach dem Passwort', async () => {
    click('Konto löschen');
    await fixture.whenStable();

    http.expectNone('/api/account');
    expect(page.textContent).toContain('Bitte gib dein Passwort ein.');
  });
});
