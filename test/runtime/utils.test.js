import { describe, it, expect } from 'vitest';
import { deepExtend, deepFind, getCleanedCode, splitFormats } from '../../src/utils.js';

describe('utils', () => {
  describe('#deepExtend', () => {
    it('it should overwrite if flag set', () => {
      const res = deepExtend(
        {
          some: 'thing',
        },
        {
          some: 'else',
        },
        true,
      );

      expect(res).toEqual({ some: 'else' });
    });

    it('it should not overwrite', () => {
      const res = deepExtend(
        {
          some: 'thing',
        },
        {
          some: 'else',
        },
        false,
      );

      expect(res).toEqual({ some: 'thing' });
    });

    it('it should not corrupt shared built-ins via inherited keys', () => {
      const target = {};
      const res = deepExtend(target, { hasOwnProperty: { call: 'corrupted' } }, true);

      // the inherited Object.prototype.hasOwnProperty function must stay intact
      expect(typeof Object.prototype.hasOwnProperty.call).toBe('function');
      expect(() => Object.prototype.hasOwnProperty.call({}, 'x')).not.toThrow();
      // the attacker key is copied as a plain own property instead
      expect(Object.prototype.hasOwnProperty.call(res, 'hasOwnProperty')).toBe(true);
      expect(res.hasOwnProperty).toEqual({ call: 'corrupted' });
    });

    it('it should still merge nested own properties', () => {
      const res = deepExtend({ a: { b: 'old', c: 'keep' } }, { a: { b: 'new', d: 'add' } }, true);

      expect(res).toEqual({ a: { b: 'new', c: 'keep', d: 'add' } });
    });

    it('it should treat numbers, booleans and null as leaves', () => {
      const target = { n: 0, b: false, z: null, o: 1 };
      const source = { n: 5, b: true, z: 'set', o: { deep: 'x' } };

      expect(deepExtend({ ...target }, source, false)).toEqual(target);
      expect(deepExtend({ ...target }, source, true)).toEqual(source);
    });
  });

  describe('#deepFind', () => {
    it('finds value for a basic path', () => {
      const obj = { a: { b: { c: 1 } } };
      const value = deepFind(obj, 'a.b.c');
      expect(value).toEqual(1);
    });

    it('finds no value for a non-existent path', () => {
      const obj = { a: { b: { c: 1 } } };
      const value = deepFind(obj, 'a.b.d');
      expect(value).toEqual(undefined);
    });

    it('finds value for a key that has a dot', () => {
      const obj = { a: { b: 'zero', 'b.b': { c: 1 } } };
      const value = deepFind(obj, 'a.b.b.c');
      expect(value).toEqual(1);
      const value2 = deepFind(obj, 'a.b');
      expect(value2).toEqual('zero');
      const value3 = deepFind(obj, 'a.b.b');
      expect(value3).toEqual({ c: 1 });
    });

    it('does not resolve inherited methods', () => {
      const obj = { user: { name: 'Bob' }, items: ['a'] };
      expect(deepFind(obj, 'user.constructor')).toEqual(undefined);
      expect(deepFind(obj, 'user.toString')).toEqual(undefined);
      expect(deepFind(obj, 'items.map')).toEqual(undefined);
    });

    it('does not walk into the prototype via __proto__', () => {
      class User {
        greet() {
          return 'hi';
        }
      }
      const obj = { user: new User(), items: ['a'] };
      expect(deepFind(obj, 'user.__proto__')).toEqual(undefined);
      expect(deepFind(obj, 'user.__proto__.constructor')).toEqual(undefined);
      expect(deepFind(obj, 'user.__proto__.greet')).toEqual(undefined);
      expect(deepFind(obj, 'items.__proto__.map')).toEqual(undefined);
    });

    it('still resolves getters inherited from a class', () => {
      class User {
        constructor(first, last) {
          this.first = first;
          this.last = last;
        }

        get fullName() {
          return `${this.first} ${this.last}`;
        }
      }
      expect(deepFind({ user: new User('Ada', 'Lovelace') }, 'user.fullName')).toEqual(
        'Ada Lovelace',
      );
    });

    it('finds value for an array index', () => {
      const obj = { a: [{ c: 1 }] };
      const value = deepFind(obj, 'a.0.c');
      expect(value).toEqual(1);
    });
  });

  describe('#getCleanedCode', () => {
    it('should replace single underscore', () => {
      expect(getCleanedCode('en_US')).toBe('en-US');
    });

    it('should replace all underscores in locale codes', () => {
      expect(getCleanedCode('zh_Hant_TW')).toBe('zh-Hant-TW');
      expect(getCleanedCode('en_US_POSIX')).toBe('en-US-POSIX');
      expect(getCleanedCode('sr_Latn_RS')).toBe('sr-Latn-RS');
    });

    it('should return undefined for nullish input', () => {
      expect(getCleanedCode(undefined)).toBeUndefined();
      expect(getCleanedCode(null)).toBeUndefined();
    });

    it('should return code unchanged if no underscores', () => {
      expect(getCleanedCode('en-US')).toBe('en-US');
      expect(getCleanedCode('ko')).toBe('ko');
    });
  });

  describe('#splitFormats', () => {
    it('splits each character when the separator is empty', () => {
      expect(splitFormats('a(b)c', '')).toEqual(['a', '(b)', 'c']);
    });

    it('returns no formats for empty input without a separator', () => {
      expect(splitFormats('', '')).toEqual([]);
    });
  });
});
