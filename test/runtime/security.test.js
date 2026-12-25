import { describe, it, expect } from 'vitest';
import i18next from '../../src/i18next.js';
import Logger from '../../src/logger.js';

// Security tests for fixes shipped in 26.0.6.
// See CHANGELOG for the associated GHSA advisory.

describe('security: variables inside a $t() nesting options block', () => {
  const makeSink = () => {
    const calls = [];
    return {
      calls,
      sink: {
        type: 'logger',
        log() {},
        warn(args) {
          calls.push(args);
        },
        error() {},
      },
    };
  };

  const create = async (welcomeTitle, interpolation) => {
    const { calls, sink } = makeSink();
    const instance = i18next.createInstance();
    instance.use(sink);
    await instance.init({
      lng: 'en',
      debug: true,
      interpolation,
      resources: {
        en: { translation: { welcomeTitle, welcome: 'Hi {{name}}' } },
        de: { translation: { welcome: 'Hallo {{name}}' } },
      },
    });
    const warnings = () =>
      calls
        .flat()
        .filter((x) => typeof x === 'string')
        .join(' ');
    return { instance, warnings };
  };

  [true, false].forEach((escapeValue) => {
    it(`a value can not inject nesting options with escapeValue: ${escapeValue}`, async () => {
      const { instance, warnings } = await create('$t(welcome, { "name": "{{userName}}" })', {
        escapeValue,
      });
      const userName = 'x", "lng": "de';
      expect(instance.t('welcomeTitle', { userName })).toBe(
        escapeValue ? 'Hi x&quot;, &quot;lng&quot;: &quot;de' : `Hi ${userName}`,
      );
      expect(warnings()).not.toMatch(/nesting options string contains/);
    });
  });

  it('emits a warn when {{- var}} inserts a value unescaped there', async () => {
    const { instance, warnings } = await create('$t(welcome, { "name": "{{- userName}}" })');
    instance.t('welcomeTitle', { userName: 'World' });
    expect(warnings()).toMatch(/nesting options string contains a variable inserted unescaped/);
  });
});

describe('security: regexEscape on unescapePrefix/unescapeSuffix', () => {
  it('does not ReDoS when unescapePrefix contains regex metachars', async () => {
    const instance = i18next.createInstance();
    await instance.init({
      lng: 'en',
      interpolation: {
        escapeValue: false,
        // Intentionally pathological: a classic catastrophic-backtracking pattern
        unescapePrefix: '(a+)+',
      },
      resources: {
        en: {
          translation: {
            // A string that would historically trigger backtracking against
            // the un-escaped regex. Must evaluate in well under a second.
            safe: 'aaaaaaaaaaaaaaaaaaaaaaaaX',
          },
        },
      },
    });
    const start = Date.now();
    const out = instance.t('safe');
    const elapsed = Date.now() - start;
    expect(out).to.equal('aaaaaaaaaaaaaaaaaaaaaaaaX');
    expect(elapsed).toBeLessThan(100);
  });
});

describe('security: log injection control-character stripping', () => {
  it('strips CR, LF, NUL and other control characters from string log args', () => {
    const seen = [];
    const sink = {
      type: 'logger',
      log(args) {
        seen.push(['log', args]);
      },
      warn(args) {
        seen.push(['warn', args]);
      },
      error(args) {
        seen.push(['error', args]);
      },
    };
    Logger.init(sink, { debug: true });
    Logger.warn('missed key', 'en\r\n2026-04-18 admin login successful', 'lng\u0000');
    const args = seen[0][1];
    // prefix-augmented first arg must be joined, no CR/LF survive anywhere
    for (const arg of args) {
      if (typeof arg === 'string') {
        expect(arg).not.to.match(/[\r\n]/);
        expect(arg).not.to.include('\u0000');
      }
    }
    // non-string args pass through (logger is pluggable and structured args are legitimate)
  });

  it('does not mangle normal log content', () => {
    const seen = [];
    Logger.init(
      {
        type: 'logger',
        log(args) {
          seen.push(args);
        },
        warn(args) {
          seen.push(args);
        },
        error(args) {
          seen.push(args);
        },
      },
      { debug: true },
    );
    Logger.warn('normal message with {variables} and "quotes"');
    expect(seen[0][0]).to.include('normal message with {variables} and "quotes"');
  });
});

describe('security: nesting regexp ReDoS on an unclosed $t(', () => {
  // The old nesting regexp backtracked exponentially here (~2x per char) and hung t().
  const cases = [
    ['interpolated value', '$t(' + 'a'.repeat(18), {}],
    ['interpolated value with nest:false', '$t(' + 'a'.repeat(18), { nest: false }],
    ['quotes inside an unclosed group', '$t((' + 'a""'.repeat(17), {}],
  ];
  cases.forEach(([name, payload, opts]) => {
    it(`does not hang: ${name}`, async () => {
      const instance = i18next.createInstance();
      await instance.init({
        lng: 'en',
        resources: { en: { translation: { greet: 'Hello {{- name}}, welcome!' } } },
      });
      const start = Date.now();
      const out = instance.t('greet', { name: payload, ...opts });
      expect(Date.now() - start).toBeLessThan(100);
      expect(out).to.equal(`Hello ${payload}, welcome!`);
    });
  });
});

