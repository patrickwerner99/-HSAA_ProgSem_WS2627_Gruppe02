import { Component, computed, input } from '@angular/core';

/** Sterne-Anzeige, z. B. ★★★★☆. Für Screenreader steht der Wert als Text dabei. */
@Component({
  selector: 'app-stars',
  template: `
    <span role="img" [attr.aria-label]="value() + ' von 5 Sternen'">{{ symbols() }}</span>
  `,
  styles: `
    span {
      color: #8a6400;
      letter-spacing: 0.1em;
    }
  `,
})
export class Stars {
  readonly value = input.required<number>();
  protected readonly symbols = computed(() => {
    const full = Math.round(this.value());
    return '★'.repeat(full) + '☆'.repeat(5 - full);
  });
}
