import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ShippingService } from '../../api/shipping.service';
import { fieldErrors, userMessage } from '../../shared/errors';
import { parsePrice, priceForInput } from '../../shared/format';
import { NotifyService } from '../../shared/notify.service';

/** Betrag ab 0 wie "4,90". 0 ist hier erlaubt: Versand immer kostenlos. */
function amount(max: number) {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = parsePrice(control.value);
    return value === null || value > max ? { amount: true } : null;
  };
}

/** Reiter "Versand" (Sprint 4, J1, docs/anforderungen/0031): Kosten und Grenze für kostenlosen Versand. */
@Component({
  selector: 'app-shipping-tab',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    @if (loadError(); as message) {
      <p class="error" role="alert">
        {{ message }} <button mat-button type="button" (click)="load()">Erneut versuchen</button>
      </p>
    } @else if (loaded()) {
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2>Versandkosten</h2>
        <mat-form-field appearance="outline">
          <mat-label>Versandkosten pro Bestellung (€)</mat-label>
          <input matInput formControlName="cost" inputmode="decimal" />
          <mat-error>Betrag von 0 bis 100 €, z. B. 4,90.</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Kostenlos ab Bestellwert (€)</mat-label>
          <input matInput formControlName="freeFrom" inputmode="decimal" />
          <mat-error>Betrag von 0 bis 9.999,99 €, z. B. 50,00.</mat-error>
        </mat-form-field>
        <p class="hint">
          Es zählt der Warenwert nach Abzug eines Rabattcodes. Änderungen gelten für neue
          Bestellungen, bestehende behalten ihre Versandkosten.
        </p>
        @if (formError(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
        <button mat-flat-button type="submit" [disabled]="saving()">Speichern</button>
      </form>
    }
  `,
  styles: `
    form {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      max-width: 28rem;
      margin-top: 1.25rem;
    }
    h2 {
      margin: 0 0 1rem;
      font-size: 1.15rem;
    }
    mat-form-field {
      width: 100%;
    }
    .hint {
      margin: 0 0 1rem;
      color: var(--shop-muted);
    }
    .error {
      color: var(--stock-out);
      font-weight: 600;
    }
  `,
})
export class ShippingTab {
  private readonly service = inject(ShippingService);
  private readonly notify = inject(NotifyService);

  protected readonly form = new FormGroup({
    cost: new FormControl('', { nonNullable: true, validators: [amount(100)] }),
    freeFrom: new FormControl('', { nonNullable: true, validators: [amount(9999.99)] }),
  });
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly saving = signal(false);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.service.get().subscribe({
      next: (shipping) => {
        this.form.setValue({
          cost: priceForInput(shipping.cost),
          freeFrom: priceForInput(shipping.freeFrom),
        });
        this.loaded.set(true);
      },
      error: (error) => this.loadError.set(userMessage(error)),
    });
  }

  protected save(): void {
    const cost = parsePrice(this.form.controls.cost.value);
    const freeFrom = parsePrice(this.form.controls.freeFrom.value);
    if (this.form.invalid || cost === null || freeFrom === null || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set(null);
    this.service.change({ cost, freeFrom }).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success('Versandkosten gespeichert');
      },
      error: (error) => {
        this.saving.set(false);
        this.formError.set(fieldErrors(error)[0]?.message ?? userMessage(error));
      },
    });
  }
}
