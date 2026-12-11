import { Logger } from './logger.js';
import EventEmitter from './EventEmitter.js';
import ResourceStore from './ResourceStore.js';
import Translator from './Translator.js';
import LanguageUtils from './LanguageUtils.js';
import PluralResolver from './PluralResolver.js';
import Interpolator from './Interpolator.js';
import Formatter from './Formatter.js';
import BackendConnector from './BackendConnector.js';
import { get as getDefaults, transformOptions } from './defaults.js';
import { defer, isString, callbackApiOf, isSafeLanguageCode } from './utils.js';
import keysFromSelector from './selector.js';

const noop = () => {}

// defaults under the given options, with the interpolation options merged one level deep
const withDefaults = (options) => {
  const defOpts = getDefaults();
  const merged = { ...defOpts, ...options };
  merged.interpolation = { ...defOpts.interpolation, ...options.interpolation }; // do not use reference
  if (typeof merged.overloadTranslationOptionHandler !== 'function') {
    merged.overloadTranslationOptionHandler = defOpts.overloadTranslationOptionHandler;
  }
  return merged;
};

// The language codes the user configured at init() (supportedLngs, a fallbackLng that is not a function,
// preload, the languages in resources): changeLanguage(), loadLanguages(), loadResources() and reloadResources()
// take them whatever their shape, and loadLanguages() keeps them in preload.
// Taken from the options as passed, so neither loadLanguages() (it extends preload) nor added resources, nor
// a fallbackLng function that returns the code it gets, can make an outside code count as configured.
const configuredLanguageCodes = (options) => {
  const codes = [].concat(options.supportedLngs || [], options.preload || []);
  codes.push(...Object.keys(options.resources || {}));
  const fallbackLng = options.fallbackLng;
  if (isString(fallbackLng) || Array.isArray(fallbackLng)) codes.push(...[].concat(fallbackLng));
  else if (fallbackLng && typeof fallbackLng === 'object') {
    Object.keys(fallbackLng).forEach((code) => {
      if (code !== 'default') codes.push(code);
      codes.push(...[].concat(fallbackLng[code]));
    });
  }
  return codes;
};

// A code from lng, changeLanguage(), a detector, loadLanguages(), loadResources() or reloadResources() with
// another shape than isSafeLanguageCode() allows is refused unless it is configured: apps put the language into
// <html lang>, URLs and file paths.
const isRefusedLanguageCode = (i18n, code) => {
  if (!isString(code) || isSafeLanguageCode(code) || i18n.configuredLngs?.has(code)) return false;
  i18n.logger.once(
    `lng:${code}`,
    'warn',
    `refused the language code '${code.slice(0, 64)}' from lng, changeLanguage(), the language detector, loadLanguages(), loadResources() or reloadResources(): it is not configured and has other characters than letters, digits, '-', '_', '@' and '.' (or '..', or more than 128). List it in supportedLngs to use it`,
  );
  return true;
};

// loadLanguages() adds the codes it gets to preload, and codes can come from requests: only the most recent
// codes it added stay, like the failed loads in the BackendConnector. The codes init() got always stay.
const maxAddedLanguages = 1000;

const keepRecentAddedLanguages = (i18n, preload) => {
  const added = preload.filter((code) => !i18n.configuredLngs?.has(code));
  if (added.length <= maxAddedLanguages) return preload;
  const dropped = new Set(added.slice(0, added.length - maxAddedLanguages));
  return preload.filter((code) => !dropped.has(code));
};

// Adds a language and the languages it falls back to, once each and without cimode, to the list to load.
const appendHierarchy = (i18n, toLoad, lng) => {
  if (!lng || lng === 'cimode') return;
  i18n.services.languageUtils.toResolveHierarchy(lng).forEach((l) => {
    if (l !== 'cimode' && !toLoad.includes(l)) toLoad.push(l);
  });
};

// Binds the member functions of the given class instance so that they can be
// destructured or used as callbacks.
const bindMemberFunctions = (inst) => {
  const mems = Object.getOwnPropertyNames(Object.getPrototypeOf(inst))
  mems.forEach((mem) => {
    if (typeof inst[mem] === 'function') {
      inst[mem] = inst[mem].bind(inst)
    }
  })
}

