import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Shipping } from './models';

/** Versandkosten (Sprint 4, J1): lesen dürfen alle, festlegen nur der Admin. */
@Injectable({ providedIn: 'root' })
export class ShippingService {
  private readonly http = inject(HttpClient);

  get(): Observable<Shipping> {
    return this.http.get<Shipping>('/api/shipping');
  }

  change(shipping: Shipping): Observable<Shipping> {
    return this.http.put<Shipping>('/api/shipping', shipping);
  }
}
