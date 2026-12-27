import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Observable, map, merge, of, switchMap, tap } from 'rxjs';
import { Category, Product, ProductForm, ProductInput } from '../../api/models';
import { ProductService } from '../../api/product.service';
import { fieldErrors, userMessage } from '../../shared/errors';
import { FallbackImageDirective } from '../../shared/fallback-image.directive';
import { IMAGE_URL_PATTERN, parsePrice, parseStock, priceForInput } from '../../shared/format';
import { NotifyService } from '../../shared/notify.service';
import { PRODUCT_FORMS } from '../../shared/product-form';
import { messageFor, notBlank, priceValidator, stockValidator } from './validators';

/** Gleiche Grenzen wie im Backend (ImageStorage.java). */
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Prüft eine ausgewählte Bilddatei schon im Browser, damit der Admin sofort Bescheid weiß. */
export function imageFileProblem(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) {
    return 'Bitte ein Bild im Format PNG, JPG, WebP oder GIF auswählen.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Das Bild ist zu groß. Erlaubt sind höchstens 5 MB.';
  }
  return null;
}

/** Feldnamen der Sale-API (SaleRequest.java) → Felder im Formular. */
const SALE_FIELDS: Record<string, string> = { from: 'saleFrom', until: 'saleUntil' };

/** Datum + Uhrzeit fürs Eingabefeld: "2026-12-01T18:00:00" → "2026-12-01T18:00". */
function forDateTimeInput(value: string | null | undefined): string {
  return value?.slice(0, 16) ?? '';
}

/**
 * Prüft Sale-Preis, Beginn und Ende zusammen (0023): entweder alle drei oder keins, Sale-Preis unter dem
 * normalen Preis, Ende nach dem Beginn. Hängt an jedem der drei Felder, damit die Meldung am richtigen
 * Feld steht. Gleiche Regeln wie im Backend (ProductService.startSale).
 */
export function saleProblem(
  field: 'salePrice' | 'saleFrom' | 'saleUntil',
): (control: AbstractControl) => ValidationErrors | null {
  return (control) => {
    const group = control.parent?.getRawValue();
    if (!group || !(group.salePrice || group.saleFrom || group.saleUntil)) {
      return null; // kein Sale gewünscht
    }
    if (!control.value) {
      return { saleRequired: true };
    }
    if (field === 'salePrice') {
      const sale = parsePrice(group.salePrice);
      const regular = parsePrice(group.price);
      return sale !== null && regular !== null && sale >= regular ? { saleTooHigh: true } : null;
    }
    if (field === 'saleUntil' && group.saleFrom && group.saleUntil <= group.saleFrom) {
      return { saleOrder: true };
    }
    return null;
  };
}

export interface ProductFormData {
  /** null = neues Produkt anlegen */
  product: Product | null;
  categories: Category[];
}

/**
 * Formular zum Anlegen und zum Ändern des ganzen Produkts (POST bzw. PUT).
 * Fehler erscheinen unter dem Feld, sobald man es verlässt; Fehler vom Backend landen
 * am passenden Feld. Bei einem Fehler bleibt der Dialog offen und die Eingaben bleiben erhalten.
 */
@Component({
  selector: 'app-product-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    FallbackImageDirective,
  ],
  templateUrl: './product-form-dialog.html',
  styleUrl: './form-dialog.css',
})
export class ProductFormDialog {
  private readonly productService = inject(ProductService);
  private readonly notify = inject(NotifyService);
  private readonly dialogRef = inject<MatDialogRef<ProductFormDialog, Product>>(MatDialogRef);
  protected readonly data = inject<ProductFormData>(MAT_DIALOG_DATA);

  protected readonly isNew = this.data.product === null;
  /**
   * Das Produkt, wie es im Shop gespeichert ist. Wird nach dem Anlegen gesetzt: Scheitert danach der Sale,
   * ändert der nächste Klick auf „Speichern“ dieses Produkt, statt ein zweites anzulegen.
   */
  private savedProduct = this.data.product;
  /** Retourenware ist dauerhaft reduziert (F2), ihren Sale verwaltet der Shop selbst. */
  protected readonly returnedGoods = this.data.product?.returnedGoods ?? false;
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly messageFor = messageFor;
  protected readonly formOptions = PRODUCT_FORMS;

