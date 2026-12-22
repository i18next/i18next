import { describe, it, expectTypeOf, assertType } from 'vitest';
import type { FilterKeysByContext, TFunction } from 'i18next';

type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type Status = 'active' | 'inactive';
declare const status: Status;
declare const anyContext: any;
declare const wrongStatus: Status | 'archived';

// https://github.com/i18next/i18next/issues/2482
describe('context with several large namespaces', () => {
  const t = (() => '') as TFunction<['ns0', 'ns1', 'ns2', 'ns3', 'ns4']>;

  it('checks each key on its own path (no TS2589 for a union of keys)', () => {
    const key = 'ns1:group00.status' as `ns1:group${Digit}${Digit}.status`;
    expectTypeOf(t(key, { context: status })).toEqualTypeOf<Status>();
    // @ts-expect-error 'archived' has no key
    assertType(t(key, { context: wrongStatus }));
  });

  it('rejects a context value without a key in the first namespace', () => {
    expectTypeOf(t('group42.status', { context: status })).toEqualTypeOf<Status>();
    // @ts-expect-error 'archived' has no key
    assertType(t('group42.status', { context: wrongStatus }));
  });

  it('rejects a context value without a key in a namespace named by its prefix', () => {
    expectTypeOf(t('ns2:group42.status', { context: status })).toEqualTypeOf<Status>();
    // @ts-expect-error 'archived' has no key
    assertType(t('ns2:group42.status', { context: wrongStatus }));
  });

  it('rejects a context value without a key under a key prefix', () => {
    const tp = (() => '') as TFunction<['ns0', 'ns1', 'ns2', 'ns3', 'ns4'], 'group42'>;
    expectTypeOf(tp('status', { context: status })).toEqualTypeOf<Status>();
    // @ts-expect-error 'archived' has no key
    assertType(tp('status', { context: wrongStatus }));
  });

  it('takes the ordinal plural forms of a context', () => {
    assertType<string>(t('group42.place', { context: 'first', ordinal: true, count: 1 }));
  });

  it('keeps every matching prefix when contexts share a suffix', () => {
    type Keys = 'rank_first_ordinal_one' | 'score_first_ordinal' | 'name_first_other';
    expectTypeOf<FilterKeysByContext<Keys, 'first_ordinal'>>().toEqualTypeOf<'rank' | 'score'>();
    expectTypeOf<FilterKeysByContext<Keys, 'ordinal'>>().toEqualTypeOf<
      'rank_first' | 'score_first'
    >();
    expectTypeOf<FilterKeysByContext<Keys, 'first' | 'other'>>().toEqualTypeOf<
      'name' | 'name_first'
    >();
    expectTypeOf<FilterKeysByContext<Keys, 'missing'>>().toBeNever();
  });

  it('does not turn a partial context match into a valid key', () => {
    type Keys = 'name_active' | 'item_active_now' | 'place_active_one' | 'other_actively';
    expectTypeOf<FilterKeysByContext<Keys, 'active'>>().toEqualTypeOf<'name' | 'place'>();
    expectTypeOf<FilterKeysByContext<Keys, 'active_now'>>().toEqualTypeOf<'item'>();
    expectTypeOf<FilterKeysByContext<Keys, `act${string}`>>().toEqualTypeOf<
      'name' | 'item' | 'place' | 'other'
    >();
  });

  it('still checks the key with an any context', () => {
    type Keys = 'plain' | 'item_active' | 'item_inactive';
    expectTypeOf<FilterKeysByContext<Keys, any>>().toEqualTypeOf<Keys | 'item'>();
    assertType(t('group42.status', { context: anyContext }));
    // @ts-expect-error a context of type any does not make a missing key valid
    assertType(t('missingKey', { context: anyContext }));
  });

  it('keeps the original matcher for broad and optional contexts', () => {
    type Keys = 'plain' | 'item_on' | 'item_off' | 'total_on_one';
    expectTypeOf<FilterKeysByContext<Keys, string>>().toEqualTypeOf<'item' | 'total'>();
    expectTypeOf<FilterKeysByContext<Keys, 'on' | undefined>>().toEqualTypeOf<
      Keys | 'item' | 'total'
    >();
    expectTypeOf<FilterKeysByContext<Keys, never>>().toBeNever();
    expectTypeOf<FilterKeysByContext<`${string}_on`, 'on'>>().toEqualTypeOf<string>();
  });

  it('handles many separators in a key', () => {
    type Part = 'a_a_a_a_a_a_a_a_a_a_';
    type Prefix = `${Part}${Part}${Part}${Part}${Part}status`;
    expectTypeOf<FilterKeysByContext<`${Prefix}_active`, 'active'>>().toEqualTypeOf<Prefix>();
  });

  it('checks a key of the fallback namespace', () => {
    assertType<string>(t('shared', { context: 'on' as 'on' | 'off' }));
    // @ts-expect-error 'maybe' has no key
    assertType(t('shared', { context: 'on' as 'on' | 'maybe' }));
  });

  it('takes any context for a key that also exists without one', () => {
    assertType<string>(t('plain', { context: 'special' as 'special' | 'other' }));
  });

  it('does not take any context for a key that is an object', () => {
    // @ts-expect-error 'other' has no key, and 'box' is an object
    assertType(t('box', { context: 'special' as 'special' | 'other' }));
  });

  it('finds a key with a key separator in a segment', () => {
    assertType<string>(t('a.b.c', { context: 'x' }));
  });
});
