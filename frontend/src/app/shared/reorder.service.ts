import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, throwError } from 'rxjs';
import { Order, Product } from '../api/models';
import { ProductService } from '../api/product.service';
import { CartService, MAX_QUANTITY } from './cart.service';

export interface ReorderResult {
  /** So viele Artikel liegen jetzt zusätzlich im Warenkorb. */
  added: number;
  /** Was nicht (vollständig) ging, je Produkt ein Satz. */
  problems: string[];
}

/**
 * Frühere Bestellung noch einmal in den Warenkorb legen (Sprint 4, I2, docs/anforderungen/0030).
 * Es braucht keinen eigenen Endpunkt, weil der Warenkorb im Browser liegt (ADR-0005). Es gelten die
 * heutigen Preise, und es kommt höchstens so viel hinein, wie noch auf Lager ist.
 */
@Injectable({ providedIn: 'root' })
export class ReorderService {
  private readonly products = inject(ProductService);
  private readonly cart = inject(CartService);

  reorder(order: Order): Observable<ReorderResult> {
    const requests = order.lines.map((line) => this.loadProduct(line.productId));
    return forkJoin(requests).pipe(
      map((products) => {
        const result: ReorderResult = { added: 0, problems: [] };
        order.lines.forEach((line, index) => {
          const product = products[index];
          // Was schon im Warenkorb liegt, zählt zum Bestand dazu.
          const free = product
            ? Math.min(product.stock, MAX_QUANTITY) - this.cart.quantityOf(product.id)
            : 0;
          const quantity = Math.max(0, Math.min(line.quantity, free));
          if (quantity > 0) {
            this.cart.add(line.productId, quantity);
            result.added += quantity;
          }
          if (!product) {
            result.problems.push(`${line.productName}: gibt es nicht mehr.`);
          } else if (product.stock === 0) {
            result.problems.push(`${line.productName}: gerade ausverkauft.`);
          } else if (quantity < line.quantity) {
            result.problems.push(
              `${line.productName}: nur ${quantity} von ${line.quantity} dazugelegt, mehr ist nicht verfügbar.`,
            );
          }
        });
        return result;
      }),
    );
  }

  /** 404 = Produkt wurde gelöscht → null; andere Fehler brechen ab, dann bleibt der Warenkorb unverändert. */
  private loadProduct(id: number): Observable<Product | null> {
    return this.products
      .get(id)
      .pipe(
        catchError((error) =>
          error instanceof HttpErrorResponse && error.status === 404
            ? of(null)
            : throwError(() => error),
        ),
      );
  }
}
