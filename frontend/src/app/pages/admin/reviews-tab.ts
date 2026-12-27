import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminReview, ReviewStatus } from '../../api/models';
import { REVIEW_PAGE_SIZE, ReviewService } from '../../api/review.service';
import { userMessage } from '../../shared/errors';
import { NotifyService } from '../../shared/notify.service';
import { pageFromUrl } from '../../shared/order-status';
import { Pager } from '../../shared/pager';
import { Stars } from '../../shared/stars';

const LABELS: Record<ReviewStatus, string> = {
  NEW: 'Neu',
  APPROVED: 'Geprüft',
  HIDDEN: 'Ausgeblendet',
};

/** ?status=alle → alle, ?status=HIDDEN → dieser Status, sonst (auch Unsinn) die neuen. */
function filterFromUrl(value: string | null): ReviewStatus | null {
  if (value === 'alle') {
    return null;
  }
  return value != null && value in LABELS ? (value as ReviewStatus) : 'NEW';
}

/**
 * Reiter "Bewertungen" (Sprint 4, K2, docs/anforderungen/0033): neue Bewertungen finden, als geprüft
 * markieren oder ausblenden. Filter und Seite stehen in der URL, wie bei den Retouren.
 */
@Component({
  selector: 'app-reviews-tab',
  imports: [DatePipe, RouterLink, MatButtonModule, Pager, Stars],
  template: `
    <div class="filter" role="group" aria-label="Nach Status filtern">
      @for (option of filters; track option.label) {
        <button
          type="button"
          class="pill"
          [class.selected]="status() === option.value"
          [attr.aria-pressed]="status() === option.value"
          (click)="setFilter(option.value)"
        >
          {{ option.label }}
        </button>
      }
    </div>

    @if (error(); as message) {
      <p class="form-error" role="alert">{{ message }}</p>
    }

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Produkt</th>
            <th scope="col">Bewertung</th>
            <th scope="col">Kunde</th>
            <th scope="col">Status</th>
            <th scope="col"><span class="visually-hidden">Aktionen</span></th>
          </tr>
        </thead>
        <tbody>
          @for (review of reviews(); track review.id) {
            <tr>
              <td class="name">
                <a [routerLink]="['/produkte', review.productId]">{{ review.productName }}</a>
              </td>
              <td class="text"><app-stars [value]="review.stars" /> {{ review.text }}</td>
              <td>{{ review.customerName }}<br />{{ review.writtenAt | date: 'dd.MM.yyyy' }}</td>
              <td>{{ labels[review.status] }}</td>
              <td class="actions">
                @if (review.status === 'NEW') {
                  <button
                    mat-stroked-button
                    type="button"
                    [disabled]="saving()"
                    (click)="setStatus(review, 'APPROVED')"
                  >
                    In Ordnung
                  </button>
                }
                @if (review.status === 'HIDDEN') {
                  <button
                    mat-stroked-button
                    type="button"
                    [disabled]="saving()"
                    (click)="setStatus(review, 'APPROVED')"
                  >
                    Wieder einblenden
                  </button>
                } @else {
                  <button
                    mat-button
                    type="button"
                    class="delete"
                    [disabled]="saving()"
                    (click)="setStatus(review, 'HIDDEN')"
                  >
                    Ausblenden
                  </button>
                }
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="5">
                {{ status() === 'NEW' ? 'Keine neuen Bewertungen.' : 'Keine Bewertungen.' }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <app-pager [page]="page()" [totalItems]="total()" [size]="pageSize" (go)="go($event)" />
  `,
  styleUrl: './admin-table.css',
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
    .text {
      min-width: 14rem;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .form-error {
      color: var(--stock-out);
      font-weight: 600;
    }
  `,
})
export class ReviewsTab {
  private readonly service = inject(ReviewService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly labels = LABELS;
  protected readonly filters: { value: ReviewStatus | null; label: string }[] = [
    { value: 'NEW', label: 'Neu' },
    { value: 'HIDDEN', label: 'Ausgeblendet' },
    { value: null, label: 'Alle' },
  ];
  protected readonly status = signal<ReviewStatus | null>('NEW');
  protected readonly reviews = signal<AdminReview[]>([]);
  protected readonly pageSize = REVIEW_PAGE_SIZE;
  protected readonly page = signal(0);
  protected readonly total = signal(0);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.status.set(filterFromUrl(params.get('status')));
      this.page.set(pageFromUrl(params.get('seite')));
      this.load();
    });
  }

  protected setFilter(status: ReviewStatus | null): void {
    // "Neu" ist die Standardansicht und steht deshalb nicht in der URL.
    this.updateUrl({ status: status === 'NEW' ? null : (status ?? 'alle'), seite: null });
  }

  protected go(page: number): void {
    this.updateUrl({ seite: page > 0 ? page + 1 : null });
  }

  protected setStatus(review: AdminReview, status: ReviewStatus): void {
    this.saving.set(true);
    this.service.changeStatus(review.id, status).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success(
          status === 'HIDDEN' ? 'Bewertung ausgeblendet' : 'Bewertung ist sichtbar und geprüft',
        );
        if (this.reviews().length === 1 && this.page() > 0) {
          this.go(this.page() - 1); // Das war die letzte auf dieser Seite.
        } else {
          this.load();
        }
      },
      error: (error) => {
        this.saving.set(false);
        this.error.set(userMessage(error));
      },
    });
  }

  private updateUrl(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  private load(): void {
    this.error.set(null);
    this.service.list(this.status(), this.page()).subscribe({
      next: (result) => {
        this.reviews.set(result.items);
        this.total.set(result.totalItems);
      },
      error: (error) => this.error.set(userMessage(error)),
    });
  }
}
