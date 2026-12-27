import { FormControl, FormGroup } from '@angular/forms';
import { saleProblem } from './product-form-dialog';

describe('saleProblem (Sale im Produktformular, 0023)', () => {
  const errors = (salePrice: string, saleFrom: string, saleUntil: string) => {
    const form = new FormGroup({
      price: new FormControl('34,90'),
      salePrice: new FormControl(salePrice),
      saleFrom: new FormControl(saleFrom),
      saleUntil: new FormControl(saleUntil),
    });
    return {
      salePrice: saleProblem('salePrice')(form.controls.salePrice),
      saleFrom: saleProblem('saleFrom')(form.controls.saleFrom),
      saleUntil: saleProblem('saleUntil')(form.controls.saleUntil),
    };
  };
  const OK = { salePrice: null, saleFrom: null, saleUntil: null };

  it('ist zufrieden, wenn alles leer oder alles richtig ist', () => {
    expect(errors('', '', '')).toEqual(OK);
    expect(errors('29,90', '2026-12-01T18:00', '2026-12-01T20:00')).toEqual(OK);
  });

  it('meldet einen fehlenden Zeitraum an beiden Feldern', () => {
    expect(errors('29,90', '', '')).toEqual({
      salePrice: null,
      saleFrom: { saleRequired: true },
      saleUntil: { saleRequired: true },
    });
  });

  it('meldet ein Ende vor dem Beginn und einen zu hohen Sale-Preis', () => {
    const result = errors('39,90', '2026-12-01T18:00', '2026-12-01T17:59');
    expect(result.salePrice).toEqual({ saleTooHigh: true });
    expect(result.saleUntil).toEqual({ saleOrder: true });
  });
});
