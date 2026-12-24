import { describe, it, assertType, expectTypeOf } from 'vitest';
import i18next, {
  Modules,
  BackendModule,
  LanguageDetectorModule,
  LoggerModule,
  I18nFormatModule,
  ThirdPartyModule,
  FormatterModule,
  LanguageDetectorAsyncModule,
  MultiReadCallback,
  ReadCallback,
} from 'i18next';

describe('modules', () => {
  describe('module types', () => {
    it('BackendModule', () => {
      assertType<BackendModule>({
        type: 'backend',
        init: () => null,
        read: (_language, _namespace, callback) => {
          callback(null, {
            key: 'value',
          });
        },
        create: () => null,
        readMulti: (_languages, _namespaces, callback) => {
          callback(null, {
            en: {
              namespace: {
                key: 'value',
              },
            },
          });
        },
        save: () => null,
      });

      assertType<BackendModule>({
        type: 'backend',
        callbackApi: true,
        init: () => null,
        read: (_language, _namespace, callback) => callback(null, {}),
      });

      // `callbackApi: false`: read, readMulti and create return a promise, create gets the options
      assertType<BackendModule>({
        type: 'backend',
        callbackApi: false,
        init: () => null,
        read: async (_language, _namespace) => ({ key: 'value' }),
        readMulti: async (_languages, _namespaces) => ({ en: { namespace: { key: 'value' } } }),
        create: async (_languages, _namespace, _key, _fallbackValue, options) => options.isUpdate,
      });

      // `callbackApi: true`: create gets the callback and the options
      assertType<BackendModule>({
        type: 'backend',
        callbackApi: true,
        init: () => null,
        read: (_language, _namespace, callback) => callback(null, {}),
        create: (_languages, _namespace, _key, _fallbackValue, callback, _options) =>
          callback(null, true),
      });

      expectTypeOf(i18next.use<BackendModule>)
        .parameter(0)
        .extract<BackendModule>()
        .toMatchTypeOf<BackendModule>();
    });

    describe('BackendModule calling conventions', () => {
      const load = async (..._path: string[]) => ({ key: 'value' });

      it('does not declare the results as `void`', () => {
        // `@typescript-eslint/no-misused-promises` reports async implementations of a `void` method
        expectTypeOf<ReturnType<BackendModule['read']>>().toBeUnknown();
        expectTypeOf<ReturnType<NonNullable<BackendModule['readMulti']>>>().toBeUnknown();
        expectTypeOf<ReturnType<NonNullable<BackendModule['create']>>>().toBeUnknown();
      });

      it('infers the parameters of a promise backend', () => {
        assertType<BackendModule>({
          type: 'backend',
          callbackApi: false,
          init() {},
          read: async (language) => {
            expectTypeOf(language).toEqualTypeOf<string>();
            return load(language);
          },
          readMulti: async (languages, namespaces) => {
            expectTypeOf(languages).toEqualTypeOf<readonly string[]>();
            expectTypeOf(namespaces).toEqualTypeOf<readonly string[]>();
            return { [languages[0]]: { [namespaces[0]]: await load() } };
          },
          create: async (languages, namespace, key, fallbackValue, _options) => {
            expectTypeOf(languages).toEqualTypeOf<readonly string[]>();
            expectTypeOf(namespace).toEqualTypeOf<string>();
            expectTypeOf(key).toEqualTypeOf<string>();
            expectTypeOf(fallbackValue).toEqualTypeOf<string>();
          },
        });
      });

      it('infers the parameters of a callback backend', () => {
        assertType<BackendModule>({
          type: 'backend',
          callbackApi: true,
          init() {},
          read: (language, namespace, callback) => {
            expectTypeOf(language).toEqualTypeOf<string>();
            expectTypeOf(namespace).toEqualTypeOf<string>();
            expectTypeOf(callback).toEqualTypeOf<ReadCallback>();
            callback(null, {});
          },
          readMulti: (languages, namespaces, callback) => {
            expectTypeOf(languages).toEqualTypeOf<readonly string[]>();
            expectTypeOf(namespaces).toEqualTypeOf<readonly string[]>();
            expectTypeOf(callback).toEqualTypeOf<MultiReadCallback>();
            callback(null, {});
          },
        });
      });

      it('accepts plain values', () => {
        assertType<BackendModule>({
          type: 'backend',
          callbackApi: false,
          init() {},
          read: () => ({ key: 'value' }),
          readMulti: () => ({ en: { namespace: { key: 'value' } } }),
          create: () => 1,
        });
      });

      it('accepts any return value of a callback backend', () => {
        assertType<BackendModule>({
          type: 'backend',
          callbackApi: true,
          init() {},
          read: (_language, _namespace, callback) => {
            return setTimeout(() => callback(null, {}), 10);
          },
          readMulti: (_languages, _namespaces, callback) => {
            return setTimeout(() => callback(null, {}), 10);
          },
        });

        // async, but the data goes to the callback
        assertType<BackendModule>({
          type: 'backend',
          callbackApi: true,
          init() {},
          read: async (language, namespace, callback) => {
            callback(null, await load(language, namespace));
          },
          readMulti: async (_languages, _namespaces, callback) => {
            callback(null, { en: { namespace: await load() } });
          },
        });
      });

      it('without `callbackApi`', () => {
        assertType<BackendModule>({
          type: 'backend',
          init() {},
          read: async (language, namespace) => load(language, namespace),
        });
      });

      it('as class and as extended interface', () => {
        class PromiseBackend implements BackendModule<{ path: string }> {
          static type = 'backend' as const;

          static callbackApi = false;

          type = 'backend' as const;

          init(_services: unknown, _options: { path: string }) {}

          async read(language: string, namespace: string) {
            return load(language, namespace);
          }
        }

        class CallbackBackend implements BackendModule {
          static type = 'backend' as const;

          type = 'backend' as const;

          callbackApi = true;

          init() {}

          read(_language: string, _namespace: string, callback: ReadCallback): void {
            callback(null, {});
          }
        }

        interface ExtendedBackend extends BackendModule<{ path: string }> {
          extra: boolean;
        }

        i18next.use(PromiseBackend).use(CallbackBackend);
        expectTypeOf<ExtendedBackend>().toExtend<BackendModule<{ path: string }>>();
      });
    });

    it('LanguageDetectorModule', () => {
      assertType<LanguageDetectorModule>({
        type: 'languageDetector',
        init: () => null,
        detect: () => '',
        cacheUserLanguage: () => null,
      });

      expectTypeOf(i18next.use<LanguageDetectorModule>)
        .parameter(0)
        .extract<LanguageDetectorModule>()
        .toMatchTypeOf<LanguageDetectorModule>();
    });

    it('LanguageDetectorModule', () => {
      assertType<LanguageDetectorAsyncModule>({
        type: 'languageDetector',
        async: true,
        init: () => null,
        detect: () => Promise.resolve(''),
        cacheUserLanguage: () => Promise.resolve(),
      });

      assertType<LanguageDetectorAsyncModule>({
        type: 'languageDetector',
        async: true,
        callbackApi: false,
        detect: () => Promise.resolve('de'),
      });

      assertType<LanguageDetectorAsyncModule>({
        type: 'languageDetector',
        async: true,
        callbackApi: true,
        detect: (callback) => {
          expectTypeOf(callback)
            .parameter(0)
            .toEqualTypeOf<string | readonly string[] | undefined>();
          callback('de');
        },
      });

      expectTypeOf(i18next.use<LanguageDetectorAsyncModule>)
        .parameter(0)
        .extract<LanguageDetectorAsyncModule>()
        .toMatchTypeOf<LanguageDetectorAsyncModule>();
    });

    describe('LoggerModule', () => {
      it('as object', () => {
        assertType<LoggerModule>({
          type: 'logger',
          log: () => null,
          warn: () => null,
          error: () => null,
        });

        expectTypeOf(i18next.use<LoggerModule>)
          .parameter(0)
          .extract<LoggerModule>()
          .toMatchTypeOf<LoggerModule>();

        // i18next passes the arguments of each log call as one array
        expectTypeOf<Parameters<LoggerModule['log']>>().toEqualTypeOf<[any[]]>();
        assertType<LoggerModule>({
          type: 'logger',
          log: (args) => console.log(...args),
          warn: (args) => console.warn(...args),
          error: (args) => console.error(...args),
        });
      });

      it('as class', () => {
        // exercise class usage
        // Need both static and member definitions of type to satisfy use() signature, see #1442
        class MyLoggerModule implements LoggerModule {
          static type = 'logger' as const;

          type = 'logger' as const;

          log = () => null;

          warn = () => null;

          error = () => null;
        }

        expectTypeOf(i18next.use<MyLoggerModule>)
          .parameter(0)
          .extract<MyLoggerModule>()
          .toMatchTypeOf<MyLoggerModule>();
      });
    });

    it('I18nFormatModule', () => {
      assertType<I18nFormatModule>({
        type: 'i18nFormat',
      });

      // the members i18next calls (i18next-icu and i18next-mf2 implement them)
      assertType<I18nFormatModule>({
        type: 'i18nFormat',
        init: (instance) => {
          expectTypeOf(instance.options).toMatchTypeOf<object>();
        },
        parse: (res, _options, lng, _ns, _key, info) => `${res} ${lng} ${info.resolved}`,
        addLookupKeys: (finalKeys, key) => {
          finalKeys.push(`${key}_other`);
        },
        handleAsObject: false,
        getResource: () => undefined,
      });

      expectTypeOf(i18next.use<I18nFormatModule>)
        .parameter(0)
        .extract<I18nFormatModule>()
        .toMatchTypeOf<I18nFormatModule>();
    });

    it('FormatterModule', () => {
      assertType<FormatterModule>({
        type: 'formatter',
        init: () => null,
        add: () => null,
        addCached: () => () => null,
        format: () => '',
      });

      expectTypeOf(i18next.use<FormatterModule>)
        .parameter(0)
        .extract<FormatterModule>()
        .toMatchTypeOf<FormatterModule>();
    });

    it('ThirdPartyModule', () => {
      assertType<ThirdPartyModule>({
        type: '3rdParty',
        init: () => null,
      });

      expectTypeOf(i18next.use<ThirdPartyModule>)
        .parameter(0)
        .extract<ThirdPartyModule>()
        .toMatchTypeOf<ThirdPartyModule>();
    });
  });

  it('Modules', () => {
    expectTypeOf<Modules>()
      .toHaveProperty('backend')
      .exclude<undefined>()
      .toEqualTypeOf<BackendModule>();

    expectTypeOf<Modules>()
      .toHaveProperty('languageDetector')
      .exclude<undefined>()
      .toEqualTypeOf<LanguageDetectorModule | LanguageDetectorAsyncModule>();

    expectTypeOf<Modules>()
      .toHaveProperty('i18nFormat')
      .exclude<undefined>()
      .toEqualTypeOf<I18nFormatModule>();

    expectTypeOf<Modules>()
      .toHaveProperty('logger')
      .exclude<undefined>()
      .toEqualTypeOf<LoggerModule>();

    expectTypeOf<Modules>()
      .toHaveProperty('formatter')
      .exclude<undefined>()
      .toEqualTypeOf<FormatterModule>();

    expectTypeOf<Modules>()
      .toHaveProperty('external')
      .exclude<undefined>()
      .toEqualTypeOf<ThirdPartyModule[]>();
  });
});
