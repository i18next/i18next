import { describe, it, expect, beforeAll } from 'vitest';
import i18next from '../../src/i18next.js';

/** @type {import('i18next').i18n} */
const instance = i18next.createInstance();

describe('i18next.interpolation.nesting', () => {
  beforeAll(async () => {
    await instance.init({
      lng: 'en',
      resources: {
        en: {
          translation: {
            test1: 'test $t(nest1) {{a}}',
            nest1: 'nest value',
            // options
            test2: 'test $t(nest2, { "b": "{{a}}" })',
            nest2: 'nest {{b}}',
            // 2 options
            test3: 'test $t(nest3, { "b": "{{a}}", "c": "{{b}}" })',
            nest3: 'nest {{b}} {{c}}',
            // , in key
            test102: '$t(test102, is, {"key": "success"})',
            'test102, is': 'this test is {{key}}',
            // , in key and two options , separated
            test103: '$t(test103, is, {"key": "success", "key2": "full"})',
            'test103, is': 'this test is {{key2}} {{key}}',
            keyA1: '{{text}} interpolated',
            keyB1: 'Text to interpolate => $t(keyA1, { "text": "foo" })',
            keyA1rec: '{{text}} interpolated | $t(keyB1rec)',
            keyB1rec: 'Text to interpolate => $t(keyA1rec, { "text": "foo" })',
            test_foo: "foo $t(test, { 'context': 'bar' })",
            test_bar: "bar $t(test, { 'context': 'baz' })",
            test_baz: 'baz',
            foo: '$t(bar, {"firstName": "{{firstName}}", "lastName": "{{lastName}}" })',
            fooSingle: `$t(bar, {'firstName': '{{firstName}}', 'lastName': '{{lastName}}' })`,
            fooMultiline: '$t(bar, {\n  "firstName": "Marc",\n  "lastName": "Weber"\n})',
            bar: '{{firstName}} {{lastName}}',

            item_one: 'item',
            item_other: 'items',
            thing_one: 'thing',
            thing_other: 'things',
            phrase: 'A: $t(thing, { "count": 1 }) B: $t(item)',
            phrase2: 'A: $t(thing, { "count": 2 }) B: $t(item)',

            date_MMDD: 'DD/MM/YY',
            dateTest: '$t({{format}}, customdDateFormatter)',

            nestingWithBracketsFirst: '$t(nestingWithBracketsSecond, {"name": "foo (bar)"})',
            nestingWithBracketsSecond: 'Hello {{name}}!',

            // $& $` $' $$ are String.replace patterns and must stay literal in nested values
            replacementPattern: 'Band: $t(replacementPatternValue)',
            replacementPatternValue: 'Rock $& Roll',
            replacementPatternOption: 'Hi $t(replacementPatternInner, { "n": "{{n}}" })',
            replacementPatternInner: 'name={{n}}',
            nestedFormatterNumber: 'Count: $t(nestedFormatterWord, len)',
            nestedFormatterWord: 'abc',
          },
        },
      },
    });
    instance.services.formatter.add('customdDateFormatter', (value, lng) => `${value} | ${lng}`);
    instance.services.formatter.add('len', (value) => value.length);
  });

  describe('nesting', () => {
    const tests = [
      {
        args: ['test1', { a: 'foo' }],
        expected: 'test nest value foo',
      },
      {
        args: ['test2', { a: 'foo' }],
        expected: 'test nest foo',
      },
      {
        args: ['test3', { a: 'foo', b: 'bar' }],
        expected: 'test nest foo bar',
      },
      {
        args: ['test102'],
        expected: 'this test is success',
      },
      {
        args: ['test103'],
        expected: 'this test is full success',
      },
      {
        args: ['$t(test1)', { a: 'foo' }],
        expected: 'test nest value foo',
      },
      {
        args: ['$t(translation:test1)', { a: 'foo' }],
        expected: 'test nest value foo',
      },
      {
        args: ['something $t(test1)', { a: 'foo' }],
        expected: 'something test nest value foo',
      },
      {
        args: ['something $t(translation:test1)', { a: 'foo' }],
        expected: 'something test nest value foo',
      },
      {
        args: ['keyB1'],
        expected: 'Text to interpolate => foo interpolated',
      },
      {
        args: ['keyB1rec'],
        expected: 'Text to interpolate => foo interpolated | ',
      },
      {
        args: ['test', { context: 'foo' }],
        expected: 'foo bar baz',
      },
      {
        args: [
          'foo',
          { firstName: `Cool`, lastName: `O'Dood`, interpolation: { escapeValue: false } },
        ],
        expected: `Cool O'Dood`,
      },
      {
        args: [
          'foo',
          { firstName: `C'ool`, lastName: `O'Dood`, interpolation: { escapeValue: false } },
        ],
        expected: `C'ool O'Dood`,
      },
      {
        args: [
          'fooSingle',
          { firstName: `Cool`, lastName: `Dood`, interpolation: { escapeValue: false } },
        ],
        expected: `Cool Dood`,
      },
      {
        args: ['fooMultiline'],
        expected: `Marc Weber`,
      },
      {
        args: [
          'bar',
          { firstName: `Cool`, lastName: `O'Dood`, interpolation: { escapeValue: false } },
        ],
        expected: `Cool O'Dood`,
      },
      {
        args: [
          'bar',
          { firstName: `C'ool`, lastName: `O'Dood`, interpolation: { escapeValue: false } },
        ],
        expected: `C'ool O'Dood`,
      },
      {
        args: ['phrase'],
        expected: 'A: thing B: item',
      },
      {
        args: ['phrase2'],
        expected: 'A: things B: item',
      },
      {
        args: ['dateTest', { format: 'date_MMDD' }],
        expected: 'DD/MM/YY | en',
      },
      {
        args: ['nestingWithBracketsFirst'],
        expected: 'Hello foo (bar)!',
      },
      {
        args: ['replacementPattern'],
        expected: 'Band: Rock $& Roll',
      },
      {
        args: ['replacementPatternOption', { n: 'X$&Y', interpolation: { escapeValue: false } }],
        expected: 'Hi name=X$&Y',
      },
      {
        args: ['nestedFormatterNumber'],
        expected: 'Count: 3',
      },
    ];

    tests.forEach((test) => {
      it(`correctly nests for ${JSON.stringify(test.args)} args`, () => {
        expect(instance.t.apply(instance, test.args)).to.eql(test.expected);
      });
    });
  });
});