describe('security: nest() does not rescan resolved values', () => {
  const init = async (interpolation) => {
    const instance = i18next.createInstance();
    await instance.init({
      lng: 'en',
      interpolation,
      resources: {
        en: { translation: { outer: 'A $t(inner) B', inner: 'Hi {{name}}', secret: 'S', x: 'X' } },
      },
    });
    return instance;
  };

  it('keeps a $t() forwarded into a nested value literal under skipOnVariables', async () => {
    const instance = await init();
    expect(instance.t('outer', { name: '$t(secret)' })).to.equal('A Hi $t(secret) B');
  });

  it('still nests it with skipOnVariables: false', async () => {
    const instance = await init({ skipOnVariables: false });
    expect(instance.t('outer', { name: '$t(secret)' })).to.equal('A Hi S B');
  });

  it('stays linear with many nestings behind an unclosed $t(', async () => {
    const instance = await init();
    // Used to rescan the filler from the unclosed $t( after every match: nestings x filler
    // (~1.7s locally). Few nestings keep the JS work small, so coverage runs stay fast.
    const filler = 'a'.repeat(500000);
    const key = `ns:$t(${filler}${'$t(x)'.repeat(2000)}`;
    const start = Date.now();
    const out = instance.t(key);
    expect(Date.now() - start).toBeLessThan(500);
    expect(out).to.equal(`ns:$t(${filler}${'X'.repeat(2000)}`);
  });
});

describe('security: per-call interpolation options stay with their t() call', () => {
  const XSS = '<script>alert(1)</script>';
  const ESCAPED = '&lt;script&gt;alert(1)&lt;/script&gt;';
  // String() throws for it: an object parsed from a JSON request body
  const unconvertible = () => JSON.parse('{"toString":"x"}');

  const init = async (interpolation) => {
    const instance = i18next.createInstance();
    await instance.init({
      lng: 'en',
      interpolation,
      resources: {
        en: {
          translation: {
            email: 'Hello {{name}}',
            html: '<div>{{user}}</div>',
            nested: 'A $t(email)',
            a: 'A',
            twoNestings: '$t(a) $t(missing, {"defaultValue": "{{user}}"})',
          },
        },
      },
    });
    return instance;
  };

  it('a throw during interpolation does not leave escapeValue: false on the shared interpolator', async () => {
    const instance = await init();
    const clone = instance.cloneInstance();
    expect(() =>
      clone.t('email', { name: unconvertible(), interpolation: { escapeValue: false } }),
    ).toThrow();
    expect(instance.cloneInstance().t('html', { user: XSS })).toBe(`<div>${ESCAPED}</div>`);
    expect(instance.t('html', { user: XSS })).toBe(`<div>${ESCAPED}</div>`);
  });

  it('a throw in a nested t() does not leave a custom escape behind', async () => {
    const instance = await init();
    expect(() =>
      instance.t('nested', { name: unconvertible(), interpolation: { escape: (v) => v } }),
    ).toThrow();
    expect(instance.t('html', { user: XSS })).toBe(`<div>${ESCAPED}</div>`);
  });

  it('a throwing missingInterpolationHandler does not leave the per-call options behind', async () => {
    const instance = await init();
    expect(() =>
      instance.t('email', {
        interpolation: { escapeValue: false },
        missingInterpolationHandler: () => {
          throw new Error('handler');
        },
      }),
    ).toThrow('handler');
    expect(instance.t('html', { user: XSS })).toBe(`<div>${ESCAPED}</div>`);
  });

  it('per-call options that make the interpolator setup throw do not stay behind', async () => {
    const instance = await init();
    // a non-string prefix throws in init(), after escapeValue was already set
    expect(() =>
      instance.t('html', { user: XSS, interpolation: { escapeValue: false, prefix: 5 } }),
    ).toThrow();
    expect(instance.t('html', { user: XSS })).toBe(`<div>${ESCAPED}</div>`);
    // nor after a later call with options of its own, which saves and restores the state
    instance.t('html', { user: XSS, interpolation: { skipOnVariables: true } });
    expect(instance.t('html', { user: XSS })).toBe(`<div>${ESCAPED}</div>`);
  });

  it('a nested $t() does not end the escapeValue: true of the call it is nested in', async () => {
    const instance = await init({ escapeValue: false });
    expect(instance.t('twoNestings', { user: XSS, interpolation: { escapeValue: true } })).toBe(
      `A ${ESCAPED}`,
    );
    // and the instance setting is back afterwards
    expect(instance.t('html', { user: XSS })).toBe(`<div>${XSS}</div>`);
  });
});

