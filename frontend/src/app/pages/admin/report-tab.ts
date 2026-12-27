import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { SalesReport } from '../../api/models';
import { ReportService } from '../../api/report.service';
import { fieldErrors, userMessage } from '../../shared/errors';
import { isoDate } from '../../shared/format';

/** Datum aus der URL, oder der Standardwert, wenn dort nichts Gültiges steht. */
function dateFromUrl(value: string | null, fallback: string): string {
  const valid = value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value));
  return valid ? value : fallback;
}

/**
 * Reiter "Übersicht" (Sprint 4, L1, docs/anforderungen/0034): Umsatz und Anzahl der Bestellungen für
 * einen Zeitraum. Er steht in der URL (/pflege/uebersicht?von=2026-12-01&bis=2026-12-31), Standard ist
 * der laufende Monat.
 */
@Component({
  selector: 'app-report-tab',
  imports: [CurrencyPipe],
  template: `
    <div class="period">
      <label>
        Von
        <input type="date" [value]="from()" (change)="setDate('von', $any($event.target).value)" />
      </label>
      <label>
        Bis
        <input type="date" [value]="to()" (change)="setDate('bis', $any($event.target).value)" />
      </label>
    </div>

    @if (error(); as message) {
      <p class="error" role="alert">{{ message }}</p>
    } @else if (report(); as report) {
      <dl>
        <div>
          <dt>Bestellungen</dt>
          <dd>{{ report.orderCount }}</dd>
        </div>
        <div>
          <dt>Umsatz</dt>
          <dd>{{ report.revenue | currency }}</dd>
        </div>
        <div>
          <dt>Davon erstattet</dt>
          <dd>{{ report.refunded | currency }}</dd>
        </div>
        <div>
          <dt>Bleibt</dt>
          <dd>{{ report.revenue - report.refunded | currency }}</dd>
        </div>
      </dl>
      <p class="hint">
        Beide Tage zählen mit. Umsatz ist, was Kunden bezahlt haben: nach Rabatt und mit Versand.
        Stornierte Bestellungen zählen nicht.
      </p>
    }
  `,
  styles: `
    .period {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      margin: 1.25rem 0;
    }
    input {
      margin-left: 0.4rem;
      padding: 0.4rem 0.6rem;
      border: 1px solid var(--shop-muted);
      border-radius: 0.5rem;
      font: inherit;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
      gap: 1rem;
      margin: 0 0 1rem;
    }
    dl div {
      padding: 1rem;
      border: 1px solid var(--shop-border);
      border-radius: 1rem;
      background: var(--shop-card);
    }
    dt,
    .hint {
      color: var(--shop-muted);
    }
    dd {
      margin: 0.25rem 0 0;
      font-size: 1.6rem;
      font-weight: 800;
    }
    .error {
      color: var(--stock-out);
      font-weight: 600;
    }
  `,
})
export class ReportTab {
  private readonly service = inject(ReportService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly report = signal<SalesReport | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const today = isoDate();
      this.from.set(dateFromUrl(params.get('von'), today.slice(0, 8) + '01'));
      this.to.set(dateFromUrl(params.get('bis'), today));
      this.load();
    });
  }

  protected setDate(name: 'von' | 'bis', value: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [name]: value || null },
      queryParamsHandling: 'merge',
    });
  }

  private load(): void {
    const from = this.from();
    const to = this.to();
    this.service.sales(from, to).subscribe({
      next: (report) => {
        // Bei schnellem Umstellen kann eine ältere Antwort später kommen: nur die aktuelle zeigen.
        if (from === this.from() && to === this.to()) {
          this.error.set(null);
          this.report.set(report);
        }
      },
      error: (error) => this.error.set(fieldErrors(error)[0]?.message ?? userMessage(error)),
    });
  }
}