describe('i18next.interpolation.nesting: values passed on in $t() options', () => {
  const resources = {
    en: {
      translation: {
        greet: 'Say Hi {{name}}',
        test: '$t(greet, { "name": "{{name}}" })',
        testUnescaped: '$t(greet, { "name": "{{- name}}" })',
        testSingleQuotes: "$t(greet, { 'name': '{{name}}' })",
        item_one: '{{count}} item for {{name}}',
        item_other: '{{count}} items for {{name}}',
        testCount: '$t(item, { "count": {{count}}, "name": "{{name}}" })',
        testDefaultValue: '$t(missing, { "defaultValue": "<b>{{name}}</b>" })',
        testDefaultValuePlural:
          '$t(missing, { "count": 2, "defaultValue_other": "<b>{{name}}</b>" })',
        // a price: the "$" before the value is text of the translation, no template literal
        // eslint-disable-next-line no-template-curly-in-string
        testDefaultValuePrice: '$t(missing, { "defaultValue": "${{amount}}" })',
        testDefaultValueOwnVariable: '$t(missing, { "n": 3, "defaultValue": "{{n}} items" })',
        testDefaultValueNumber: 'n: $t(missing, { "defaultValue": 5 })',
        // placeholders with a prefix and suffix without regex characters: __n__
        testDefaultValueUnderscore: '$t(missing, { "n": 3, "defaultValue": "__n__ items" })',
        testDefaultValueUnderscoreValue: '$t(missing, { "defaultValue": "<b>__name__</b>" })',
        list: ['a', 'b'],
        testJoinArrays: '$t(list, { "joinArrays": "{{separator}}" })',
        testJoinArraysPair: '$t(list, { "joinArrays": "{{left}}{{right}}" })',
        testJoinArraysNesting: '$t(list, { "joinArrays": " $t(and) " })',
        // a placeholder in a prefix and suffix that contain a digit: [0separator0]
        testJoinArraysDigit: '$t(list, { "joinArrays": "[[0separator0]" })',
        and: 'and',
        markup: '<i>{{- other}}</i>',
        // the formatter returns the whole $t() argument (react-i18next#1952)
        testFormatter: 'Size: $t({{value, bytes}})',
        testFormatterUnescaped: 'Size: $t({{- value, bytes}})',
        byte_one: '{{count}} byte',
        byte_other: '{{count}} bytes',
      },
    },
  };

  const create = async (interpolation, options) => {
    const instance = i18next.createInstance();
    await instance.init({ lng: 'en', resources, interpolation, ...options });
    instance.services.formatter.add('bytes', (value) => `byte, { "count": ${value} }`);
    return instance;
  };

  describe('with escapeValue: true', () => {
    let instance;
    beforeAll(async () => {
      instance = await create();
    });

    it('escapes a value once, as a direct t() call does', () => {
      expect(instance.t('test', { name: 'Tom & Jerry' })).toBe('Say Hi Tom &amp; Jerry');
      expect(instance.t('greet', { name: 'Tom & Jerry' })).toBe('Say Hi Tom &amp; Jerry');
      expect(instance.t('testSingleQuotes', { name: "O'Dood & Co" })).toBe(
        'Say Hi O&#39;Dood &amp; Co',
      );
      expect(instance.t('testCount', { count: 2, name: 'Tom & Jerry' })).toBe(
        '2 items for Tom &amp; Jerry',
      );
    });

    it('passes on a value with quotes, backslashes and braces unchanged', () => {
      expect(instance.t('test', { name: 'C:\\new "q", {b} it\'s' })).toBe(
        'Say Hi C:\\new &quot;q&quot;, {b} it&#39;s',
      );
    });

    it('interpolates a value once (skipOnVariables)', () => {
      expect(instance.t('test', { name: '{{other}}', other: 'X' })).toBe('Say Hi {{other}}');
    });

    it('keeps {{- }} unescaped there, escaped once by the nested t()', () => {
      expect(instance.t('testUnescaped', { name: 'Tom & Jerry' })).toBe('Say Hi Tom &amp; Jerry');
    });

    it('escapes a value once in defaultValue and joinArrays', () => {
      expect(instance.t('testDefaultValue', { name: '<i>' })).toBe('<b>&lt;i&gt;</b>');
      expect(instance.t('testJoinArrays', { separator: '<br>' })).toBe('a&lt;br&gt;b');
    });

    it('leaves out defaultValue or joinArrays where a value adds a placeholder or a nesting, which the nested t() would resolve', () => {
      const other = '<img src=x>';
      expect(instance.t('testJoinArrays', { separator: '{{- other}}', other })).toBe('list');
      expect(instance.t('testJoinArrays', { separator: '$t(markup)', other })).toBe('list');
      expect(instance.t('testJoinArraysPair', { left: '{', right: '{- other}}', other })).toBe(
        'list',
      );
      expect(instance.t('testDefaultValue', { name: '{{- other}}', other })).toBe('missing');
      expect(instance.t('testDefaultValuePlural', { name: '$t(markup)', other })).toBe('missing');
      expect(instance.t('testDefaultValuePrice', { amount: 't(markup)', other })).toBe('missing');
    });

    it('keeps the placeholders and nestings the translation writes there', () => {
      expect(instance.t('testJoinArraysNesting')).toBe('a and b');
      expect(instance.t('testJoinArraysPair', { left: ' ', right: '/ ' })).toBe('a / b');
      expect(instance.t('testDefaultValuePrice', { amount: 5 })).toBe('$5');
      expect(instance.t('testDefaultValueOwnVariable')).toBe('3 items');
    });

    it('parses $t() options a formatter returns only with {{- }}', () => {
      expect(instance.t('testFormatter', { value: 3 })).not.toContain('3 bytes');
      expect(instance.t('testFormatterUnescaped', { value: 3 })).toBe('Size: 3 bytes');
    });
  });

  describe('with escapeValue: false', () => {
    let instance;
    beforeAll(async () => {
      instance = await create({ escapeValue: false });
    });

    it('passes on a value unchanged', () => {
      expect(instance.t('test', { name: 'Tom & Jerry' })).toBe('Say Hi Tom & Jerry');
      expect(instance.t('test', { name: 'C:\\new "q", {b} it\'s' })).toBe(
        'Say Hi C:\\new "q", {b} it\'s',
      );
      expect(instance.t('testSingleQuotes', { name: "O'Dood & Co" })).toBe("Say Hi O'Dood & Co");
      expect(instance.t('testDefaultValue', { name: '<i>' })).toBe('<b><i></b>');
      expect(instance.t('testJoinArrays', { separator: '<br>' })).toBe('a<br>b');
    });

    it('leaves out defaultValue or joinArrays where a value adds a placeholder or a nesting', () => {
      expect(instance.t('testJoinArrays', { separator: '{{other}}', other: 'X' })).toBe('list');
      expect(instance.t('testDefaultValue', { name: '$t(and)' })).toBe('missing');
    });
  });

  describe('with skipOnVariables: false', () => {
    let instance;
    beforeAll(async () => {
      instance = await create({ skipOnVariables: false });
    });

    it('escapes a value once and interpolates the placeholders in it', () => {
      expect(instance.t('test', { name: 'Tom & Jerry' })).toBe('Say Hi Tom &amp; Jerry');
      expect(instance.t('test', { name: '{{other}}', other: 'X & Y' })).toBe('Say Hi X &amp; Y');
    });

    it('also interpolates a placeholder in a value in defaultValue', () => {
      expect(instance.t('testDefaultValue', { name: '{{other}}', other: 'X' })).toBe('<b>X</b>');
    });
  });

  describe('with a missingInterpolationHandler that keeps the placeholder', () => {
    let instance;
    beforeAll(async () => {
      instance = await create(undefined, { missingInterpolationHandler: (str, match) => match[0] });
    });

    it('keeps an option where the handler writes a placeholder back', () => {
      expect(instance.t('testDefaultValueOwnVariable')).toBe('3 items');
      expect(instance.t('testJoinArrays')).toBe('a{{separator}}b');
    });

    it('still leaves out an option where a value adds a placeholder', () => {
      expect(instance.t('testJoinArrays', { separator: '{{- other}}', other: '<img src=x>' })).toBe(
        'list',
      );
    });
  });

  describe('with a number as defaultValue', () => {
    it('shows the number', async () => {
      const instance = await create();
      expect(instance.t('testDefaultValueNumber')).toBe('n: 5');
    });
  });

  describe('with a prefix and suffix without regex characters', () => {
    let instance;
    beforeAll(async () => {
      instance = await create({ prefix: '__', suffix: '__' });
    });

    it('keeps the placeholder the translation writes in defaultValue', () => {
      expect(instance.t('testDefaultValueUnderscore')).toBe('3 items');
    });

    it('still leaves out defaultValue where a value adds a placeholder', () => {
      expect(
        instance.t('testDefaultValueUnderscoreValue', {
          name: '__- other__',
          other: '<img src=x>',
        }),
      ).toBe('missing');
      expect(instance.t('testDefaultValueUnderscoreValue', { name: 'Ann' })).toBe('<b>Ann</b>');
    });
  });

  describe('with a prefix and suffix that contain a digit', () => {
    let instance;
    beforeAll(async () => {
      instance = await create({ prefix: '[0', suffix: '0]' });
    });

    it('leaves out joinArrays where a value adds a placeholder with the text next to it', () => {
      expect(
        instance.t('testJoinArraysDigit', { separator: '0- other0]', other: '<img src=x>' }),
      ).toBe('list');
      expect(instance.t('testJoinArraysDigit', { separator: '/' })).toBe('a[/b');
    });
  });
});

