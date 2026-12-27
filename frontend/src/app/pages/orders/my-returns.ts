import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ProductReturn } from '../../api/models';
import { RETURN_PAGE_SIZE, ReturnService } from '../../api/return.service';
import { userMessage } from '../../shared/errors';
import { pageFromUrl } from '../../shared/order-status';
import { Pager } from '../../shared/pager';
import { ReturnCard } from '../../shared/return-card';

/** /retouren?seite=… – alle eigenen Retouren mit Stand (Sprint 3, F1: jederzeit sehen, wie weit sie ist). */
@Component({
  selector: 'app-my-returns',
  imports: [RouterLink, MatButtonModule, MatProgressSpinnerModule, Pager, ReturnCard],
  template: `
    <h1>Meine Retouren</h1>
    @if (loading()) {
      <div class="state-message"><mat-spinner diameter="36" /></div>
    } @else if (error(); as message) {
      <div class="state-message error" role="alert">
        <p>{{ message }}</p>
        <button mat-flat-button type="button" (click)="load()">Erneut versuchen</button>
      </div>
    } @else if (returns().length === 0) {
      <div class="state-message">
        <p>Du hast noch nichts zurückgeschickt.</p>
        <p class="hint">
          Retouren meldest du in einer zugestellten Bestellung an, unter
          <a routerLink="/bestellungen">Meine Bestellungen</a>.
        </p>
      </div>
    } @else {
      <div class="list">
        @for (r of returns(); track r.id) {
          <app-return-card [productReturn]="r" />
        }
      </div>
      <app-pager [page]="page()" [totalItems]="total()" [size]="pageSize" (go)="go($event)" />
    }
  `,
  styles: `
    .list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
  `,
})
export class MyReturnsPage {
  private readonly service = inject(ReturnService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly pageSize = RETURN_PAGE_SIZE;
  protected readonly page = signal(0);
  protected readonly total = signal(0);

  protected readonly returns = signal<ProductReturn[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Die Seite steht in der URL, damit ein Link genau diese Seite zeigt (0013).
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.page.set(pageFromUrl(params.get('seite')));
      this.load();
    });
  }

  protected go(page: number): void {
    this.router.navigate([], { queryParams: { seite: page > 0 ? page + 1 : null } });
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.list({ page: this.page() }).subscribe({
      next: (result) => {
        this.returns.set(result.items);
        this.total.set(result.totalItems);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(userMessage(error));
      },
    });
  }
}
