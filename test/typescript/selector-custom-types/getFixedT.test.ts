import { describe, it, assertType, expectTypeOf } from 'vitest';
import i18next, { getFixedT, TFunction } from 'i18next';

describe('getFixedT', () => {
  it('returns a `TFunction`', () => {
    assertType<TFunction<'custom', 'foo'>>(i18next.getFixedT(null, null, 'foo'));
  });

  it('throws an error when providing `keyPrefix` and nothing else', () => {
    // @ts-expect-error
    assertType(i18next.getFixedT(null, null, 'xxx'));
  });

  describe('should work with `namespace` and `keyPrefix`', () => {
    const t = i18next.getFixedT(null, 'alternate', 'foobar');

    it('should retrieve deep key', () => {
      expectTypeOf(t(($) => $.deep.deeper.deeeeeper)).toEqualTypeOf<'foobar'>();
    });

    it('should work with `returnObjects`', () => {
      // t('deeper').deeeeeper; // i18next returns the key (no returnObjects)
      expectTypeOf(t(($) => $.deep.deeper, { returnObjects: true })).toEqualTypeOf<{
        deeeeeper: 'foobar';
      }>();
    });

    it('should throw an error if key does not exist', () => {
      // @ts-expect-error
      assertType(t6('xxx'));
    });
  });

  it('should work when providing only language', () => {
    const t = i18next.getFixedT('en');

    expectTypeOf(t(($) => $.foo)).toEqualTypeOf<'foo'>();

    // t('alternate:foobar.deep.deeper.deeeeeper');
    expectTypeOf(
      t(($) => $.foobar.deep.deeper.deeeeeper, { ns: 'alternate' }),
    ).toEqualTypeOf<'foobar'>();
  });

  it('should work when providing `language`,`namespace` and `keyPrefix`', () => {
    const t = i18next.getFixedT('en', 'alternate', 'foobar');
    expectTypeOf(t(($) => $.barfoo)).toEqualTypeOf<'barfoo'>();
  });

  it('should work when providing just `language`', () => {
    const t = i18next.getFixedT('en');

    expectTypeOf(t(($) => $.bar)).toEqualTypeOf<'bar'>();

    expectTypeOf(t(($) => $.foobar.barfoo, { ns: 'alternate' })).toEqualTypeOf<'barfoo'>();

    // @ts-expect-error
    assertType(t(($) => $.foobar.barfoo));
  });

  it('should work with a two-level deep keyPrefix', () => {
    const t = getFixedT(null, 'alternate', 'foobar.deep');
    expectTypeOf(t(($) => $.deeper.deeeeeper)).toEqualTypeOf<'foobar'>();
  });

  it('should work with a three-level deep keyPrefix', () => {
    const t = getFixedT(null, 'alternate', 'foobar.deep.deeper');
    expectTypeOf(t(($) => $.deeeeeper)).toEqualTypeOf<'foobar'>();
  });

  it('should accept a selector function as keyPrefix with type-safe key narrowing', () => {
    const t = i18next.getFixedT(null, 'alternate', ($) => $.foobar);
    expectTypeOf(t(($) => $.barfoo)).toEqualTypeOf<'barfoo'>();
    expectTypeOf(t(($) => $.deep.deeper.deeeeeper)).toEqualTypeOf<'foobar'>();
  });

  it('should accept a selector function as keyPrefix with language and type-safe key narrowing', () => {
    const t = i18next.getFixedT('en', 'alternate', ($) => $.foobar);
    expectTypeOf(t(($) => $.barfoo)).toEqualTypeOf<'barfoo'>();
  });

  it('should accept a deep selector function as keyPrefix', () => {
    const t = i18next.getFixedT(null, 'alternate', ($) => $.foobar.deep);
    expectTypeOf(t(($) => $.deeper.deeeeeper)).toEqualTypeOf<'foobar'>();
  });

  // react-i18next#1955: the bound keyPrefix can be overridden per call, `''` for none
  describe('with a per-call `keyPrefix`', () => {
    const t = i18next.getFixedT(null, 'alternate', 'foobar.deep');

    it("reaches a key at the root of the namespace with `keyPrefix: ''`", () => {
      expectTypeOf(t(($) => $.baz, { keyPrefix: '' })).toEqualTypeOf<'baz'>();
    });

    it('scopes the selector to another prefix', () => {
      expectTypeOf(t(($) => $.barfoo, { keyPrefix: 'foobar' })).toEqualTypeOf<'barfoo'>();
    });

    it('scopes the selector to a deeper prefix', () => {
      expectTypeOf(
        t(($) => $.deeeeeper, { keyPrefix: 'foobar.deep.deeper' }),
      ).toEqualTypeOf<'foobar'>();
    });

    it("works with `ns` and `keyPrefix: ''`", () => {
      expectTypeOf(t(($) => $.foo, { ns: 'custom', keyPrefix: '' })).toEqualTypeOf<'foo'>();
    });

    it('works on a `t` without a bound prefix', () => {
      const tNoPrefix = i18next.getFixedT(null, 'alternate');
      expectTypeOf(tNoPrefix(($) => $.barfoo, { keyPrefix: 'foobar' })).toEqualTypeOf<'barfoo'>();
    });

    it('keeps the bound prefix for a `keyPrefix` typed as `string`', () => {
      const dynamicPrefix: string = 'foobar.deep';
      expectTypeOf(
        t(($) => $.deeper.deeeeeper, { keyPrefix: dynamicPrefix }),
      ).toEqualTypeOf<'foobar'>();
    });

    it('rejects a key outside the per-call prefix', () => {
      // @ts-expect-error `barfoo` is under `foobar`, not at the root
      assertType(t(($) => $.barfoo, { keyPrefix: '' }));
      // @ts-expect-error `deeper` is under `foobar.deep`, not under `foobar`
      assertType(t(($) => $.deeper, { keyPrefix: 'foobar' }));
    });

    it('checks the key against the per-call prefix, not the bound one', () => {
      // valid under the bound `foobar.deep`, missing under `foobar` at runtime
      // @ts-expect-error
      assertType(t(($) => $.deeper.deeeeeper, { keyPrefix: 'foobar' }));
    });

    it('checks the key against each member of a union of prefixes', () => {
      const unionPrefix = 'foobar' as 'foobar' | 'foobar.deep';
      // @ts-expect-error `deeper` is missing under `foobar`
      assertType(t(($) => $.deeper.deeeeeper, { keyPrefix: unionPrefix }));
    });

    it('rejects a prefix that does not exist', () => {
      // @ts-expect-error
      assertType(t(($) => $.baz, { keyPrefix: 'nope' }));
    });

    it('keeps the return types of the other options', () => {
      expectTypeOf(t(($) => $.baz, { keyPrefix: '', defaultValue: 'dv' })).toEqualTypeOf<
        'baz' | 'dv'
      >();
      expectTypeOf(t(($) => $.foobar.deep, { keyPrefix: '', returnObjects: true })).toEqualTypeOf<{
        deeper: { deeeeeper: 'foobar' };
      }>();
      expectTypeOf(
        t(($) => $.beverage, { ns: 'ctx', keyPrefix: '', context: 'beer' }),
      ).toEqualTypeOf<'fresh beer'>();
      expectTypeOf(
        t(($) => $.foo, { ns: 'plurals', keyPrefix: '', count: 2 }),
      ).toEqualTypeOf<'foo'>();
    });
  });
});
