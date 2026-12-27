import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../api/auth.service';
import { MyReview, PublicReview } from '../../api/models';
import { ReviewService } from '../../api/review.service';
import { fieldErrors, userMessage } from '../../shared/errors';
import { NotifyService } from '../../shared/notify.service';
import { Stars } from '../../shared/stars';

/**
 * Bewertungen unter dem Produkt (Sprint 4, K1, docs/anforderungen/0032): Durchschnitt und Texte sehen
 * alle, das Formular nur, wer das Produkt erhalten hat. Ob man bewerten darf, sagt das Backend (`allowed`).
 */
@Component({
  selector: 'app-product-reviews',
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, MatButtonModule, Stars],
  template: `
    <h2 id="reviews-title">Bewertungen</h2>

    @if (loadError(); as message) {
      <p class="error" role="alert">
        Die Bewertungen konnten nicht geladen werden. {{ message }}
        <button mat-button type="button" (click)="loadReviews(0)">Erneut versuchen</button>
      </p>
    } @else if (average() !== null) {
      <p class="average">
        <app-stars [value]="average()!" />
        <strong>{{ average() | number: '1.1-1' }} von 5</strong>
        ({{ total() }} {{ total() === 1 ? 'Bewertung' : 'Bewertungen' }})
      </p>
    } @else if (loaded()) {
      <p class="muted">Noch keine Bewertungen.</p>
    }

    @if (!auth.loggedIn()) {
      <p class="muted">
        Schon gekauft?
        <a routerLink="/anmelden" [queryParams]="{ zurueck: '/produkte/' + productId() }"
          >Melde dich an</a
        >, um das Produkt zu bewerten.
      </p>
    } @else if (mine()?.hidden) {
      <p class="muted">Deine Bewertung wurde vom Shop ausgeblendet.</p>
    } @else if (mine()?.allowed) {
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h3>{{ mine()?.stars ? 'Deine Bewertung ändern' : 'Produkt bewerten' }}</h3>
        <fieldset>
          <legend>Sterne</legend>
          @for (value of [1, 2, 3, 4, 5]; track value) {
            <label>
              <input type="radio" formControlName="stars" [value]="value" />
              {{ value }} ★
            </label>
          }
        </fieldset>
        <label class="text">
          Dein Text (optional)
          <textarea formControlName="text" rows="3" maxlength="1000"></textarea>
        </label>
        <p class="muted">Andere sehen deinen Vornamen und den ersten Buchstaben des Nachnamens.</p>
        @if (formError(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
        <button mat-flat-button type="submit" [disabled]="saving()">Bewertung speichern</button>
      </form>
    } @else if (mine() && !auth.isAdmin()) {
      <p class="muted">
        Bewerten kannst du dieses Produkt, sobald du es bei uns gekauft und erhalten hast.
      </p>
    }

    <ul>
      @for (review of reviews(); track review.id) {
        <li>
          <app-stars [value]="review.stars" />
          <strong>{{ review.author }}</strong>
          <span class="muted">{{ review.writtenAt | date: 'dd.MM.yyyy' }}</span>
          @if (review.text) {
            <p>{{ review.text }}</p>
          }
        </li>
      }
    </ul>
    @if (reviews().length < total()) {
      <button mat-stroked-button type="button" (click)="loadReviews(page() + 1)">
        Mehr Bewertungen
      </button>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 44rem;
      margin-top: 2.5rem;
    }
    h2,
    h3 {
      margin: 0 0 0.5rem;
    }
    form {
      margin: 1rem 0;
      padding: 1rem 1.25rem;
      border: 1px solid var(--shop-border);
      border-radius: 1rem;
      background: var(--shop-card);
    }
    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1rem;
      margin: 0 0 0.75rem;
      padding: 0;
      border: 0;
    }
    .text {
      display: block;
    }
    textarea {
      box-sizing: border-box;
      width: 100%;
      margin-top: 0.25rem;
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--shop-muted);
      border-radius: 0.5rem;
      font: inherit;
    }
    ul {
      margin: 1rem 0;
      padding: 0;
      list-style: none;
    }
    li {
      padding: 0.75rem 0;
      border-top: 1px solid var(--shop-border);
    }
    .average strong,
    li strong {
      margin: 0 0.5rem;
    }
    li p {
      margin: 0.35rem 0 0;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .muted {
      color: var(--shop-muted);
    }
    .error {
      color: var(--stock-out);
      font-weight: 600;
    }
  `,
})
export class ProductReviews {
  private readonly service = inject(ReviewService);
  private readonly notify = inject(NotifyService);
  protected readonly auth = inject(AuthService);

  readonly productId = input.required<number>();

  protected readonly average = signal<number | null>(null);
  protected readonly reviews = signal<PublicReview[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(0);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  /** null = nicht angemeldet oder noch nicht geladen */
  protected readonly mine = signal<MyReview | null>(null);

  protected readonly form = new FormGroup({
    stars: new FormControl<number | null>(null, Validators.required),
    text: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(1000)] }),
  });
  protected readonly formError = signal<string | null>(null);
  protected readonly saving = signal(false);

  private readonly userId = computed(() => this.auth.user()?.id);

  constructor() {
    effect(() => {
      this.productId();
      untracked(() => this.loadReviews(0));
    });
    // Eigene Bewertung laden, sobald klar ist, wer angemeldet ist.
    effect(() => {
      const productId = this.productId();
      this.mine.set(null);
      if (this.userId()) {
        untracked(() => this.loadMine(productId));
      }
    });
  }

  /** Seite 0 ersetzt die Liste, jede weitere wird angehängt. */
  protected loadReviews(page: number): void {
    const productId = this.productId();
    this.loadError.set(null);
    this.service.forProduct(productId, page).subscribe({
      next: (result) => {
        if (productId !== this.productId()) {
          return; // Antwort gehört noch zum vorher geöffneten Produkt
        }
        this.average.set(result.average);
        this.total.set(result.reviews.totalItems);
        this.page.set(page);
        this.reviews.update((list) =>
          page === 0 ? result.reviews.items : [...list, ...result.reviews.items],
        );
        this.loaded.set(true);
      },
      error: (error) => this.loadError.set(userMessage(error)),
    });
  }

  protected save(): void {
    const { stars, text } = this.form.getRawValue();
    if (this.saving()) {
      return;
    }
    if (stars === null) {
      this.formError.set('Bitte wähle 1 bis 5 Sterne.');
      return;
    }
    this.saving.set(true);
    this.formError.set(null);
    this.service.write(this.productId(), stars, text).subscribe({
      next: (mine) => {
        this.saving.set(false);
        this.mine.set(mine);
        this.notify.success('Danke für deine Bewertung!');
        this.loadReviews(0);
      },
      error: (error) => {
        this.saving.set(false);
        this.formError.set(fieldErrors(error)[0]?.message ?? userMessage(error));
      },
    });
  }

  private loadMine(productId: number): void {
    this.service.mine(productId).subscribe({
      next: (mine) => {
        if (productId === this.productId()) {
          this.mine.set(mine);
          this.form.reset({ stars: mine.stars, text: mine.text ?? '' });
        }
      },
      error: () => this.mine.set(null), // Dann fehlt nur das Formular, die Seite bleibt nutzbar.
    });
  }
}
