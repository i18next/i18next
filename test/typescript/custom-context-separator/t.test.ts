import { describe, it, expectTypeOf } from 'vitest';
import type { FilterKeysByContext, TFunction } from 'i18next';

describe('t', () => {
  const t = (() => '') as TFunction;

  it('matches the configured separator and only accepts a complete ending', () => {
    type Keys = 'a|on' | 'b|on_one' | 'c_on' | 'd|on|later' | 'e|online';
    expectTypeOf<FilterKeysByContext<Keys, 'on'>>().toEqualTypeOf<'a' | 'b'>();
    expectTypeOf<FilterKeysByContext<Keys, 'on|later'>>().toEqualTypeOf<'d'>();
  });

  it('works with simple usage', () => {
    expectTypeOf(t('dessert', { context: 'cake' })).toBeString();
  });

  it('works with context + plural', () => {
    expectTypeOf(t('dessert', { context: 'muffin', count: 3 })).toBeString();
  });

  it('works with and without context', () => {
    expectTypeOf(t('beverage')).toBeString();
    expectTypeOf(t('beverage', { context: 'beer' })).toBeString();
  });
});
