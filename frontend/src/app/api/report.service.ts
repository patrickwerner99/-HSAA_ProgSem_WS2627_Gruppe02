import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SalesReport } from './models';

/** Auswertung für den Betreiber (Sprint 4, L1), nur Admin. Datum als yyyy-MM-dd, beide Tage zählen mit. */
@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);

  sales(from: string, to: string): Observable<SalesReport> {
    return this.http.get<SalesReport>('/api/reports/sales', { params: { from, to } });
  }
}