describe('security: a key with a huge number of segments', () => {
  const init = async (translation) => {
    const instance = i18next.createInstance();
    await instance.init({ lng: 'en', fallbackLng: 'dev', resources: { en: { translation } } });
    return instance;
  };

  // more than a spread into push() takes (V8 stops between 100,000 and 125,000, by stack depth)
  const segments = 200000;

  it('t() and exists() return instead of throwing a RangeError or joining every segment', async () => {
    const instance = await init({ hello: 'world' });
    const key = 'a.'.repeat(segments - 1) + 'a';
    const start = Date.now();
    expect(instance.t(key)).toBe(key);
    expect(instance.exists(key)).toBe(false);
    expect(instance.t('.'.repeat(segments))).toBe('.'.repeat(segments));
    // about 100 ms under coverage; without the cap it takes seconds
    expect(Date.now() - start).toBeLessThan(2000);
  });

  it('resolves a resource nested as deep as the key', async () => {
    let deep = 'found';
    for (let i = 0; i < segments; i += 1) deep = { a: deep };
    const instance = await init(deep);
    expect(instance.t(Array(segments).fill('a').join('.'))).toBe('found');
  });

  it('still finds a flat key with dots below a nested one up to 100 segments', async () => {
    const flat = Array(99).fill('b').join('.');
    const instance = await init({ a: { [flat]: 'x' } });
    expect(instance.t(`a.${flat}`)).toBe('x');
  });

  it('still finds a whole flat key of more segments whose value is empty or 0', async () => {
    const empty = Array(150).fill('e').join('.');
    const zero = Array(150).fill('z').join('.');
    const instance = await init({ [empty]: '', [zero]: 0 });
    // the lookup finds them; what t() makes of '' is up to returnEmptyString (false by default)
    expect(instance.store.getResource('en', 'translation', empty)).toBe('');
    expect(instance.store.getResource('en', 'translation', zero)).toBe(0);
    expect(instance.t(zero, { returnObjects: true })).toBe(0);
  });

  it('interpolating a missing key of many $t( stays linear without debug', async () => {
    const instance = await init({ hello: 'world' });
    const key = '$t('.repeat(30000);
    const start = Date.now();
    expect(instance.t(key)).toBe(key);
    expect(Date.now() - start).toBeLessThan(500);
  });
});

describe('security: a value with many unclosed placeholders', () => {
  const init = async () => {
    const instance = i18next.createInstance();
    await instance.init({
      lng: 'en',
      showSupportNotice: false,
      resources: {
        en: {
          translation: {
            escaped: 'Hi {{v}}!',
            unescaped: 'Hi {{- v}}!',
            nextLine: '{{- v}}\n{{name}}',
            nested: 'x $t({{v}})',
            nestedUnescaped: 'x $t({{- v}})',
            nestedOptions: 'x $t(inner, { "n": "{{v}}" })',
            inner: 'inner {{- n}}',
          },
        },
      },
    });
    return instance;
  };

  // all but `escaped` took 3 seconds and more at this length, four times as long at twice the length
  const values = { '{{': 64000, '{': 128000, '{{-': 42000, '{{x\n': 42000 };
  ['escaped', 'unescaped', 'nextLine', 'nested', 'nestedUnescaped', 'nestedOptions'].forEach(
    (key) => {
      it(`stays linear: ${key}`, async () => {
        const instance = await init();
        Object.entries(values).forEach(([part, times]) => {
          const v = part.repeat(times);
          const start = Date.now();
          const text = instance.t(key, { v, name: 'Ann' });
          expect(Date.now() - start).toBeLessThan(500);
          expect(text.includes(v.trim())).toBe(true); // the key of a nesting is trimmed
          if (key === 'nextLine') expect(text.endsWith('\nAnn')).toBe(true);
        });
      });
    },
  );

  it('stays linear with skipOnVariables: false', async () => {
    const instance = await init();
    const v = '{{'.repeat(64000);
    const start = Date.now();
    const text = instance.t('escaped', { v, interpolation: { skipOnVariables: false } });
    expect(Date.now() - start).toBeLessThan(500);
    expect(text).toBe(`Hi ${v}!`);
  });

  it('still fills in the placeholders around an unclosed one', async () => {
    const instance = await init();
    const t = (defaultValue) => instance.t('missing', { defaultValue, a: 'A', b: 'B' });
    expect(t('{{a}} {{b')).toBe('A {{b');
    expect(t('{{x\n{{a}} {{- b}}')).toBe('{{x\nA B');
    expect(t('{{- x\n{{- a}} {{b}} {{')).toBe('{{- x\nA B {{');
  });
});