class I18n extends EventEmitter {
  constructor(options = {}, callback) {
    super();

    // the options as the user passed them, to tell "not set" from a default; this.options has the
    // defaults merged in from the start, so getFixedT() and the options work before init()
    this.userOptions = transformOptions(options);
    this.options = withDefaults(this.userOptions);
    // post-processors registered with use(); a clone's registry inherits its parent's
    this.services = { postProcessors: Object.create(null) };
    // each instance logs through its own logger (a clone through its parent's); init() sets it up again
    // with the logger module, until then it logs to the console with the options given here
    this.logger = new Logger(null, this.options);
    this.modules = { external: [] };

    bindMemberFunctions(this);

    if (callback && !this.isInitialized && !options.isClone) {
      // https://github.com/i18next/i18next/issues/879
      // the user's own initAsync: the defaults merged above always have it true
      if (!this.userOptions.initAsync) {
        this.init(options, callback);
        return this;
      }
      setTimeout(() => {
        this.init(options, callback);
      }, 0);
    }
  }

  init(options = {}, callback) {
    this.isInitializing = true;
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }

    if (options.defaultNS == null && options.ns) {
      if (isString(options.ns)) {
        options.defaultNS = options.ns;
      } else if (!options.ns.includes('translation')) {
        options.defaultNS = options.ns[0];
      }
    }

    transformOptions(options);
    // what the user set, in createInstance() or here
    const userOptions = { ...this.userOptions, ...options };
    this.options = withDefaults({ ...this.options, ...options });
    if (userOptions.keySeparator !== undefined) {
      this.options.userDefinedKeySeparator = userOptions.keySeparator;
    }
    if (userOptions.nsSeparator !== undefined) {
      this.options.userDefinedNsSeparator = userOptions.nsSeparator;
    }
    // a clone gets its parent's from cloneInstance(), with its own options added there: its init() options
    // are the parent's, whose inline resources are the live store
    if (!this.options.isClone) {
      this.configuredLngs = new Set([
        ...(this.configuredLngs || []),
        ...configuredLanguageCodes(userOptions),
      ]);
    }

    const createClassOnDemand = (ClassOrObject) => {
      if (!ClassOrObject) return null;
      if (typeof ClassOrObject === 'function') return new ClassOrObject();
      return ClassOrObject;
    }

    // init services
    if (!this.options.isClone) {
      this.logger.init(createClassOnDemand(this.modules.logger), this.options);
      const { logger } = this;
      this.pendingWarnings?.forEach((msg) => this.logger.warn(msg));
      this.pendingWarnings = undefined;

      let formatter;
      if (this.modules.formatter) {
        formatter = this.modules.formatter;
      } else {
        formatter = Formatter;
      }

      const lu = new LanguageUtils(this.options, logger);

      // if (this.options.resources) {
      //   Object.keys(this.options.resources).forEach((lng) => {
      //     const fLng = lu.formatLanguageCode(lng);
      //     if (fLng !== lng) {
      //       this.options.resources[fLng] = this.options.resources[lng];
      //       delete this.options.resources[lng];
      //       this.logger.warn(`init: lng in resource is not valid, mapping ${lng} to ${fLng}`);
      //     }
      //   })
      // }

      this.store = new ResourceStore(this.options.resources, this.options, logger);

      const s = this.services;
      s.logger = logger;
      s.resourceStore = this.store;
      s.languageUtils = lu;
      s.pluralResolver = new PluralResolver(lu, { prepend: this.options.pluralSeparator }, logger);

      if (formatter) {
        s.formatter = createClassOnDemand(formatter);
        if (s.formatter.init) s.formatter.init(s, this.options);
        this.options.interpolation.format = s.formatter.format.bind(s.formatter);
      }

      s.interpolator = new Interpolator(this.options, logger);
      s.utils = {
        hasLoadedNamespace: this.hasLoadedNamespace.bind(this),
        // lets a backend refresh its bundles (reloadInterval) without driving the backendConnector
        reloadResources: this.reloadResources.bind(this)
      };

      s.backendConnector = new BackendConnector(
        createClassOnDemand(this.modules.backend),
        s.resourceStore,
        s,
        this.options,
      );
      // pipe events from backendConnector
      s.backendConnector.on('*', (event, ...args) => {
        this.emit(event, ...args);
      });

      if (this.modules.languageDetector) {
        s.languageDetector = createClassOnDemand(this.modules.languageDetector);
        if (s.languageDetector.init) s.languageDetector.init(s, this.options.detection, this.options);
        if (s.languageDetector.async && callbackApiOf(s.languageDetector) === undefined) {
          this.logger.deprecate(
            'languageDetector: set callbackApi to declare how the async detect() answers (true: detect(callback); false: detect() returns a promise); guessing it from the number of parameters is deprecated',
          );
        }
      }

      if (this.modules.i18nFormat) {
        s.i18nFormat = createClassOnDemand(this.modules.i18nFormat);
        if (s.i18nFormat.init) s.i18nFormat.init(this);
      }

      this.translator = new Translator(this.services, this.options);
      // pipe events from translator
      this.translator.on('*', (event, ...args) => {
        this.emit(event, ...args);
      });

      this.modules.external.forEach(m => {
        if (m.init) m.init(this);
      });
    }

