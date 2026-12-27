import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { WishlistEntry } from '../../api/models';
import { WishlistService } from '../../api/wishlist.service';
import { CartService, MAX_QUANTITY } from '../../shared/cart.service';
import { userMessage } from '../../shared/errors';
import { FallbackImageDirective } from '../../shared/fallback-image.directive';
import { PLACEHOLDER_IMAGE, stockView } from '../../shared/format';
import { NotifyService } from '../../shared/notify.service';
import { displayName } from '../../shared/product-form';

/**
 * /merkliste – gemerkte Produkte (Sprint 4, M1, docs/anforderungen/0035). Zeigt den heutigen Preis und
 * ob das Produkt seit dem Merken günstiger geworden ist; das rechnet das Backend aus.
 */
@Component({
  selector: 'app-wishlist',
  imports: [
    CurrencyPipe,
    RouterLink,
    MatButtonModule,
    MatProgressSpinnerModule,
    FallbackImageDirective,
  ],
  templateUrl: './wishlist.html',
  styleUrl: './wishlist.css',
})
export class WishlistPage {
  private readonly service = inject(WishlistService);
  private readonly cart = inject(CartService);
  private readonly notify = inject(NotifyService);

  protected readonly placeholder = PLACEHOLDER_IMAGE;
  protected readonly displayName = displayName;
  protected readonly stockView = stockView;
  protected readonly entries = signal<WishlistEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.service.list().subscribe({
      next: (entries) => {
        this.entries.set(entries);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(userMessage(error));
      },
    });
  }

  /** Geht noch eins in den Warenkorb? Nicht, wenn schon der ganze Bestand darin liegt (B2). */
  protected canAdd({ product }: WishlistEntry): boolean {
    return this.cart.quantityOf(product.id) < Math.min(product.stock, MAX_QUANTITY);
  }

  /** Ein Stück in den Warenkorb. Das Produkt bleibt gemerkt, bis der Kunde es entfernt. */
  protected addToCart({ product }: WishlistEntry): void {
    this.cart.add(product.id, 1);
    this.notify.success(`„${product.name}“ im Warenkorb`);
  }

  protected remove({ product }: WishlistEntry): void {
    this.service.remove(product.id).subscribe({
      next: () =>
        this.entries.update((list) => list.filter((entry) => entry.product.id !== product.id)),
      error: (error) => this.notify.error(userMessage(error)),
    });
  }
}
