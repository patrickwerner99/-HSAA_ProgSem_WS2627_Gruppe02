import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminReview, MyReview, PageResponse, ProductReviews, ReviewStatus } from './models';

export const REVIEW_PAGE_SIZE = 10;

/** Bewertungen (Sprint 4): lesen alle, schreiben Käufer (K1), prüfen der Admin (K2). */
@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly http = inject(HttpClient);

  forProduct(productId: number, page = 0): Observable<ProductReviews> {
    return this.http.get<ProductReviews>(`/api/products/${productId}/reviews`, {
      params: { page },
    });
  }

  /** Eigene Bewertung, nur angemeldet. */
  mine(productId: number): Observable<MyReview> {
    return this.http.get<MyReview>(`/api/products/${productId}/reviews/mine`);
  }

  write(productId: number, stars: number, text: string): Observable<MyReview> {
    return this.http.put<MyReview>(`/api/products/${productId}/reviews/mine`, { stars, text });
  }

  list(status: ReviewStatus | null, page: number): Observable<PageResponse<AdminReview>> {
    let params = new HttpParams().set('page', page).set('size', REVIEW_PAGE_SIZE);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<PageResponse<AdminReview>>('/api/reviews', { params });
  }

  changeStatus(id: number, status: ReviewStatus): Observable<AdminReview> {
    return this.http.patch<AdminReview>(`/api/reviews/${id}`, { status });
  }
}
