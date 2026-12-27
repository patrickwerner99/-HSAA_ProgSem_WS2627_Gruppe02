import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { WishlistEntry } from './models';

/** Die eigene Merkliste (Sprint 4, M1), nur angemeldet. */
@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly http = inject(HttpClient);

  list(): Observable<WishlistEntry[]> {
    return this.http.get<WishlistEntry[]>('/api/wishlist');
  }

  add(productId: number): Observable<void> {
    return this.http.put<void>(`/api/wishlist/${productId}`, null);
  }

  remove(productId: number): Observable<void> {
    return this.http.delete<void>(`/api/wishlist/${productId}`);
  }
}