describe('i18next.interpolation.nesting: options of the call passed on to $t()', () => {
  let instance;
  beforeAll(async () => {
    instance = i18next.createInstance();
    await instance.init({
      lng: 'en',
      ns: ['translation', 'mail'],
      resources: {
        en: {
          translation: {
            hello: 'Hello {{name}}, $t(bye)',
            bye: 'bye',
            bye_formal: 'goodbye {{name}}',
            cart: '{{name}} has $t(item)',
            cartOptions: '{{name}} has $t(item, { "count": {{items}} })',
            item_one: '{{count}} item',
            item_other: '{{count}} items',
          },
          mail: { hello: 'Dear {{name}}, $t(footer)', footer: 'sent to {{name}}' },
        },
        de: { translation: { hello: 'Hallo {{name}}, $t(bye)', bye: 'tschüss' } },
      },
    });
  });

  describe('with replace', () => {
    const replace = { name: 'Ann' };

    it('keeps the language, namespace, context and count', () => {
      expect(instance.getFixedT('de')('hello', { replace })).toBe('Hallo Ann, tschüss');
      expect(instance.getFixedT(null, 'mail')('hello', { replace })).toBe('Dear Ann, sent to Ann');
      expect(instance.t('hello', { replace, context: 'formal' })).toBe('Hello Ann, goodbye Ann');
      expect(instance.t('cart', { replace, count: 2 })).toBe('Ann has 2 items');
    });

    it('passes on the values in replace, also as options', () => {
      expect(instance.t('cart', { replace: { name: 'Ann', count: 2 } })).toBe('Ann has 2 items');
      expect(instance.t('cartOptions', { replace: { name: 'Ann', items: 1 } })).toBe(
        'Ann has 1 item',
      );
    });

    it('does not change the passed object', () => {
      const values = { name: 'Ann', defaultValue: 'x' };
      instance.t('hello', { replace: values });
      expect(values).toEqual({ name: 'Ann', defaultValue: 'x' });
      expect(instance.t('hello', { replace: Object.freeze(values) })).toBe('Hello Ann, bye');
    });
  });

  it('writes the nested text, not its details, with returnDetails', () => {
    expect(instance.t('hello', { name: 'Ann', returnDetails: true }).res).toBe('Hello Ann, bye');
    expect(instance.t('hello', { replace: { name: 'Ann' }, returnDetails: true }).res).toBe(
      'Hello Ann, bye',
    );
  });

  it('does not use the plural default values of the call for a missing nested key', () => {
    const defaults = {
      count: 2,
      defaultValue_one: '{{count}} box in $t(room)',
      defaultValue_other: '{{count}} boxes in $t(room)',
    };
    expect(instance.t('box', defaults)).toBe('2 boxes in room');
    // threw `RangeError: Maximum call stack size exceeded`
    expect(instance.t('box', { ...defaults, context: 'big' })).toBe('2 boxes in room');
  });
});
