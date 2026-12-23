import { describe, it, expect, vitest, beforeAll, beforeEach } from 'vitest';
import Translator from '../../../src/Translator';
import ResourceStore from '../../../src/ResourceStore.js';
import LanguageUtils from '../../../src/LanguageUtils';
import PluralResolver from '../../../src/PluralResolver';
import Interpolator from '../../../src/Interpolator';
import logger from '../../../src/logger';

describe('Translator', () => {
  describe('translate() with returnObjects=true', () => {
    /** @type {Translator} */
    let t;

    beforeAll(() => {
      const rs = new ResourceStore({
        en: {
          common: {
            test: ['common_test_en_1', 'common_test_en_2'],
            something: {
              range: '[{{min}}..{{max}}]',
            },
            somethingElse: {
              range: '[{{min}}..{{max}}]',
              hello: 'hello {{what}}',
              foo: 'bar',
            },
            requirements: ['lorem ipsum', 'lorem ipsum', 'hello {{what}}'],
            boolean: { value: true },
            number: { value: 42 },
          },
          special: {
            test: ['special_test_en_1', 'special_test_en_2'],
          },
          withContext: {
            string: 'hello world',
            string_lined: ['hello', 'world'],
          },
        },
        de: {
          common: {
            test: ['common_test_de_1', 'common_test_de_2'],
          },
          special: {
            test: ['special_test_de_1', 'special_test_de_2'],
          },
        },
      });
      const lu = new LanguageUtils({ fallbackLng: 'en' });
      t = new Translator(
        {
          resourceStore: rs,
          languageUtils: lu,
          pluralResolver: new PluralResolver(lu, { prepend: '_' }),
          interpolator: new Interpolator(),
        },
        {
          keySeparator: '.',
          contextSeparator: '_',
          returnObjects: true,
          ns: ['common', 'special', 'withContext'],
          defaultNS: 'common',
          interpolation: {},
        },
      );
      t.changeLanguage('en');
    });

    const tests = [
      { args: ['common:test'], expected: ['common_test_en_1', 'common_test_en_2'] },
      { args: ['special:test'], expected: ['special_test_en_1', 'special_test_en_2'] },

      {
        args: ['common:somethingElse', { min: '1', max: '1000', what: 'world' }],
        expected: { range: '[1..1000]', hello: 'hello world', foo: 'bar' },
      },
      {
        args: ['common:requirements', { what: 'world' }],
        expected: ['lorem ipsum', 'lorem ipsum', 'hello world'],
      },

      // should not overwrite store value
      { args: ['common:something'], expected: { range: '[..]' } },
      { args: ['common:something', { min: '1', max: '1000' }], expected: { range: '[1..1000]' } },
      { args: ['common:something.range', { min: '1', max: '1000' }], expected: '[1..1000]' },
      { args: ['common:boolean'], expected: { value: true } },
      { args: ['common:number'], expected: { value: 42 } },

      // with context
      { args: ['withContext:string'], expected: 'hello world' },
      { args: ['withContext:string', { context: 'lined' }], expected: ['hello', 'world'] },
    ];

    tests.forEach((test) => {
      it(`correctly translates for ${JSON.stringify(test.args)} args`, () => {
        expect(t.translate.apply(t, test.args)).toEqual(test.expected);
      });
    });
  });

  describe('translate() with the namespace separator in the keys of a returned object', () => {
    const missingKeyHandler = vitest.fn();

    /** @returns {Translator} */
    const createTranslator = (options) => {
      const rs = new ResourceStore({
        en: {
          common: {
            hours: { '9:00': 'Open', '18:00': 'Closed at {{time}}' },
            nested: { 'a:b': { 'c:d': 'value', list: ['one', { 'e:f': 'two' }] } },
            array: [{ '9:00': 'Open' }, 'three'],
            nesting: { 'a:b': '$t(special:hello)' },
            customSeparator: { 'a::b': '$t(special::hello)', 'c:d': 'value' },
          },
          special: { hello: 'special hello', hours: { '9:00': 'Special' } },
        },
      });
      const lu = new LanguageUtils({ fallbackLng: 'en' });
      const t = new Translator(
        {
          resourceStore: rs,
          languageUtils: lu,
          pluralResolver: new PluralResolver(lu, { prepend: '_' }),
          interpolator: new Interpolator(),
        },
        {
          keySeparator: '.',
          contextSeparator: '_',
          returnObjects: true,
          ns: ['common', 'special'],
          defaultNS: 'common',
          interpolation: {},
          ...options,
        },
      );
      t.changeLanguage('en');
      return t;
    };

    beforeEach(() => {
      missingKeyHandler.mockClear();
    });

    [
      {
        name: 'keeps the keys',
        args: ['hours', { time: '18:00' }],
        expected: { '9:00': 'Open', '18:00': 'Closed at 18:00' },
      },
      {
        name: 'uses the namespace of the called key',
        args: ['special:hours'],
        expected: { '9:00': 'Special' },
      },
      {
        name: 'keeps the keys of nested objects and arrays',
        args: ['nested'],
        expected: { 'a:b': { 'c:d': 'value', list: ['one', { 'e:f': 'two' }] } },
      },
      {
        name: 'keeps the keys of objects in an array',
        args: ['array'],
        expected: [{ '9:00': 'Open' }, 'three'],
      },
      {
        name: 'resolves $t(ns:key) in a child value',
        args: ['nesting'],
        expected: { 'a:b': 'special hello' },
      },
      {
        name: 'works with a custom nsSeparator',
        options: { nsSeparator: '::' },
        args: ['common::customSeparator'],
        expected: { 'a::b': 'special hello', 'c:d': 'value' },
      },
      {
        name: 'works with a per-call nsSeparator',
        args: ['common::customSeparator', { nsSeparator: '::' }],
        expected: { 'a::b': 'special hello', 'c:d': 'value' },
      },
      {
        name: 'keeps the keys of an object as defaultValue',
        args: ['missing', { defaultValue: { '9:00': 'Open', 'a:b': { 'c:d': ['value'] } } }],
        expected: { '9:00': 'Open', 'a:b': { 'c:d': ['value'] } },
      },
    ].forEach(({ name, options, args, expected }) => {
      it(name, () => {
        expect(createTranslator(options).translate(...args)).toEqual(expected);
      });
    });

    it('reports the whole key and the namespace to saveMissing', () => {
      const t = createTranslator({ saveMissing: true, missingKeyHandler });
      t.translate('special:missing', {
        defaultValue: { '9:00': 'Open', 'a:b': { 'c:d': 'value' } },
      });

      expect(missingKeyHandler.mock.calls.map((args) => args.slice(0, 4))).toEqual([
        [['en'], 'special', 'missing.9:00', 'Open'],
        [['en'], 'special', 'missing.a:b.c:d', 'value'],
      ]);
    });
  });

  describe('translate() with returnObjects=false', () => {
    /** @type {Translator} */
    let t;
    /** @type {import('vitest').MockInstance} */
    let loggerStub;
    /** @type {ResourceStore} */
    let rs;
    /** @type {LanguageUtils} */
    let lu;
    const loggerSpy = vitest.fn();
    beforeAll(() => {
      loggerStub = vitest.spyOn(logger, 'create');
      loggerStub.mockReturnValue({
        warn: loggerSpy,
        log: vitest.fn(),
        once: vitest.fn(),
      });

      rs = new ResourceStore({
        en: {
          common: {
            array: ['common_array_en_1', 'common_array_en_2'],
          },
        },
      });
      lu = new LanguageUtils({ fallbackLng: 'en' });

      t = new Translator(
        {
          resourceStore: rs,
          languageUtils: lu,
          pluralResolver: new PluralResolver(lu, { prepend: '_' }),
          interpolator: new Interpolator(),
        },
        {
          keySeparator: '.',
          contextSeparator: '_',
          returnObjects: false,
          returnedObjectHandler: (...args) => args,
          ns: ['common', 'special'],
          defaultNS: 'common',
          interpolation: {},
        },
      );

      t.changeLanguage('en');
    });

    describe('and "returnedObjectHandler" defined', () => {
      it('should not emit a warning', () => {
        t.translate.apply(t, ['common:array']);
        expect(loggerSpy).not.toHaveBeenCalledWith(
          'accessing an object - but returnObjects options is not enabled!',
        );
      });
    });

    describe('and "returnedObjectHandler" is not defined', () => {
      it('should emit a warning', () => {
        t = new Translator(
          {
            resourceStore: rs,
            languageUtils: lu,
            pluralResolver: new PluralResolver(lu, { prepend: '_' }),
            interpolator: new Interpolator(),
          },
          {
            keySeparator: '.',
            contextSeparator: '_',
            returnObjects: false,
            ns: ['common', 'special'],
            defaultNS: 'common',
            interpolation: {},
          },
        );
        t.changeLanguage('en');
        t.translate.apply(t, ['common:array']);
        expect(loggerSpy).toHaveBeenCalledWith(
          'accessing an object - but returnObjects options is not enabled!',
        );
      });
    });
  });
});