  /** Ausgewählte Bilddatei; wird nach dem Speichern des Produkts hochgeladen (D1). */
  protected readonly file = signal<File | null>(null);
  protected readonly fileError = signal<string | null>(null);
  private readonly filePreview = signal<string | null>(null);

  protected readonly form = new FormGroup({
    name: new FormControl(this.data.product?.name ?? '', {
      nonNullable: true,
      validators: [
        Validators.required,
        notBlank,
        Validators.minLength(2),
        Validators.maxLength(100),
      ],
    }),
    categoryId: new FormControl<number | null>(this.data.product?.categoryId ?? null, {
      validators: [Validators.required],
    }),
    form: new FormControl<ProductForm | null>(this.data.product?.form ?? null, {
      validators: [Validators.required],
    }),
    size: new FormControl(this.data.product?.size ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(30)],
    }),
    ean: new FormControl(this.data.product?.ean ?? '', {
      nonNullable: true,
      validators: [Validators.pattern(/^(\d{8}|\d{12,14})?$/)],
    }),
    // Normaler Preis, nicht `price`: Das wäre im Sale der reduzierte Preis.
    price: new FormControl(this.data.product ? priceForInput(this.data.product.regularPrice) : '', {
      nonNullable: true,
      validators: [Validators.required, priceValidator],
    }),
    stock: new FormControl(this.data.product ? String(this.data.product.stock) : '', {
      nonNullable: true,
      validators: [Validators.required, stockValidator],
    }),
    description: new FormControl(this.data.product?.description ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
    // Sale (G1): Preis und Zeitraum mit Uhrzeit. Alle drei leer = kein Sale.
    salePrice: new FormControl(
      this.data.product?.salePrice != null ? priceForInput(this.data.product.salePrice) : '',
      { nonNullable: true, validators: [priceValidator, saleProblem('salePrice')] },
    ),
    saleFrom: new FormControl(forDateTimeInput(this.data.product?.saleFrom), {
      nonNullable: true,
      validators: [saleProblem('saleFrom')],
    }),
    saleUntil: new FormControl(forDateTimeInput(this.data.product?.saleUntil), {
      nonNullable: true,
      validators: [saleProblem('saleUntil')],
    }),
    imageUrl: new FormControl(this.data.product?.imageUrl ?? '', {
      nonNullable: true,
      validators: [Validators.pattern(IMAGE_URL_PATTERN), Validators.maxLength(500)],
    }),
  });

  /** Vorschau, sobald eine gültige Bild-Adresse eingetragen ist. */
  protected readonly preview = toSignal(
    this.form.controls.imageUrl.valueChanges.pipe(map((url) => this.previewUrl(url))),
    { initialValue: this.previewUrl(this.form.controls.imageUrl.value) },
  );

  /** Vorschau: neu gewählte Datei vor der eingetragenen Adresse. */
  protected readonly shownImage = computed(() => this.filePreview() ?? this.preview());

  constructor() {
    const { price, salePrice, saleFrom, saleUntil } = this.form.controls;
    if (this.returnedGoods) {
      [salePrice, saleFrom, saleUntil].forEach((control) => control.disable());
    }
    // Ändert sich eins dieser Felder, können die anderen gültig oder ungültig werden.
    merge(
      price.valueChanges,
      salePrice.valueChanges,
      saleFrom.valueChanges,
      saleUntil.valueChanges,
    ).subscribe(() =>
      [salePrice, saleFrom, saleUntil]
        .filter((control) => control.enabled)
        .forEach((control) => control.updateValueAndValidity({ emitEvent: false })),
    );

    inject(DestroyRef).onDestroy(() => this.revokePreview());
  }

  protected chooseFile(input: HTMLInputElement): void {
    const chosen = input.files?.[0] ?? null;
    input.value = ''; // gleiche Datei nochmal wählen soll auch funktionieren
    if (!chosen) {
      return;
    }
    const problem = imageFileProblem(chosen);
    this.fileError.set(problem);
    if (problem) {
      return;
    }
    this.revokePreview();
    this.file.set(chosen);
    this.filePreview.set(URL.createObjectURL(chosen));
  }

  /** Bild weg: gewählte Datei verwerfen und Adresse leeren → Platzhalter (D3). */
  protected removeImage(): void {
    this.revokePreview();
    this.file.set(null);
    this.fileError.set(null);
    this.form.controls.imageUrl.setValue('');
  }

  private revokePreview(): void {
    const url = this.filePreview();
    if (url) {
      URL.revokeObjectURL(url);
    }
    this.filePreview.set(null);
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formError.set('Bitte prüfe die markierten Felder.');
      return;
    }
    const value = this.form.getRawValue();
    const input: ProductInput = {
      name: value.name.trim(),
      categoryId: value.categoryId!,
      form: value.form!,
      size: value.size.trim() || null,
      ean: value.ean.trim() || null,
      price: parsePrice(value.price)!,
      stock: parseStock(value.stock)!,
      description: value.description.trim() || null,
      imageUrl: value.imageUrl.trim() || null,
    };

    const product = this.savedProduct;
    const request$: Observable<Product> = product
      ? this.productService.replace(product.id, input)
      : this.productService.create(input);

    this.saving.set(true);
    this.formError.set(null);
    this.dialogRef.disableClose = true;

    request$
      .pipe(
        tap((saved) => (this.savedProduct = saved)),
        switchMap((saved) => this.saveSale(saved, value)),
      )
      .subscribe({
        next: (saved) => {
          const file = this.file();
          if (file) {
            // Erst jetzt gibt es eine Produkt-ID, also das Bild danach hochladen.
            this.uploadAndClose(saved, file);
          } else {
            this.notify.success('Produkt gespeichert');
            this.dialogRef.close(saved);
          }
        },
        error: (error) => {
          this.saving.set(false);
          this.dialogRef.disableClose = false;
          const errors = fieldErrors(error);
          for (const { field, message } of errors) {
            const control = this.form.get(SALE_FIELDS[field] ?? field);
            control?.setErrors({ server: message });
            control?.markAsTouched();
          }
          this.formError.set(
            errors.length > 0
              ? 'Bitte prüfe die markierten Felder.'
              : `Speichern fehlgeschlagen. ${userMessage(error)}`,
          );
        },
      });
  }

  /**
   * Sale nach dem Produkt speichern (G1): Felder ausgefüllt → PUT .../sale, geleert → DELETE .../sale.
   * Unverändert → nichts, sonst ließe sich ein Produkt mit abgelaufenem Sale nicht mehr bearbeiten.
   * Halb ausgefüllt kommt hier nicht an, das meldet schon das Formular (saleProblem).
   */
  private saveSale(
    saved: Product,
    value: { salePrice: string; saleFrom: string; saleUntil: string },
  ): Observable<Product> {
    const price = parsePrice(value.salePrice);
    const unchanged =
      price === saved.salePrice &&
      value.saleFrom === forDateTimeInput(saved.saleFrom) &&
      value.saleUntil === forDateTimeInput(saved.saleUntil);
    if (this.returnedGoods || unchanged) {
      return of(saved);
    }
    if (price !== null) {
      return this.productService.startSale(saved.id, {
        salePrice: price,
        from: value.saleFrom,
        until: value.saleUntil,
      });
    }
    return this.productService.endSale(saved.id);
  }

  private uploadAndClose(saved: Product, file: File): void {
    this.productService.uploadImage(saved.id, file).subscribe({
      next: (withImage) => {
        this.notify.success('Produkt und Bild gespeichert');
        this.dialogRef.close(withImage);
      },
      error: (error) => {
        // Das Produkt ist gespeichert, nur das Bild nicht. Der Admin kann es erneut versuchen.
        const [fileError] = fieldErrors(error);
        this.notify.error(
          `Produkt gespeichert, aber das Bild nicht: ${fileError?.message ?? userMessage(error)}`,
        );
        this.dialogRef.close(saved);
      },
    });
  }

  private previewUrl(url: string): string | null {
    const trimmed = url.trim();
    return trimmed && IMAGE_URL_PATTERN.test(trimmed) ? trimmed : null;
  }
}
