import { CurrencyPipe, DatePipe, DecimalPipe, Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../api/auth.service';
import { Nutrition, Product } from '../../api/models';
import { ProductService } from '../../api/product.service';
import { WishlistService } from '../../api/wishlist.service';
import { CartService, MAX_QUANTITY } from '../../shared/cart.service';
import { userMessage } from '../../shared/errors';
import { FallbackImageDirective } from '../../shared/fallback-image.directive';
import { PLACEHOLDER_IMAGE, stockView } from '../../shared/format';
import { formLabel } from '../../shared/product-form';
import { NotifyService } from '../../shared/notify.service';
import { ProductReviews } from './product-reviews';

/** Detailseite /produkte/:id mit Bestand und "In den Warenkorb" (docs/anforderungen/0002, 0008). */
@Component({
  selector: 'app-product-detail',
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatProgressSpinnerModule,
    FallbackImageDirective,
    ProductReviews,
  ],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.css',
})
export class ProductDetailPage {
  private readonly productService = inject(ProductService);
  private readonly title = inject(Title);
  private readonly location = inject(Location);
  private readonly cart = inject(CartService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly wishlist = inject(WishlistService);

  /** Kommt aus der URL /produkte/:id (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly placeholder = PLACEHOLDER_IMAGE;
  protected readonly formLabel = formLabel;
  protected readonly product = signal<Product | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly stock = computed(() => {
    const product = this.product();
    return product ? stockView(product.stockStatus, product.stock) : null;
  });
  protected readonly quantity = signal(1);
  /** Dasselbe Produkt in anderen Packungsgrößen, z. B. 500 g und 2,5 kg (0018). */
  protected readonly otherSizes = signal<Product[]>([]);
  /**
   * Nährwerte (H1) kommen getrennt nach dem Produkt: 'none' = keine vorhanden (Abschnitt fehlt),
   * 'unavailable' = Open Food Facts gerade nicht erreichbar. Die Seite bleibt in jedem Fall nutzbar (H2).
   */
  protected readonly nutrition = signal<Nutrition | 'loading' | 'none' | 'unavailable'>('none');
  /** So viel liegt schon im Warenkorb. */
  protected readonly inCart = computed(() => {
    const product = this.product();
    return product ? this.cart.quantityOf(product.id) : 0;
  });
  /** Mehr als auf Lager (abzüglich Warenkorb) lässt sich nicht hinzufügen (B2). */
  protected readonly maxAddable = computed(() => {
    const product = this.product();
    return product ? Math.max(0, Math.min(product.stock, MAX_QUANTITY) - this.inCart()) : 0;
  });

  /** Steht das Produkt auf meiner Merkliste? (M1) */
  protected readonly remembered = signal(false);
  protected readonly savingWish = signal(false);

  private request?: Subscription;
  private sizesRequest?: Subscription;
  private nutritionRequest?: Subscription;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
    effect(() => {
      const product = this.product();
      this.remembered.set(false);
      if (product && this.auth.loggedIn()) {
        untracked(() => this.loadRemembered(product.id));
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.request?.unsubscribe();
      this.sizesRequest?.unsubscribe();
      this.nutritionRequest?.unsubscribe();
    });
  }

  protected changeQuantity(delta: number): void {
    this.quantity.update((value) => Math.max(1, Math.min(this.maxAddable(), value + delta)));
  }

  protected addToCart(): void {
    const product = this.product();
    const quantity = Math.min(this.quantity(), this.maxAddable());
    if (!product || quantity < 1) {
      return;
    }
    this.cart.add(product.id, quantity);
    this.quantity.set(1);
    this.notify
      .success(`${quantity} × „${product.name}“ im Warenkorb`, 'Zum Warenkorb')
      .onAction()
      .subscribe(() => this.router.navigate(['/warenkorb']));
  }

  /** Merken oder wieder entfernen (M1). Gäste melden sich zuerst an und landen danach wieder hier. */
  protected toggleRemembered(): void {
    const product = this.product();
    if (!product || this.savingWish()) {
      return;
    }
    if (!this.auth.loggedIn()) {
      this.router.navigate(['/anmelden'], { queryParams: { zurueck: `/produkte/${product.id}` } });
      return;
    }
    const remember = !this.remembered();
    this.savingWish.set(true);
    const request = remember ? this.wishlist.add(product.id) : this.wishlist.remove(product.id);
    request.subscribe({
      next: () => {
        this.savingWish.set(false);
        this.remembered.set(remember);
        this.notify.success(remember ? 'Auf deiner Merkliste' : 'Von der Merkliste entfernt');
      },
      error: (error) => {
        this.savingWish.set(false);
        this.notify.error(userMessage(error));
      },
    });
  }

  private loadRemembered(productId: number): void {
    this.wishlist.list().subscribe({
      next: (entries) => {
        if (this.product()?.id === productId) {
          this.remembered.set(entries.some((entry) => entry.product.id === productId));
        }
      },
      error: () => undefined, // Merken geht trotzdem, nur die Anzeige fehlt.
    });
  }

  protected retry(): void {
    this.load(this.id());
  }

  /** Zurück zur Liste mit altem Filter und alter Scroll-Position; ohne Verlauf zur Startseite. */
  protected back(event: Event): void {
    if (window.history.length > 1) {
      event.preventDefault();
      this.location.back();
    }
  }

  private load(rawId: string): void {
    this.request?.unsubscribe();
    this.sizesRequest?.unsubscribe();
    this.nutritionRequest?.unsubscribe();
    this.otherSizes.set([]);
    this.nutrition.set('none');
    this.product.set(null);
    this.notFound.set(false);
    this.loadError.set(null);

    // /produkte/abc → gleiche Meldung wie bei einem unbekannten Produkt, kein technischer Fehler.
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      this.loading.set(false);
      this.notFound.set(true);
      return;
    }

    this.loading.set(true);
    this.request = this.productService.get(id).subscribe({
      next: (product) => {
        this.product.set(product);
        this.loading.set(false);
        this.loadOtherSizes(product);
        this.loadNutrition(product);
        this.title.setTitle(
          `${product.name}${product.size ? ' ' + product.size : ''} | Hyrox-Shop`,
        );
      },
      error: (error) => {
        this.loading.set(false);
        if (error instanceof HttpErrorResponse && (error.status === 404 || error.status === 400)) {
          this.notFound.set(true);
        } else {
          this.loadError.set(userMessage(error));
        }
      },
    });
  }

  /** Nährwerte nur anfragen, wenn es einen Barcode gibt. Fehler betreffen nur diesen Abschnitt. */
  private loadNutrition(product: Product): void {
    if (!product.ean) {
      return;
    }
    this.nutrition.set('loading');
    this.nutritionRequest = this.productService.nutrition(product.id).subscribe({
      next: (values) => this.nutrition.set(values),
      error: (error) =>
        this.nutrition.set(
          error instanceof HttpErrorResponse && error.status === 404 ? 'none' : 'unavailable',
        ),
    });
  }

  /** Andere Größen gleichen Namens laden. Klappt das nicht, fehlt nur der Hinweis, die Seite bleibt nutzbar. */
  private loadOtherSizes(product: Product): void {
    this.sizesRequest = this.productService
      .search({ q: product.name, categoryId: product.categoryId, sort: 'price-asc', size: 50 })
      .subscribe({
        next: (result) =>
          this.otherSizes.set(
            result.items.filter((other) => other.name === product.name && other.id !== product.id),
          ),
        error: () => this.otherSizes.set([]),
      });
  }
}