    this.format = this.options.interpolation.format;
    if (!callback) callback = noop;

    if (this.options.fallbackLng && !this.services.languageDetector && !this.options.lng) {
      const codes = this.services.languageUtils.getFallbackCodes(this.options.fallbackLng)
      if (codes.length > 0 && codes[0] !== 'dev') this.options.lng = codes[0]
    }
    if (!this.services.languageDetector && !this.options.lng) {
      this.logger.warn('init: no languageDetector is used and no lng is defined');
    }

    // append api
    const storeApi = [
      'getResource',
      'hasResourceBundle',
      'getResourceBundle',
      'getDataByLanguage',
    ];
    storeApi.forEach(fcName => {
      this[fcName] = (...args) => this.store[fcName](...args);
    });
    const storeApiChained = [
      'addResource',
      'addResources',
      'addResourceBundle',
      'removeResourceBundle',
    ];
    storeApiChained.forEach(fcName => {
      this[fcName] = (...args) => {
        this.store[fcName](...args);
        return this;
      };
    });

    const deferred = defer();

    const load = () => {
      const finish = (err, t) => {
        this.isInitializing = false;
        if (this.isInitialized && !this.initializedStoreOnce) this.logger.warn('init: i18next is already initialized. You should call init just once!');
        this.isInitialized = true;
        if (!this.options.isClone) this.logger.log('initialized', this.options);
        this.emit('initialized', this.options);

        deferred.resolve(t); // not rejecting on err (as err is only a loading translation failed warning)
        callback(err, t);
      };
      // fix for use cases when calling changeLanguage before finished to initialized (i.e. https://github.com/i18next/i18next/issues/1552)
      // also covers cloneInstance race where deferred load() would overwrite a pending changeLanguage (https://github.com/i18next/i18next/issues/2422)
      if ((this.languages || this.isLanguageChangingTo) && !this.isInitialized) return finish(null, this.t.bind(this));
      this.changeLanguage(this.options.lng, finish);
    };

    if (this.options.resources || !this.options.initAsync) {
      load();
    } else {
      setTimeout(load, 0);
    }

