import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { ItemCondition, ProductReturn, ReturnStatus } from '../../api/models';
import { RETURN_PAGE_SIZE, ReturnService } from '../../api/return.service';
import { fieldErrors, userMessage } from '../../shared/errors';
import { NotifyService } from '../../shared/notify.service';
import { pageFromUrl } from '../../shared/order-status';
import { Pager } from '../../shared/pager';
import { RETURN_STATUS_LABELS, ReturnCard } from '../../shared/return-card';

/** ?status=alle → alle, ?status=RECEIVED → dieser Status, sonst (auch Unsinn) die offenen. */
function filterFromUrl(value: string | null): ReturnStatus | null {
  if (value === 'alle') {
    return null;
  }
  return value != null && value in RETURN_STATUS_LABELS ? (value as ReturnStatus) : 'REQUESTED';
}

/**
 * Reiter "Retouren" der Pflegeseite (Sprint 3, F2, docs/anforderungen/0026). Ablauf:
 * Ware prüfen (je Position originalverschlossen/geöffnet) → "Eingegangen" → "Erstattet" (dabei kommen
 * originalverschlossene Teile als reduzierte Ware in den Verkauf). Ablehnen geht bis zur Erstattung.
 * Filter und Seite stehen in der URL (/pflege/retouren?status=RECEIVED&seite=2), siehe 0013.
 */
@Component({
  selector: 'app-returns-tab',
  imports: [FormsModule, MatButtonModule, Pager, ReturnCard],
  template: `
    <div class="filter" role="group" aria-label="Nach Status filtern">
      @for (option of filters; track option.label) {
        <button
          type="button"
          class="pill"
          [class.selected]="status() === option.value"
          (click)="setFilter(option.value)"
        >
          {{ option.label }}
        </button>
      }
    </div>

    @if (error(); as message) {
      <p class="form-error" role="alert">{{ message }}</p>
    }

    <div class="list">
      @for (r of returns(); track r.id) {
        <app-return-card [productReturn]="r" [showCustomer]="true">
          @if (r.allowedNextStatuses.length > 0) {
            <div class="admin-actions">
              @if (r.status === 'REQUESTED') {
                <p><strong>Ware prüfen:</strong></p>
                @for (line of r.lines; track line.productId) {
                  <label class="condition">
                    {{ line.productName }}:
                    <select
                      [ngModel]="conditionOf(r.id, line.productId)"
                      (ngModelChange)="setCondition(r.id, line.productId, $event)"
                    >
                      <option value="UNUSED">
                        originalverschlossen, Siegel intakt → nach Erstattung wieder verkaufen
                      </option>
                      <option value="USED">geöffnet / beschädigt → nicht wieder verkaufen</option>
                    </select>
                  </label>
                }
              }
              <label class="note">
                Notiz für den Kunden (optional)
                <input [ngModel]="notes()[r.id] ?? ''" (ngModelChange)="setNote(r.id, $event)" />
              </label>
              <div class="buttons">
                @for (next of r.allowedNextStatuses; track next) {
                  <button
                    mat-stroked-button
                    type="button"
                    [class.danger]="next === 'REJECTED'"
                    [disabled]="saving()"
                    (click)="update(r, next)"
                  >
                    {{ actionLabel(next) }}
                  </button>
                }
              </div>
            </div>
          }
        </app-return-card>
      } @empty {
        <p>Keine Retouren{{ status() ? ' in diesem Status' : '' }}.</p>
      }
    </div>
    <app-pager [page]="page()" [totalItems]="total()" [size]="pageSize" (go)="go($event)" />
  `,
  styles: `
    .filter {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 1rem 0;
    }
    .pill {
      padding: 0.35rem 0.9rem;
      border: 2px solid var(--shop-dark);
      border-radius: 999px;
      background: transparent;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .pill.selected {
      background: var(--shop-dark);
      color: #fff;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .admin-actions {
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px dashed var(--shop-border);
    }
    .condition,
    .note {
      display: block;
      margin: 0.35rem 0;
    }
    .condition select,
    .note input {
      margin-left: 0.5rem;
      padding: 0.25rem 0.5rem;
      font: inherit;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }
    .danger {
      color: var(--stock-out);
    }
    .form-error {
      color: var(--stock-out);
      font-weight: 600;
    }
  `,
})
export class ReturnsTab {
  private readonly service = inject(ReturnService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly filters: { value: ReturnStatus | null; label: string }[] = [
    { value: 'REQUESTED', label: 'Offen' },
    { value: 'RECEIVED', label: 'Zu erstatten' },
    { value: null, label: 'Alle' },
  ];
  protected readonly status = signal<ReturnStatus | null>('REQUESTED');
  protected readonly returns = signal<ProductReturn[]>([]);
  protected readonly pageSize = RETURN_PAGE_SIZE;
  protected readonly page = signal(0);
  protected readonly total = signal(0);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);
  /** Zustand je Retoure und Produkt; Standard "originalverschlossen". */
  private readonly conditions = signal<Record<string, ItemCondition>>({});
  protected readonly notes = signal<Record<number, string>>({});

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.status.set(filterFromUrl(params.get('status')));
      this.page.set(pageFromUrl(params.get('seite')));
      this.load();
    });
  }

  protected setFilter(status: ReturnStatus | null): void {
    // "Offen" ist die Standardansicht und steht deshalb nicht in der URL.
    this.updateUrl({ status: status === 'REQUESTED' ? null : (status ?? 'alle'), seite: null });
  }

  protected go(page: number): void {
    this.updateUrl({ seite: page > 0 ? page + 1 : null });
  }

  private updateUrl(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  protected conditionOf(returnId: number, productId: number): ItemCondition {
    return this.conditions()[`${returnId}-${productId}`] ?? 'UNUSED';
  }

  protected setCondition(returnId: number, productId: number, condition: ItemCondition): void {
    this.conditions.update((c) => ({ ...c, [`${returnId}-${productId}`]: condition }));
  }

  protected setNote(returnId: number, note: string): void {
    this.notes.update((n) => ({ ...n, [returnId]: note }));
  }

  protected actionLabel(next: ReturnStatus): string {
    switch (next) {
      case 'RECEIVED':
        return 'Eingegangen und geprüft';
      case 'REFUNDED':
        return 'Erstattung abschließen';
      default:
        return RETURN_STATUS_LABELS[next] === 'Abgelehnt' ? 'Ablehnen' : RETURN_STATUS_LABELS[next];
    }
  }

  protected update(r: ProductReturn, next: ReturnStatus): void {
    this.saving.set(true);
    this.error.set(null);
    this.service
      .update(r.id, {
        status: next,
        note: this.notes()[r.id] || undefined,
        ...(next === 'RECEIVED'
          ? {
              conditions: r.lines.map((line) => ({
                productId: line.productId,
                condition: this.conditionOf(r.id, line.productId),
              })),
            }
          : {}),
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.notify.success(`Retoure #${updated.id}: ${RETURN_STATUS_LABELS[updated.status]}`);
          this.load();
        },
        error: (error) => {
          this.saving.set(false);
          this.error.set(fieldErrors(error)[0]?.message ?? userMessage(error));
        },
      });
  }

  private load(): void {
    this.service.list({ status: this.status(), page: this.page() }).subscribe({
      next: (result) => {
        this.returns.set(result.items);
        this.total.set(result.totalItems);
      },
      error: (error) => this.error.set(userMessage(error)),
    });
  }
}
