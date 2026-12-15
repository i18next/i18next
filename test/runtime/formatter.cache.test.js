import { describe, it, expect, vi, afterEach } from 'vitest';
import i18next from '../../src/i18next.js';

describe('cached formatters', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps a bounded number of formatters when every call has a new value', () => {
    const instance = i18next.createInstance();
    instance.init({
      lng: 'en',
      initAsync: false,
      resources: { en: { translation: { price: '{{name}}: {{val, counted}}' } } },
    });
    let made = 0;
    instance.services.formatter.addCached('counted', () => {
      made += 1;
      return (val) => `${val}`;
    });

    expect(instance.t('price', { name: 'n0', val: 0 })).to.eql('n0: 0');
    expect(instance.t('price', { name: 'n0', val: 1 })).to.eql('n0: 1');
    expect(made).to.eql(1);

    // the other values of the call are part of the cache key, so each new one makes a formatter
    for (let i = 1; i < 5000; i += 1) instance.t('price', { name: `n${i}`, val: i });
    expect(made).to.eql(5000);

    // a recent one is still cached, the first one was let go
    instance.t('price', { name: 'n4999', val: 1 });
    expect(made).to.eql(5000);
    expect(instance.t('price', { name: 'n0', val: 2 })).to.eql('n0: 2');
    expect(made).to.eql(5001);
  });

  it('makes one formatter for every value of a built-in format', () => {
    const spies = ['NumberFormat', 'DateTimeFormat', 'RelativeTimeFormat', 'ListFormat'].map(
      (name) => vi.spyOn(Intl, name),
    );
    const instance = i18next.createInstance();
    instance.init({
      lng: 'en',
      initAsync: false,
      resources: {
        en: {
          translation: {
            number: 'Total: {{val, number}}',
            currency: 'Total: {{val, currency(USD)}}',
            datetime: 'On {{val, datetime}}',
            relativetime: 'Due {{val, relativetime}}',
            list: 'Bought {{val, list}}',
          },
        },
      },
    });
    for (let i = 0; i < 100; i += 1) {
      expect(instance.t('number', { val: i * 1000 })).to.eql(
        `Total: ${(i * 1000).toLocaleString('en')}`,
      );
      instance.t('currency', { val: i * 1.5 });
      instance.t('datetime', { val: new Date(Date.UTC(2026, 0, 1 + i)) });
      instance.t('relativetime', { val: i });
      instance.t('list', { val: [`a${i}`, `b${i}`] });
    }
    // number and currency are both NumberFormats
    expect(spies.map((spy) => spy.mock.calls.length)).to.eql([2, 1, 1, 1]);

    // another option of the call still makes its own formatter
    expect(instance.t('number', { val: 1000, minimumFractionDigits: 2 })).to.eql('Total: 1,000.00');
    expect(instance.t('number', { val: 1000 })).to.eql('Total: 1,000');
  });
});