    return deferred;
  }

  loadResources(language, callback = noop) {
    let usedCallback = callback;
    // a refused code is not read: the current language is loaded instead, as without a language
    const usedLng = isString(language) && !isRefusedLanguageCode(this, language) ? language : this.language;
    if (typeof language === 'function') usedCallback = language;

    if (!this.options.resources || this.options.partialBundledLanguages) {
      if (usedLng?.toLowerCase() === 'cimode' && (!this.options.preload || this.options.preload.length === 0)) return usedCallback(); // avoid loading resources for cimode

      const toLoad = [];

      const append = (lng) => appendHierarchy(this, toLoad, lng);

      if (!usedLng) {
        // at least load fallbacks in this case
        const fallbacks = this.services.languageUtils.getFallbackCodes(this.options.fallbackLng);
        fallbacks.forEach(l => append(l));
      } else {
        append(usedLng);
      }

      this.options.preload?.forEach?.(l => append(l));

      this.services.backendConnector.load(toLoad, this.options.ns, (e) => {
        if (!e && !this.resolvedLanguage && this.language) this.setResolvedLanguage(this.language);
        usedCallback(e);
      });
    } else {
      usedCallback(null);
    }
  }

  reloadResources(lngs, ns, callback) {
    const deferred = defer();
    if (typeof lngs === 'function') {
      callback = lngs;
      lngs = undefined;
    }
    if (typeof ns === 'function') {
      callback = ns;
      ns = undefined;
    }
    // without languages: the current ones and every language the backend loaded or tried to load for this
    // instance and its clones (they share the connector), so a periodic reload of a backend also covers the
    // languages a clone loaded on demand
    if (!lngs) {
      const requested = Object.keys(this.services.backendConnector.state).map((name) => name.split('|')[0]);
      lngs = [...new Set([...(this.languages || []), ...requested])].filter((l) => l !== 'cimode');
    } else if (isString(lngs)) {
      // a code passed in goes to the backend as it is: refused as in loadLanguages()
      if (isRefusedLanguageCode(this, lngs)) lngs = [];
    } else {
      lngs = lngs.filter((l) => !isRefusedLanguageCode(this, l));
    }
    if (!ns) ns = this.options.ns;
    if (!callback) callback = noop;
    this.services.backendConnector.reload(lngs, ns, err => {
      deferred.resolve(); // not rejecting on err (as err is only a loading translation failed warning)
      callback(err);
    });
    return deferred;
  }

  use(module) {
    if (!module) throw new Error('You are passing an undefined module! Please check the object you are passing to i18next.use()')
    if (!module.type) throw new Error('You are passing a wrong module! Please check the object you are passing to i18next.use()')

    // a second backend, detector, i18nFormat or formatter replaces the first one
    const setModule = (type) => {
      if (this.modules[type] && this.modules[type] !== module) {
        const msg = `use: this ${type} replaces the ${type} passed to an earlier use() call; only one ${type} is used per instance`;
        // use() mostly runs before init() has set up the logger (and debug), so the warning waits for init()
        if (this.isInitializing || this.isInitialized) this.logger.warn(msg);
        else (this.pendingWarnings = this.pendingWarnings || []).push(msg);
      }
      this.modules[type] = module;
    };

    if (module.type === 'backend') {
      setModule('backend');
    }

    if (module.type === 'logger' || (module.log && module.warn && module.error)) {
      this.modules.logger = module;
    }

    if (module.type === 'languageDetector') {
      setModule('languageDetector');
    }

    if (module.type === 'i18nFormat') {
      setModule('i18nFormat');
    }

    if (module.type === 'postProcessor') {
      this.services.postProcessors[module.name] = module;
    }

    if (module.type === 'formatter') {
      setModule('formatter');
    }

    if (module.type === '3rdParty') {
      this.modules.external.push(module);
    }

    return this;
  }

  // puts server-rendered resources into the store and switches to the server's language, each once
  // (react-i18next useSSR, next-i18next). Sets the same flags those wrote directly before.
  hydrate(resources, lng) {
    // a clone shares its parent's store (one clone per request on a server): like useSSR, leave it alone
    if (this.options.isClone) return this;
    if (!this.services.resourceStore) {
      this.logger.warn('hydrate: call init() first, the instance has no resource store yet');
      return this;
    }
    if (resources && !this.initializedStoreOnce) {
      this.services.resourceStore.data = resources;
      // add the namespaces, so a language change loads all of them
      Object.values(resources).forEach((lngResources) => {
        Object.keys(lngResources).forEach((ns) => {
          if (!this.options.ns.includes(ns)) this.options.ns.push(ns);
        });
      });
      this.initializedStoreOnce = true;
      this.isInitialized = true;
    }
    if (lng && !this.initializedLanguageOnce) {
      this.changeLanguage(lng);
      this.initializedLanguageOnce = true;
    }
    return this;
  }

  setResolvedLanguage(l) {
    if (!l || !this.languages) return;
    if (['cimode', 'dev'].includes(l)) return;
    for (let li = 0; li < this.languages.length; li++) {
      const lngInLngs = this.languages[li];
      if (['cimode', 'dev'].includes(lngInLngs)) continue;
      if (this.store.hasLanguageSomeTranslations(lngInLngs)) {
        this.resolvedLanguage = lngInLngs;
        break;
      }
    }
    if (!this.resolvedLanguage && !this.languages.includes(l) && this.store.hasLanguageSomeTranslations(l)) {
      this.resolvedLanguage = l;
      this.languages.unshift(l);
    }
  }

  changeLanguage(lng, callback) {
    this.isLanguageChangingTo = lng;
    const deferred = defer();
    this.emit('languageChanging', lng);

    const setLngProps = (l) => {
      this.language = l;
      this.languages = this.services.languageUtils.toResolveHierarchy(l);
      // find the first language resolved language
      this.resolvedLanguage = undefined;
      this.setResolvedLanguage(l);
    };

    const done = (err, l) => {
      if (l) {
        if (this.isLanguageChangingTo === lng) {
          setLngProps(l);
          this.translator.changeLanguage(l);
          this.isLanguageChangingTo = undefined;
          this.emit('languageChanged', l);
          this.logger.log('languageChanged', l);
        }
      } else {
        this.isLanguageChangingTo = undefined;
      }

      deferred.resolve((...args) => this.t(...args));
      if (callback) callback(err, (...args) => this.t(...args));
    };

    const setLng = lngs => {
      // if detected lng is falsy, set it to empty array, to make sure at least the fallbackLng will be used
      if (!lng && !lngs && this.services.languageDetector) lngs = [];
      // a refused code is skipped like an unsupported one: the detector's next code, else the fallback
      // language, else none (fallbackLng: false leaves the language unset). With supportedLngs the input is
      // matched as before ('de-DE;q=0.9' gives 'de'); only an unsafe match is refused, which only
      // nonExplicitSupportedLngs can return ('de-<x>' for a supported 'de')
      const { supportedLngs } = this.options;
      if (lngs && !supportedLngs) {
        const accepted = [].concat(lngs).filter((c) => !isRefusedLanguageCode(this, c));
        if (accepted.length < [].concat(lngs).length) lngs = accepted;
      }
      // depending on API in detector lng can be a string (old) or an array of languages ordered in priority
      const fl = isString(lngs) ? lngs : lngs && lngs[0];
      let l = this.store.hasLanguageSomeTranslations(fl) ? fl : this.services.languageUtils.getBestMatchFromCodes(isString(lngs) ? [lngs] : lngs);
      if (supportedLngs && isRefusedLanguageCode(this, l)) l = this.services.languageUtils.getBestMatchFromCodes([]);

      if (l) {
        if (!this.language) {
          setLngProps(l);
        }
        if (!this.translator.language) this.translator.changeLanguage(l);

        this.services.languageDetector?.cacheUserLanguage?.(l);
      }

      this.loadResources(l, err => {
        done(err, l);
      });
    };

    if (!lng && this.services.languageDetector && !this.services.languageDetector.async) {
      setLng(this.services.languageDetector.detect());
    } else if (!lng && this.services.languageDetector && this.services.languageDetector.async) {
      const callbackApi = callbackApiOf(this.services.languageDetector);
      if (callbackApi === false || (callbackApi === undefined && this.services.languageDetector.detect.length === 0)) {
        this.services.languageDetector.detect().then(setLng);
      } else {
        this.services.languageDetector.detect(setLng);
      }
    } else {
      setLng(lng);
    }

    return deferred;
  }

  // `fixedOpts` (optional 4th arg) carries options that are tied to the
  // bound t function rather than to the resolution of any single call:
  //
  //   - `scopeNs?: string[]`
  //       Full namespace list the bound t was created for (e.g. the array
  //       passed to `useTranslation(['nsA','nsB'])`). Used *only* by the
  //       selector path to decide whether `path[0]` should be rewritten as
  //       a namespace prefix. Resolution semantics are unchanged: the bound
  //       `ns` (a single primary string) still drives `Translator.translate`.
  //       This decouples selector ns-detection from resolution scope so a
  //       react-i18next hook called with multiple namespaces can route
  //       `t($ => $.secondary.foo)` correctly *without* turning every
  //       `t('foo')` lookup into a multi-ns fallback chain.
  //       See the v25.8.19 selector rule in `src/selector.js`.
  getFixedT(lng, ns, keyPrefix, fixedOpts) {
    const scopeNs = fixedOpts?.scopeNs;
    const fixedT = (key, opts, ...rest) => {
      let o;
      if (typeof opts !== 'object') {
        o = this.options.overloadTranslationOptionHandler([key, opts].concat(rest));
      } else {
        o = { ...opts };
      }

      o.lng = o.lng || fixedT.lng;
      o.lngs = o.lngs || fixedT.lngs;
      // Detect per-call explicit `ns` BEFORE auto-filling from fixedT.ns, so the
      // selector can prefer call-level ns over the bound scopeNs.
      const explicitCallNs = o.ns !== undefined && o.ns !== null;
      o.ns = o.ns || fixedT.ns;
      if (o.keyPrefix !== '') o.keyPrefix = o.keyPrefix || keyPrefix || fixedT.keyPrefix;

      // keysFromSelector must be called after o.ns is resolved above, so that namespace
      // rewriting uses the effective namespace (e.g. the one fixed by getFixedT) rather
      // than the raw global ns array from this.options. Precedence for selector
      // ns-detection (highest first):
      //   1. `o.ns` if the caller passed it explicitly on this call
      //   2. `scopeNs` if the bound t carries it (the hook's full ns list)
      //   3. `o.ns` populated from fixedT.ns / this.options
      // This decouples selector path[0] matching from resolution scope. `o.ns`
      // continues to drive `Translator.translate` resolution unchanged.
      const selectorOpts = { ...this.options, ...o };
      if (Array.isArray(scopeNs) && !explicitCallNs) selectorOpts.ns = scopeNs;
      if (typeof o.keyPrefix === 'function') o.keyPrefix = keysFromSelector(o.keyPrefix, selectorOpts);
      const keySeparator = this.options.keySeparator || '.';
      let resultKey
      if (o.keyPrefix && Array.isArray(key)) {
        resultKey = key.map(k => {
          if (typeof k === 'function') k = keysFromSelector(k, selectorOpts);
          return `${o.keyPrefix}${keySeparator}${k}`
        });
      } else {
        if (typeof key === 'function') key = keysFromSelector(key, selectorOpts);
        resultKey = o.keyPrefix ? `${o.keyPrefix}${keySeparator}${key}` : key;
      }
      return this.t(resultKey, o);
    };
    if (isString(lng)) {
      fixedT.lng = lng;
    } else {
      fixedT.lngs = lng;
    }
    fixedT.ns = ns;
    fixedT.keyPrefix = keyPrefix;
    return fixedT;
  }

  t(...args) {
    if (!this.translator) {
      this.logger.warn('t: called before init(); returning an empty string');
      return '';
    }
    return this.translator.translate(...args);
  }

  exists(...args) {
    return this.translator?.exists(...args);
  }

  setDefaultNamespace(ns) {
    this.options.defaultNS = ns;
    // a clone's translator has its own options object (see cloneInstance)
    if (this.translator?.options) this.translator.options.defaultNS = ns;
  }

  hasLoadedNamespace(ns, options = {}) {
    if (!this.isInitialized) {
      this.logger.warn('hasLoadedNamespace: i18next was not initialized', this.languages);
      return false;
    }
    if (!this.languages || !this.languages.length) {
      this.logger.warn('hasLoadedNamespace: i18n.languages were undefined or empty', this.languages);
      return false;
    }

    const lng = options.lng || this.resolvedLanguage || this.languages[0];
    const fallbackLng = this.options ? this.options.fallbackLng : false;
    const lastLng = this.languages[this.languages.length - 1];

    // we're in cimode so this shall pass
    if (lng.toLowerCase() === 'cimode') return true;

    const loadNotPending = (l, n) => {
      const loadState = this.services.backendConnector.state[`${l}|${n}`];
      return loadState === -1 || loadState === 0 || loadState === 2;
    };

    // optional injected check
    if (options.precheck) {
      const preResult = options.precheck(this, loadNotPending);
      if (preResult !== undefined) return preResult;
    }

    // loaded -> SUCCESS
    if (this.hasResourceBundle(lng, ns)) return true;

    // were not loading at all -> SEMI SUCCESS
    if (!this.services.backendConnector.backend || (this.options.resources && !this.options.partialBundledLanguages)) return true;

    // a passed in lng is a raw code: loadLanguages() stores it under its resolved code (formatted, reduced
    // per `load`), or skips it entirely outside supportedLngs - checking the raw code would wait forever
    const { languageUtils } = this.services;
    const loadLng = !options.lng ? lng : languageUtils.isSupportedCode(lng) && languageUtils.toResolveHierarchy(lng, false)[0];

    // failed loading ns - but at least fallback is not pending -> SEMI SUCCESS
    if ((!loadLng || loadNotPending(loadLng, ns)) && (!fallbackLng || loadNotPending(lastLng, ns))) return true;

    return false;
  }

  loadNamespaces(ns, callback) {
    const deferred = defer();

    // before init() (react-i18next's useTranslation can call it then): nothing to load yet, as in v26,
    // where the options of an instance were empty until init()
    if (!this.options.ns || !this.services.backendConnector) {
      if (callback) callback();
      return Promise.resolve();
    }
    if (isString(ns)) ns = [ns];

    ns.forEach(n => {
      if (!this.options.ns.includes(n)) this.options.ns.push(n);
    });

    this.loadResources(err => {
      deferred.resolve();
      if (callback) callback(err);
    });

    return deferred;
  }

  loadLanguages(lngs, callback) {
    const deferred = defer();

    if (isString(lngs)) lngs = [lngs];
    const preloaded = this.options.preload || [];

    const newLngs = lngs.filter(lng => !preloaded.includes(lng) && !isRefusedLanguageCode(this, lng) && this.services.languageUtils.isSupportedCode(lng));
    // Exit early if all given languages are already preloaded
    if (!newLngs.length) {
      if (callback) callback();
      return Promise.resolve();
    }

    this.options.preload = keepRecentAddedLanguages(this, preloaded.concat(newLngs));
    const done = (err) => {
      deferred.resolve();
      if (callback) callback(err);
    };
    if (this.options.resources && !this.options.partialBundledLanguages) {
      done(null);
      return deferred;
    }
    // only the added languages (with their fallbacks) are read, not all of preload again: a failed read the
    // BackendConnector no longer remembers (it keeps the most recent 1000) would be read again on every call
    const toLoad = [];
    newLngs.forEach((lng) => appendHierarchy(this, toLoad, lng));
    this.services.backendConnector.load(toLoad, this.options.ns, (err) => {
      // as in loadResources(): a language whose first read failed gets its resolved language here
      if (!err && !this.resolvedLanguage && this.language) this.setResolvedLanguage(this.language);
      done(err);
    });

    return deferred;
  }

  dir(lng) {
    if (!lng) lng = this.resolvedLanguage || (this.languages?.length > 0 ? this.languages[0] : this.language);
    if (!lng) return 'ltr';

    try {
      const l = new Intl.Locale(lng)
      if (l && l.getTextInfo) {
        const ti = l.getTextInfo()
        if (ti && ti.direction) return ti.direction
      }
    } catch (e) {/* fall through */}

    const rtlLngs = [
      'ar',
      'shu',
      'sqr',
      'ssh',
      'xaa',
      'yhd',
      'yud',
      'aao',
      'abh',
      'abv',
      'acm',
      'acq',
      'acw',
      'acx',
      'acy',
      'adf',
      'ads',
      'aeb',
      'aec',
      'afb',
      'ajp',
      'apc',
      'apd',
      'arb',
      'arq',
      'ars',
      'ary',
      'arz',
      'auz',
      'avl',
      'ayh',
      'ayl',
      'ayn',
      'ayp',
      'bbz',
      'pga',
      'he',
      'iw',
      'ps',
      'pbt',
      'pbu',
      'pst',
      'prp',
      'prd',
      'ug',
      'ur',
      'ydd',
      'yds',
      'yih',
      'ji',
      'yi',
      'hbo',
      'men',
      'xmn',
      'fa',
      'jpr',
      'peo',
      'pes',
      'prs',
      'dv',
      'sam',
      'ckb'
    ];

    const languageUtils = this.services?.languageUtils || new LanguageUtils(getDefaults()) // for uninitialized usage
    if (lng.toLowerCase().indexOf('-latn') > 1) return 'ltr';

    // the list is lowercase: with cleanCode: false the language part keeps its casing ('AR')
    return rtlLngs.includes(languageUtils.getLanguagePartFromCode(lng)?.toLowerCase()) || lng.toLowerCase().indexOf('-arab') > 1
      ? 'rtl'
      : 'ltr';
  }

  static createInstance(options = {}, callback) {
    const instance = new I18n(options, callback)
    instance.createInstance = I18n.createInstance;
    return instance;
  }

  cloneInstance(options = {}, callback = noop) {
    const forkResourceStore = options.forkResourceStore;
    if (forkResourceStore) {
      options = { ...options };
      delete options.forkResourceStore;
    }
    // preload is not inherited: the parent already loaded it into the shared store, and re-queueing it on every clone's
    // changeLanguage costs languages × namespaces per call (https://github.com/i18next/i18next/issues/2451)
    const mergedOptions = { ...this.options, preload: false, ...options, ...{ isClone: true } };
    const clone = new I18n(mergedOptions);
    // a clone logs through its parent's logger, or a copy of it with its own debug or prefix (its
    // services, translator included, keep the parent's, as before)
    clone.logger = options.debug !== undefined || options.prefix !== undefined
      ? this.logger.clone(options)
      : this.logger;
    const membersToCopy = ['store', 'language'];
    membersToCopy.forEach(m => {
      clone[m] = this[m];
    });
    clone.services = { ...this.services };
    // it sees what its parent registers, also later; what it registers itself stays its own
    clone.services.postProcessors = Object.create(this.services.postProcessors);
    clone.services.utils = {
      ...clone.services.utils,
      hasLoadedNamespace: clone.hasLoadedNamespace.bind(clone),
      reloadResources: clone.reloadResources.bind(clone)
    };
    if (forkResourceStore) {
      // faster than const clonedData = JSON.parse(JSON.stringify(this.store.data))
      const copyData = obj => {
        const copied = Array.isArray(obj) ? [...obj] : { ...obj };
        Object.keys(copied).forEach(k => {
          if (copied[k] && typeof copied[k] === 'object') copied[k] = copyData(copied[k]);
        });
        return copied;
      };
      const clonedData = copyData(this.store.data);
      clone.store = new ResourceStore(clonedData, mergedOptions, this.logger);
      clone.services.resourceStore = clone.store;
    }
    // Ensure interpolation options are always merged with defaults when cloning
    if (options.interpolation) {
      const defOpts = getDefaults();
      const mergedInterpolation = { ...defOpts.interpolation, ...this.options.interpolation, ...options.interpolation };
      const mergedForInterpolator = { ...mergedOptions, interpolation: mergedInterpolation };
      clone.services.interpolator = new Interpolator(mergedForInterpolator, this.logger);
    }
    // the codes the parent was configured with at its init(), plus those in the options given here; not the
    // languages added to the shared store since
    clone.configuredLngs = new Set([...(this.configuredLngs || []), ...configuredLanguageCodes(options)]);
    clone.translator = new Translator(clone.services, mergedOptions);
    clone.translator.on('*', (event, ...args) => {
      clone.emit(event, ...args);
    });
    clone.init(mergedOptions, callback);
    clone.translator.options = mergedOptions; // sync options
    // direct callers of the shared connector's saveMissing() (i18next-http-middleware's missing keys route)
    // keep checking the newest clone, as before; the translators pass the check of their own instance
    clone.translator.backendConnector.newestCloneHasLoadedNamespace = clone.hasLoadedNamespace.bind(clone);

    return clone;
  }

  toJSON() {
    return {
      options: this.options,
      store: this.store,
      language: this.language,
      languages: this.languages,
      resolvedLanguage: this.resolvedLanguage
    };
  }
}

const instance = I18n.createInstance();

export default instance;
