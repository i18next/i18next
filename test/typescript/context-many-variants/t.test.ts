import type { TFunction } from 'i18next';
import { assertType, expectTypeOf, it } from 'vitest';

type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type Context = `c${0 | 1 | 2 | 3 | 4}${Digit}`;
type Item = `item_label_number_${0 | 1 | 2 | 3 | 4}${Digit}${Digit}${Digit}`;

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: {
      translation: Record<Item | `status_${Context}`, 'text'>;
    };
  }
}

declare const t: TFunction;
declare const context: Context;

// https://github.com/i18next/i18next/issues/2482
it('checks a union of 50 contexts in one call without TS2589', () => {
  expectTypeOf(t('status', { context })).toEqualTypeOf<'text'>();
  // @ts-expect-error No status_missing key
  assertType(t('status', { context: 'missing' }));
});
