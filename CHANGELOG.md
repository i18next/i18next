## Unreleased

- fix: a lone `.` is refused as a language code, by `isSafeLanguageCode()` and where i18next takes a language from `lng`, `changeLanguage()` or a detector. It names no language: in a path it is the folder above the language folders. The current i18next backends refuse it themselves, so this matters with an older or a custom backend. Codes with a dot in them (`en_US.UTF-8`) work as before.

## 27.2.17

- security: a long value with many unclosed placeholders (`{{{{{{…`) no longer blocks `t()` where a text inserts it unescaped (`{{- name}}`) or as the key of a nesting (`$t({{name}})`). The search for placeholders took time quadratic in the length of the value: about 0.8 and 2 seconds for 64,000 characters. A value in `{{name}}` was affected only with `skipOnVariables: false`. The same holds now for a key, a translation and a `defaultValue`. Which placeholders are filled in does not change. Thanks @stilwel ([GHSA-w4q2-6pcp-m7vr](https://github.com/i18next/i18next/security/advisories/GHSA-w4q2-6pcp-m7vr))
- fix: with `returnObjects`, a child key that contains the namespace separator (`{ "9:00": "Open" }`) keeps its translation, and `saveMissing` reports the whole key in the right namespace. Thanks @RitheshKumar26 ([#2499](https://github.com/i18next/i18next/pull/2499), [#2498](https://github.com/i18next/i18next/issues/2498))
- perf: a placeholder whose formatter options are not closed (`{{x, join(` followed by many format separators) is split in one pass: since 27.2.12 every separator rescanned the format, so a 64 KB key or translation took about 4 seconds. The formats are split as before. Thanks @g4lb ([#2497](https://github.com/i18next/i18next/pull/2497))
- perf(types): a `t()` call with a literal `context` (or a union of literals) first keeps only the keys that contain the context separator followed by that context, instead of matching every key of the namespace. One call with a union of 50 contexts on a namespace of about 5,000 keys failed with TS2589 on TypeScript 5.0 to 7.1 and now compiles. Keys, errors and return types are unchanged; a `string`, template or `any` context is checked as before. Thanks @UnexpectedLobster ([#2496](https://github.com/i18next/i18next/pull/2496), [#2482](https://github.com/i18next/i18next/issues/2482))
- fix(types): `read`, `create` and `readMulti` of `BackendModule` return `unknown` instead of `void`, as their return value is used with `callbackApi: false`: `@typescript-eslint/no-misused-promises` no longer reports a backend that returns promises. A function declared as `void` that does `return backend.read(...)` no longer compiles: call it without the `return`. Thanks @ferferga ([#2501](https://github.com/i18next/i18next/pull/2501), [#2503](https://github.com/i18next/i18next/issues/2503))

## 27.2.16

- security: a value in the `defaultValue` (also its plural forms) or `joinArrays` of `$t()` options no longer adds a placeholder or a nesting there. The nested `t()` reads these options as text, so with `$t(list, { "joinArrays": "{{sep}}" })` a `sep` of `{{- other}}` wrote the value of `other` unescaped although escaping was on, and a `$t(key)` in a value, also one next to the translation's own text (`"${{amount}}"` with an `amount` of `t(key)`), nested that key. With `skipOnVariables` (the default) such an option is now left out of the nested call, which then shows the key; the placeholders and nestings the translation writes there, and what a `missingInterpolationHandler` writes back, stay. Reproduced back to 21.10.0. Thanks @juckchang ([GHSA-5xg9-f724-hv46](https://github.com/i18next/i18next/security/advisories/GHSA-5xg9-f724-hv46))
- fix: a number as `defaultValue` in `$t()` options no longer throws (`$t(missing, { "defaultValue": 5 })`), and with a prefix and suffix without regex characters (`__n__`) the placeholders the translation writes in `defaultValue` are kept, as they are with `{{ }}`

## 27.2.15

- fix(types): a per-call `keyPrefix` on the `t` of `getFixedT` / `useTranslation` types a single selector (an array of selectors still gets the bound prefix), and `keyPrefix: ''` (no prefix) type-checks with a selector and with a string key: `t($ => $.close, { keyPrefix: '' })` no longer fails to compile. The selector is checked against the per-call prefix, so a key that is missing under it (or under one member of a union of prefixes) is a type error, as it is missing at runtime. Under `enableSelector: 'strict'`, which types no string prefix, only `''` is typed per call. Thanks @OahMada ([react-i18next#1955](https://github.com/i18next/react-i18next/issues/1955))

## 27.2.14

- perf: `t()` of a text without a placeholder no longer resets the interpolation regexps, about 20% faster; the output does not change. Thanks @g4lb ([#2494](https://github.com/i18next/i18next/issues/2494))
- fix: a formatter of a `{{- var}}` that catches the error of a nested `t()` no longer leaves the `{{var}}` placeholders before it unfilled

## 27.2.13

- security: a `t()` call with `interpolation` options of its own no longer leaves them on the interpolator the instance shares with its clones. A value that cannot become a string (an object with a `toString` key from a JSON body, for example) threw before they were put back, so later `t()` calls of the instance and its clones ran with that call's `escapeValue: false` or `escape`; options that made the interpolator's setup throw (a `prefix` that is not a string) did the same. And a nested `$t()` put the instance's options back early: with `escapeValue: false` on the instance, a `$t(key, { "defaultValue": "{{var}}" })` inside the text lost the call's `escapeValue: true` (since 27.2.3; react-i18next's `Trans` passes it). Thanks @0xluk3 ([GHSA-8wxj-2q28-5gvw](https://github.com/i18next/i18next/security/advisories/GHSA-8wxj-2q28-5gvw))
- fix: a formatter, a `missingInterpolationHandler`, a value's `toString` or an `escape` function that calls `t()` no longer restarts the scan of the string: a `{{var}}` inside a value stays literal under `skipOnVariables`, and a formatter module that calls `t()` with `alwaysFormat` no longer loops on a missing variable
- fix: a key of many segments no longer throws or holds `t()` for long: with about 100,000 segments (`a.b.c…`) `t()` and `exists()` threw `RangeError: Maximum call stack size exceeded`, and below that the lookup of flat keys took time quadratic in the length of the key. That lookup now joins at most 100 segments into flat keys: a whole flat key and a nested path still resolve at any length, a flat key of more than 100 segments below a nested object (`ignoreJSONStructure`) no longer does, and the check behind the debug warning about `{{-` in nesting options runs only with `debug` ([#2493](https://github.com/i18next/i18next/issues/2493))
- perf: the built-in formats and formats added with `addCached` use one formatter for every value of a placeholder, not only when `formatParams` names it: `t('total', { val })` with `{{val, number}}` built a new `Intl.NumberFormat` for each new `val`, 6x slower per call (13x for `datetime`). Other values of the call still get their own formatter, as they can be formatter options. A formatter added with `addCached` gets the value as the argument of the function it returns; one that reads it from its options instead now sees the first value. Thanks @felipe1fan ([#2492](https://github.com/i18next/i18next/issues/2492))

## 27.2.12

- fix: a space before the next format separator and parentheses inside a formatter option no longer break the format: `{{val, currency(USD) , uppercase}}` writes "$1,234.50" instead of the raw "1234.5" (the option was read as `USD)`), and `{{v, join(separator: ' (or) ')}}` passes `' (or) '` instead of `''`, also when the option contains the separator (`' (a), '`). Thanks @Asimmirzac ([#2490](https://github.com/i18next/i18next/pull/2490))
- fix: the format separator inside the options of a format in nesting no longer cuts the format in two: `$t(key, join(separator: ', '))` passes `', '` to the formatter instead of `''`. In nesting and in `{{…}}`, a parenthesis in a quoted option value (`suffix(text: '(')`) no longer takes the next format into the options; a quote starts a value only right after `(`, `:` or `;`, so an apostrophe in a word stays text.
- fix: with a backend that answers synchronously (`read` returning a value, or calling its callback right away), an error thrown by a `loaded` listener or a load callback no longer stops the reads of the other namespaces: every namespace is read and the callback of `init` or `loadNamespaces` still runs, then the first error is thrown on. Since 27.2.0 a backend returning a value stopped there, leaving the remaining namespaces unread and the `init` callback never called; a synchronous callback backend always had.
- fix: `loadLanguages()` reads only the languages it adds, not all of `preload` again, and keeps the 1000 most recent codes it added in `preload` (the codes `init()` got stay). With codes from requests and the default `supportedLngs: false`, every code stayed in `preload`, and once more than 1000 reads had failed, each `loadLanguages()` call read the forgotten ones again. A code that left `preload` is added and loaded again the next time `loadLanguages()` gets it.
- fix: `loadResources(lng)` and `reloadResources(lngs)` refuse a language code that is not configured and that `isSafeLanguageCode()` rejects, as `changeLanguage()` and `loadLanguages()` do since 27.0.0: it does not reach the backend, and `loadResources()` loads the current language instead.

## 27.2.11

- fix: a fractional formatter option reaches the formatter as written: `{{value, scale(factor: 0.5)}}` passes `0.5` instead of `0` (since 21.6.14), and `1.5` passes `1.5` instead of `1`. Thanks @pcbeingused33 ([#2488](https://github.com/i18next/i18next/pull/2488))

## 27.2.10

- fix: a formatter option that is empty or only whitespace in quotes stays a string instead of becoming `NaN`: `{{name, join(separator: ' ')}}` passes `' '` to the formatter, so a custom `join` writes "Anna Smith" instead of "AnnaNaNSmith". Thanks @arba-octo ([#2485](https://github.com/i18next/i18next/pull/2485))
- perf: `t()` runs the natural-language key check only for a key that contains the namespace separator, instead of twice on every call. With the default separators `t()` is about 30% faster; the results do not change. Thanks @ximex ([#2486](https://github.com/i18next/i18next/issues/2486))
- perf: without `debug`, `t()` looks a missing key up once instead of twice. The second lookup only fed the debug warning about flat JSON, so output and logs do not change. Thanks @ximex ([#2487](https://github.com/i18next/i18next/issues/2487))

## 27.2.9

- fix: `t('item', { count: 2n })` picks the plural form instead of throwing `TypeError: Cannot convert a BigInt value to a number`: a BigInt `count` (as some database drivers return for `COUNT(*)`) is converted to a number for `Intl.PluralRules`, `{{count}}` still gets the BigInt, and `0n` looks up `_zero` like `0`. Above `Number.MAX_SAFE_INTEGER` the form follows the rounded number. Thanks @Asimmimx ([#2484](https://github.com/i18next/i18next/pull/2484))

## 27.2.8

- fix(types): a `t()` call with `context` looks the key up along its own path in the namespace it names, instead of matching it against every key of every namespace. With several large namespaces each such call cost up to millions of type instantiations and could fail with TS2589, a literal `context: 'x'` soonest. A context value without a key is still an error, as since 25.9.0 ([#2482](https://github.com/i18next/i18next/issues/2482))
- fix: a language code without subtags gets its language part in the same casing as a code with subtags: with `supportedLngs: ['en-US']`, `'EN'` (from `?lng=EN` or a capitalised cookie) matches `'en-US'` like `'en'` and `'EN-GB'` already did, instead of falling back to `fallbackLng`, and `dir('AR')` returns `'rtl'` where `Intl.Locale` has no `getTextInfo()`. Thanks @anishkun ([#2483](https://github.com/i18next/i18next/pull/2483))
- fix: `dir()` also returns `'rtl'` for `'AR'` or `'AR-EG'` with `cleanCode: false` where `Intl.Locale` has no `getTextInfo()` (Node.js 22, some browsers)

## 27.2.7

- fix: `addResource`, and with it `saveMissing` writing to the store, keeps a key below a number, a boolean or an array's `length` flat, like it already did below a string, instead of throwing `Cannot create property` or `Invalid array length`. A request to `i18next-http-middleware`'s `missingKeyHandler` with `{"a":5,"a.b":"x"}` got a 500 from that throw.

## 27.2.6

- fix: an empty plural default value counts, like `defaultValue: ''`: `t('key', { count: 0, defaultValue_zero: '', defaultValue_other: '{{count}} items' })` returns `''` instead of "0 items", and saveMissing saves `''` for a form given as `''` (`key_zero` too) instead of another form's text. A form without its own default saves `defaultValue`, then the `other` default, instead of the default resolved for the current count. Thanks @arba-octo ([#2480](https://github.com/i18next/i18next/pull/2480))

## 27.2.5

- fix(types): `LoggerModule`'s `log`, `warn` and `error` take one array, the way i18next calls them (`log(args)`); they were typed with rest parameters, so a logger typed to spread `...args` got the array as its only argument. Loggers typed either way still compile.
- fix(types): `I18nFormatModule` declares the members i18next calls: `init`, `parse`, `addLookupKeys`, `handleAsObject` and `getResource`, all optional. It declared only `type`, so an object-literal i18n format with these members failed to compile.

## 27.2.4

- fix(types): `BackendModule.create` takes the parameters i18next passes it: a backend with `callbackApi: true` gets `create(languages, namespace, key, fallbackValue, callback, options)`, one with `callbackApi: false` gets `create(languages, namespace, key, fallbackValue, options)` and may return a promise. The types declared only the first four parameters, so a required fifth or sixth parameter failed to compile and an object-literal backend could not take them at all. One rare case now fails: a `create: (...args) => other.create(...args)` that forwards to a `create` typed with exactly four parameters. The doc comments of `read` and `readMulti` now describe their promise form (`read(language, namespace)` returning the data or a promise of it), which the types already accepted.
- fix(types): `getFixedT()` takes its fourth parameter, `{ scopeNs }`, the full list of namespaces the returned `t` is bound to, which selector keys use to find a namespace prefix; lookups still use `ns` (react-i18next's `useTranslation` passes it).
- fix(types): the doc comment of `saveMissingPlurals` says `@default true`, the runtime default since the option came in 10.3.0, not `false`.

## 27.2.3

- fix: a variable in the options of a nested `$t(key, { "name": "{{name}}" })` is escaped once. With the default `escapeValue: true` it was escaped for HTML before the options were parsed and again by the nested `t()`, so `Tom & Jerry` came out as `Tom &amp;amp; Jerry` (and react-i18next's `Trans` has shown `Tom &amp; Jerry` since 17.1.10, with `escapeValue: false` too). These variables are now escaped for the options' JSON, whatever `escapeValue` is, and the nested `t()` escapes them like the values of a direct call; `defaultValue` and `joinArrays` there, which it does not interpolate, stay escaped once. A value with `"`, `'`, `\` or a line break no longer breaks the options, with `escapeValue: false` a value can no longer inject options such as `lng`, and with `skipOnVariables` a `{{placeholder}}` inside a value is no longer interpolated a second time. The warning added in 26.0.6 now covers `{{- var}}` in these options, the one form still inserted unescaped, instead of `escapeValue: false`.

## 27.2.2

- fix: `setDefaultNamespace()` works on a clone. A clone's translator keeps its own options object, so the call changed `i18n.options.defaultNS` while `t()` kept using the old default namespace. i18next-http-middleware hands every request a clone, so `req.i18n.setDefaultNamespace()` did nothing there. ([#2106](https://github.com/i18next/i18next/discussions/2106))
- fix: `supportedLngs` works in any casing. Every other language code is formatted (`pt-br` to `pt-BR`, `EN` to `en`, all lowercase with `lowerCaseLng`), but `supportedLngs` was compared as written, so `supportedLngs: ['pt-br']`, `['EN']`, or `['pt-BR']` with `lowerCaseLng: true` refused that language and fell back. They are now compared in that formatted form (also by `loadLanguages()`), while `options.supportedLngs` stays as written. ([#1791](https://github.com/i18next/i18next/discussions/1791))
- fix(types): resources typed with named `interface`s get their nested keys. The key types only walked into objects with an index signature, which a type alias has and an interface does not, so `t('nested.key')` failed with TS2345 while `t('nested')` compiled. Interfaces now give the same keys as type aliases, so `t('nested')` without `returnObjects` is rejected for them too. ([#2326](https://github.com/i18next/i18next/discussions/2326))
- fix(types): typed keys work with `strictNullChecks: false`. Without strict null checks `undefined` passes `extends string`, so the key prefix, namespace and context checks took a missing `keyPrefix`, `ns` or `context` for a value: `t('title')` was rejected (only `t('ns:title')` compiled), `t()` returned `string`, and react-i18next's `Trans` accepted no `i18nKey`. A new type test project compiles with `strictNullChecks: false`; with strict null checks the types resolve as before. ([#2085](https://github.com/i18next/i18next/discussions/2085))

## 27.2.1

- fix: a variable passed as `undefined` renders as an empty string when its placeholder has a format too (`{{amount, number}}`), as `{{amount}}` already did. The placeholder stayed in the result with the default `skipOnVariables: true`, and debug mode logged "missed to pass in variable" with either setting. Thanks @Vineet829 ([#2479](https://github.com/i18next/i18next/pull/2479))

## 27.2.0

- fix: an error thrown by a load callback or a listener (the callback of `init`, `changeLanguage`, `loadNamespaces` or `loadLanguages`, or a `languageChanged` / `loaded` listener) is no longer handed back to the backend connector as if the read had failed. With a backend whose `read` returns a value or a promise, the connector got that error a second time: the namespace that had loaded was marked as failed, `failedLoading` was emitted with your error and the count of running reads dropped to -1. The error now reaches your app: it is thrown from the call that started the load for a `read` that returns a value, and it is an unhandled rejection for a `read` that returns a promise, which ends a Node.js process unless you handle `unhandledRejection`. Thanks @SudeepGowda55 ([#2477](https://github.com/i18next/i18next/pull/2477))
- fix: when a load callback throws, the other callbacks waiting for the same namespaces are still called and the `loaded` event is still emitted, and the error is thrown on after that. A second `loadNamespaces()` for the same namespace never called back before.
- fix: `addResourceBundle(lng, ns, resources, true, true)` overwrites numbers and booleans too. Only strings were replaced, so `{ n: 0 }` stayed 0 after adding `{ n: 5 }`, and adding an object where the bundle had a number, boolean or null threw `Cannot create property ... on number`, also without `overwrite`. With `overwrite`, a number, boolean or null now also replaces a nested object, as a string already did. Thanks @SudeepGowda55 ([#2476](https://github.com/i18next/i18next/pull/2476))
- fix: with `keySeparator: false`, a namespace separator inside the key after the namespace is kept. `t('common:errors:required')` looked up `'errorsfalserequired'` instead of the flat key `'errors:required'` that i18next-cli extracts (also for a selector like `$ => $.common['errors:required']`), and reported the missing key under that name. This dates back to 11.3. Thanks @SudeepGowda55 ([#2478](https://github.com/i18next/i18next/pull/2478))

## 27.1.5

- fix: `off(event, listener)` removes a listener added with `once()`. `once()` registers a wrapper, so `off()` with the listener itself found nothing and the listener still ran on the next event. A `once()` listener is now also removed before it runs, so one that emits the same event again (like calling `changeLanguage()` from `languageChanged`) or throws runs only once. Thanks @SudeepGowda55 ([#2475](https://github.com/i18next/i18next/pull/2475))

## 27.1.4

- fix(types): with `enableSelector`, assigning a `t` function to a wider `TFunction` (`TFunction<'ns'>` to `TFunction<'ns', string>` or `TFunction<Namespace>`, or a key prefix to a wider one) failed with TS2590 "Expression produces a union type that is too complex to represent" once the namespaces had about 600 top-level keys together. This started in 26.3.3. Selector results for JSON arrays that mix arrays with objects or strings also keep the inner arrays as arrays. Thanks @reckter ([#2474](https://github.com/i18next/i18next/pull/2474))

## 27.1.3

- security: a language code named after a property every object inherits (`hasOwnProperty`, `isPrototypeOf`, `toLocaleString`, `__defineGetter__`, ...) made the backend connector throw `obj[k].push is not a function` when its load finished. A language detector passes such a code on from a request (`?lng=hasOwnProperty`), and with an asynchronous backend nothing caught the throw, so one request ended a Node.js server process (in a browser, `init()` never resolved). Now these codes load like any other unknown language. Thanks @superbot-helper ([GHSA-q76c-gcvw-89x9](https://github.com/i18next/i18next/security/advisories/GHSA-q76c-gcvw-89x9))
- fix: with an object `fallbackLng`, a language code named like an `Object.prototype` property (`constructor`, `toString`, `hasOwnProperty`, `constructor-US`) gets the `default` fallback instead of making `t()`, `exists()`, `getFixedT()` and `changeLanguage()` throw `fallbackCodes.forEach is not a function`. Thanks @cyphercodes ([#2473](https://github.com/i18next/i18next/pull/2473), [#2472](https://github.com/i18next/i18next/issues/2472))

## 27.1.2

- security: language codes and namespaces that come from requests no longer grow the memory of a server without end. The backend connector kept one entry per failed load, so that it does not read it again, and the language hierarchy and plural rule caches kept one entry per language code. With the default `supportedLngs: false`, every made-up language a detector found (`?lng=xx1`, `?lng=xx2`, ...) or every made-up namespace requested from i18next-http-middleware's `getResourcesHandler` added about 180 bytes for good. Now only the most recent 1000 failed loads are kept (an older one is read again when it is needed), and both caches are emptied at 1000 codes, as the formatted language codes already were. Pairs with i18next-http-middleware 3.10.1 ([GHSA-mjcw-gfh6-3cxm](https://github.com/i18next/i18next-http-middleware/security/advisories/GHSA-mjcw-gfh6-3cxm)).

## 27.1.1

- perf: `t()` skips the interpolation and nesting regexp scans when the text has no interpolation or nesting prefix, about 6-14% faster for short texts and up to 75% for long ones. The output does not change. Thanks @g4lb ([#2469](https://github.com/i18next/i18next/pull/2469))

## 27.1.0

- feat: when the plural form selected for `count` is missing, `t()` uses the `_other` form of the same language before the next fallback language, as CLDR does ([lateral inheritance](https://www.unicode.org/reports/tr35/#Lateral_Inheritance)), instead of returning the key. Current CLDR data gives French, Spanish, Italian and Portuguese a `many` form for exact millions, so files with only `_one` and `_other` showed the key (or the fallback language) for `count: 1000000`. The plain key still comes first, so `key` + `key_other` keeps resolving `key`; with a context, `key_<context>_other` comes before `key_other`; ordinals use `_ordinal_other`; and `defaultValue_other` is used after `defaultValue`. A form filled in from `_other` is no longer reported as missing (`saveMissing`, `missingKeyHandler`, `exists()`). Thanks @TenPotatoes ([#2468](https://github.com/i18next/i18next/issues/2468))

## 27.0.1

- fix: each cached format keeps at most 1000 formatters, dropping the oldest when full. This covers the built-in formats (number, currency, datetime, relativetime, list) with the default `cacheInBuiltFormats: true`, and formats added with `addCached`. The cache key holds all `t()` options, including the interpolated values, so every new amount, date or name added a formatter that was never released: about 50 MB per 100k values, growing without end in a long-running server. A dropped formatter is made again from the same language and options, so the output does not change. Thanks @liustack ([#2467](https://github.com/i18next/i18next/pull/2467)).

## 27.0.0

**This is a major breaking release.** It changes defaults that most setups had to override, gives every instance its own logger and post-processors, refuses language codes that look like markup or paths, and removes options that were broken or had no effect. 26.7 warned in debug mode about most of the runtime changes. The [migration guide](https://www.i18next.com/misc/migration-guide#v26.x.x-to-v27.0.0) has the details; to keep the v26 behavior where an option exists:

```js
i18next.init({
  fallbackLng: 'dev', // or better your source language: there is no implicit 'dev' any more
  returnEmptyString: true, // an empty translation is a translation again
  cleanCode: false, // keep codes without a region as they are ('EN' stays 'EN')
});
```

```ts
declare module 'i18next' {
  interface CustomTypeOptions {
    strictInterpolationChecks: false;
    returnEmptyString: true;
  }
}
```

### Changed defaults

- `fallbackLng` defaults to `false` instead of `['dev']`. Without a `fallbackLng`, i18next no longer requests `dev` from the backend (`/locales/dev/translation.json` with i18next-http-backend), and `saveMissing` sends missing keys for the current language instead of `dev`. With `supportedLngs` and no `fallbackLng`, an unsupported language leaves `language` and `languages` unset, as `fallbackLng: false` already did. Set `fallbackLng` to your main language, or to `'dev'` for the previous behavior.
- `returnEmptyString` defaults to `false`: an empty translation falls back like a missing value (to the fallback language, the default value or the key), as `null` already does. i18next-cli writes `''` for untranslated keys in the other languages, which now fall back instead of rendering blank. An explicit `''` default from code still counts: `t('key', '')` and `t('key', { defaultValue: '' })` return `''`. Set `returnEmptyString: true` (in `init()` and in `CustomTypeOptions`) if an empty translation is meant to render nothing, for example for a Locize project with "preserve empty strings" on.
- Language codes without a region get their canonical casing, as codes with one already did: `'EN'` becomes `'en'`. Only the casing changes: aliases like `tl`, `iw` or `eng` stay as they are (`'TL'` becomes `'tl'`), and so do codes that are not BCP 47 (`en_US`, `my_custom`). i18next 26.7.0 and 26.7.1 warned that v27 turns `iw` into `he` or `tl` into `fil`; that was wrong and 26.7.2 corrects it. `iw`, `tl` and the like stay as they are. Set `cleanCode: false` to keep codes without a region exactly as they are. `cleanCode` is deprecated.
- types: `strictInterpolationChecks` defaults to `true`: `t()` needs the options for a string with variables, so a `{{name}}` cannot be left out of a call. Type a wrapper around `t()` with `ParseKeysWithoutVariables`, declare the variables `interpolation.defaultVariables` fills in with `defaultVariables` in `CustomTypeOptions`, or set `strictInterpolationChecks: false` to keep the v26 types (also for ICU and MF2 messages, whose arguments are required either way). The fixes below close the gap plural keys left.
- types: `returnEmptyString` defaults to `false` in `TypeOptions` too, so a key whose value is `''` is typed as the key.

### Changed behavior

- The logger and the post-processors belong to the instance. `use()` of a logger or a post-processor on one instance no longer changes the others, and the `init()` of one instance no longer rewires the logging of all of them. An instance from `createInstance()` does not see what the default `i18next` instance (or any other) registered: call `use()` on each instance. A clone (`cloneInstance()`) keeps its parent's logger and post-processors, also those its parent registers later, and what it registers itself stays its own. A plugin that calls `use()` from its own `init()` (the Locize InContext editor) registers right away, as before. `services.logger` stays the instance's logger, with `forward()`. In debug mode, a `postProcess` name that is not registered on the instance logs a warning.
- An object or an array without `returnObjects` is handled like a missing key: `t()` returns the default value if one is passed, else the key (with `appendNamespaceToMissingKey`, `parseMissingKeyHandler` and the post-processors applied), instead of the sentence `key '... (en)' returned an object instead of string.`, which ended up in the UI. It is not saved as missing, since the key exists. The debug warning stays, and `returnedObjectHandler` still decides what is returned when it is set (`` returnedObjectHandler: (key) => `key '${key}' returned an object instead of string.` `` brings a sentence back).
- `addResources()` keeps every value: numbers, booleans and objects were dropped silently, only strings and arrays were added.
- The default escape no longer escapes `/`: `'$10/month'` stays `'$10/month'` instead of `'$10&#x2F;month'`, and dates in react-i18next's `Trans` no longer render as `17&#x2F;12&#x2F;2025` ([discussion 2199](https://github.com/i18next/i18next/discussions/2199)). `&`, `<`, `>`, `"` and `'` are still escaped, which covers HTML text and quoted attributes; a `/` cannot end either. Update snapshots that contain `&#x2F;`, or pass your own `interpolation.escape` to keep escaping it.
- A language code from `lng`, `changeLanguage()`, a language detector or `loadLanguages()` that does not have the shape of `isSafeLanguageCode()` (letters, digits, `-`, `_`, `@` and `.`, no `..`, at most 128 characters) is refused unless it is configured: listed in `supportedLngs`, in a `fallbackLng` that is not a function or in `preload`, or a language in `resources`, as given to `init()`. `changeLanguage()` continues as with an unsupported code: with the detector's next code, else the fallback language, else none (with `fallbackLng: false`, a code refused at `init()` leaves `language` unset); `loadLanguages()` skips it. With `supportedLngs`, the input is matched as before (`'de-DE;q=0.9'` still gives `'de'`), and only an unsafe match is refused, which only `nonExplicitSupportedLngs` can return (`'de-<x>'` for a supported `'de'`). Without `supportedLngs`, a detector that returned `"><img src=x onerror=alert(1)>` made that string `i18next.language`, which apps put into `<html lang>`, and backends were asked to load it. BCP 47, POSIX (`en_US.UTF-8@euro`, `sr@latin`) and private-use codes (`en-x-pirate`) pass; to use a code with other characters (`+`, spaces, `/`), list it in `supportedLngs`. In debug mode a refused code logs a warning.
- `createInstance(options)` merges the defaults right away, without initializing: before `init()`, `instance.options` has the defaults, `getFixedT()` no longer throws (`t()` returns `''` until `init()`), and `debug: true` already shows the warnings before `init()`. `init()` still tells the options you set from the defaults, so a `keySeparator` or `nsSeparator` passed to `createInstance()` counts as set by you ([#2426](https://github.com/i18next/i18next/issues/2426)). `loadNamespaces()` before `init()` does nothing and calls back, as it did for an instance without options.
- `keySeparator: false` means flat keys only: a lookup no longer splits a key at the text `false` (`t('nestedfalsec')` returned the value of `nested.c`), and a selector path is joined with `.` like a key prefix, so selectors work on the flat keys (`$ => $['a.b']` and `$ => $.a.b` look up the flat key `'a.b'`; `$ => $.nested.c` no longer resolves `nested`, then `c`). types: with `keySeparator: false` in `CustomTypeOptions`, the keys are the flat keys (no `nestedfalsec` keys), a key containing `false` is no longer split, and `keyPrefix` takes the parts of the flat keys before a `.`, which is how `getFixedT()` joins it (`'nested'` for `'nested.c'`). A key prefix combined with selectors is not typed for flat keys.

### Removed

- The dotted language in the resource store calls: `getResource('en.translation.key')`, `addResource('en.translation.key', value)` and `addResourceBundle('en.translation', resources)`. Pass language, namespace and key as separate arguments; `addResource()`, `addResources()` and `addResourceBundle()` throw a `TypeError` for the dotted form. A language code with a `.` (`de_DE.UTF-8`) is now a language like any other.
- `interpolation.prefixEscaped`, `suffixEscaped`, `nestingPrefixEscaped` and `nestingSuffixEscaped`, which were inserted into the RegExp unescaped. Pass the literal delimiters as `prefix`, `suffix`, `nestingPrefix` and `nestingSuffix`.
- types: `compatibilityJSON` (it had no effect since v24).
- types: the option types of plugins. `locizeLastUsed` is declared by locize-lastused (5.1.0 and later). `ReactOptions` stays importable from `'i18next'` but is empty: react-i18next fills it in (17.1.13 and later, and 18), so the `react` options are checked when react-i18next is in the program.
- types: the `_` and `$` helpers in `typescript/t.d.ts` and `typescript/options.d.ts` (`$FirstNamespace`, `_ValueOf` and 84 more) are no longer importable; every declaration of those files counted as exported. The other types of those files (`TOptionsBase`, `TFunctionSignature`, `ParseTReturn`, ...) are now exported on purpose. If you imported one of the hidden helpers, please open an issue: exporting it again does not break anything.
- The root `index.js`, a CommonJS shim that the `exports` map made unreachable.

### Support

- Node.js 22 or later (`engines`); CI tests 22, 24 and 26.
- The build targets ES2020 (Chrome and Edge 80, Firefox 80, Safari 14, Opera 67, Samsung Internet 13) instead of browserslist `defaults`, which moved with every update of the browser data. The output is the same as 26.7's.
- TypeScript `^5 || ^6 || ^7`, unchanged.

### Kept

- Backends and async language detectors without `callbackApi` still work; i18next guesses their calling convention from the number of parameters and logs a deprecation warning in debug mode.
- `isInitialized`, `initializedStoreOnce` and `initializedLanguageOnce` stay writable, so react-i18next 17's `useSSR` and next-i18next's Pages Router work with 27. Writing them is deprecated: call `hydrate()`.
- `services.backendConnector.backend` stays readable.

### Type fixes for `strictInterpolationChecks`

- fix(types): with `strictInterpolationChecks`, a plural key no longer switches the check off. Without `count` a plural key like `item` (`item_one`, `item_other`) has no value of its own, and the `string` it resolved to hid the variables of every other key in a union: `(key: 'greeting' | 'item') => t(key)` and `(key: ParseKeys<'ns'>) => t(key)` compiled as soon as the namespace had a plural key, while the same wrapper without one failed. Now such a call is checked against the plural forms, ordinal ones and `'ns:item'` keys included: `t('item')` needs `count` when the forms use it, and a wrapper over a union with a plural key fails as it does without one. To migrate, pass `count`, or type the wrapper with `ParseKeysWithoutVariables`.
- fix(types): with `strictInterpolationChecks`, a call with options needs the variables of a plural key's forms too: `t('item', { defaultValue: 'x' })` and `(key: 'plain' | 'item') => t(key, { defaultValue: 'x' })` need `count` when the forms use it, as `t('item')` does. Before, any options object turned the check off for a plural key without `count`. Without the flag the options types are unchanged.
- fix(types): `ParseKeysWithoutVariables` leaves out a key whose ordinal forms take `count`, and keeps a key that has its own value next to its plural forms, since `t()` returns that value without `count`.
- fix(types): `t('ns:item')` for a plural key without `count` returns `string`, as `t('item')` does, instead of `never`.

## 26.7.2

- fix: the debug-mode deprecation warning for a language code without a region no longer says that v27 replaces aliases. 26.7.0 and 26.7.1 warned that v27 turns `'iw'` into `'he'` or `'tl'` into `'fil'` and asked you to rename them. v27 only gives such codes their canonical casing (`'EN'` becomes `'en'`, `'IW'` becomes `'iw'`), so `iw`, `tl`, `eng` and similar codes stay as they are. If you renamed them because of that warning, you can keep or restore the old codes. The warning now only appears when the casing changes.

## 26.7.1

- fix: `reloadResources()` retries the bundles that failed to load. The load queue skipped them also when reloading, so a language whose first load failed (a backend or network outage at startup) stayed missing. i18next-http-backend 4.0.8, i18next-chained-backend 5.0.7 and i18next-locize-backend 10.0.5 reload through `reloadResources()` with i18next 26.7, so their `reloadInterval` no longer recovered from such a failure, as their own reload did before.
- fix: `reloadResources()` without languages reloads the current languages and every language the backend loaded or tried to load, for the instance and its clones, as the API docs describe ("pass languages and namespaces if you don't want to reload all"). It reloaded only the current languages, so on a server (one clone per request with i18next-http-middleware) a backend's `reloadInterval` never refreshed the languages loaded for requests. It never requests `cimode`. With languages given, nothing changes.

## 26.7.0

The last 26.x minor before v27, which follows in about a week. It adds the APIs v27 builds on, and with `debug: true` it warns wherever a setup relies on something v27 changes. Most of the v27 defaults are existing options, so you can try them now:

```js
i18next.init({
  debug: true, // prints the warnings below
  fallbackLng: 'en', // v27: fallbackLng defaults to false, set your source language (no implicit 'dev')
  returnEmptyString: false, // v27 default: an empty string falls back like a missing key
  cleanCode: true, // close to v27, which canonicalizes codes without a region ('EN' becomes 'en')
});
```

```ts
declare module 'i18next' {
  interface CustomTypeOptions {
    strictInterpolationChecks: true; // v27 default
    returnEmptyString: false; // v27 default
  }
}
```

The other v27 changes (`/` no longer escaped in values, a logger and post-processors per instance, the key instead of a sentence for an object hit, the dotted-language store calls and `*Escaped` options removed) have no switch; the debug warnings below show where they apply.

- feat: with the default `skipOnVariables: true`, a missing interpolation variable is now logged in debug mode, once per string and variable: `missed to pass in variable name for interpolating Hello {{name}}`. The raw `{{name}}` reached the UI without any log line, even with `debug: true`, because the warning only ran with `skipOnVariables: false`. A variable passed as `undefined` and a `missingInterpolationHandler` still log nothing.
- feat: `i18next.hydrate(resources, lng)` puts resources rendered on the server into the store and changes to the server's language, each only the first time. It does what react-i18next's `useSSR` did by writing `resourceStore.data`, `options.ns`, `isInitialized`, `initializedStoreOnce` and `initializedLanguageOnce` directly, and sets the same flags, so integrations can switch to it and stay compatible with code that still reads or writes them. On a clone it does nothing, as `useSSR` does: a clone shares its parent's store (one clone per request with i18next-http-middleware). Called before `init()`, it logs a warning and changes nothing.
- feat: `services.utils.reloadResources()` lets a backend reload its bundles through i18next (as `i18next.reloadResources()`, with retries and the `loaded` event), instead of calling `backendConnector.read()` and `loaded()` itself as the `reloadInterval` of i18next-http-backend and i18next-chained-backend does. Without languages (no `lng`, no detector, the default `fallbackLng`), `reloadResources()` reloads nothing instead of throwing `Cannot read properties of undefined (reading 'forEach')`; a backend that also reloads `preload` passes its languages.
- feat: backends and async language detectors can declare their calling convention with `callbackApi` (an instance or static property). `true`: `read(language, namespace, callback)`, `create(languages, namespace, key, fallbackValue, callback, options)` and `detect(callback)`; `false`: they return a promise or a value, and `create` gets the options as its fifth argument. Without it, i18next keeps guessing from the number of parameters (`Function.length`), which default and rest parameters change: i18next-chained-backend's `create(..., clb = () => {}, opts = {})` has length 4 and never got its options (`isUpdate`), and i18next-http-backend's callback form of `create` has length 5, the length reserved for the callback-less form. Guessing is deprecated: in debug mode an unmarked backend or async detector logs a deprecation warning, once per `init()`.
- feat: `isSafeLanguageCode(code)` is exported for plugins that take a language from a request, a URL or storage: letters, digits, `-`, `_`, `@` and `.` (no `..`), at most 128 characters, not a prototype key. It is not a BCP 47 check, so `en_US`, `zh_Hant_TW`, `sr@latin` and `de_DE.UTF-8` pass; markup, slashes and spaces do not. The language detector, i18next-http-middleware and i18next-http-backend each have their own rule today.
- feat: `use()` logs a warning in debug mode when a second backend, language detector, `i18nFormat` or formatter replaces the first one; only one of each is used per instance, and losing an ICU setup this way was silent. As `use()` usually runs before `init()`, the warning is printed once `init()` has set up the logger.
- feat(types): `ParseKeysWithoutVariables<Ns, KPrefix>`, the keys `t()` takes without options: their string has no variables, and a plural key is left out when its forms take `count`. A wrapper typed with it, like `(key: ParseKeysWithoutVariables<'common'>) => t(key)`, compiles with `strictInterpolationChecks` without a cast.
- feat(types): `defaultVariables` in `CustomTypeOptions` declares the variables `interpolation.defaultVariables` fills in at runtime (`defaultVariables: { appName: string }`). They become optional in the `t()` options, also with `strictInterpolationChecks`; passed, they keep their type.
- feat(types): `interpolationFormatSeparator` in `CustomTypeOptions` for a custom `interpolation.formatSeparator`: the types split `{{price, currency}}` at a hard-coded `,`, so with `formatSeparator: ';'` the format was not recognized. The per-call `skipInterpolation` option is typed, and `returnedObjectHandler` may return a value (what it returns is what `t()` returns; it was typed as returning `void`).
- feat(types): `SelectorFn`, `ApplyTarget`, `ConstrainTarget` and `GetSource` are exported on purpose, under their current names. react-i18next imports them for `Trans`; they were importable only because every declaration in the type files counts as exported.
- fix(types): with `nsSeparator: false` in `CustomTypeOptions`, the key union no longer contains `nsfalsekey`-style keys for the other namespaces, and a key that contains the text `false` (`isfalsey`) is no longer split at it, which typed its `t()` result as `never`.
- fix: with clones (i18next-http-middleware makes one per request), `saveMissing` now checks that the namespace is loaded for the instance that misses the key. Each `cloneInstance()` pointed the parent's `services.utils.hasLoadedNamespace` at the new clone, and the backend connector, which all clones share, used that one: a key missing in one request was not saved (`did not save key ... as the namespace ... was not yet loaded`) while a newer request was still loading its language, and the parent's `services.utils` answered for the newest clone. A clone's `services.utils` is now bound to the clone, and the parent keeps its own. A direct `services.backendConnector.saveMissing()` call, like the missing keys route of i18next-http-middleware, still checks the newest clone (follow-up to [#1413](https://github.com/i18next/i18next/issues/1413)).
- fix: `dir()` without a language (before `init()`, or with no language resolved) returns `'ltr'` instead of `'rtl'` ([discussion #2135](https://github.com/i18next/i18next/discussions/2135)).
- fix: `t()` before `init()` returns an empty string, as typed (with a warning when debug logging is already on); it returned `undefined`.
- fix: `off('a b', listener)` removes the listener from both events, as `on('a b', listener)` adds it to both. It looked for an event named `'a b'`, so `once('a b', listener)` never removed its listener and ran it on every event.
- deprecate: dotted languages in the resource store calls (`getResource('en.translation.key')`, `addResource('en.translation.key', value)`, `addResourceBundle('en.translation', resources)`) log a deprecation warning in debug mode; they are removed in v27. Pass language, namespace and key as separate arguments.
- deprecate: `interpolation.prefixEscaped`, `suffixEscaped`, `nestingPrefixEscaped` and `nestingSuffixEscaped` (inserted into the RegExp unescaped) log a deprecation warning in debug mode and are marked `@deprecated`; they are removed in v27. Pass the literal delimiters as `prefix`, `suffix`, `nestingPrefix` and `nestingSuffix`.
- deprecate: `compatibilityJSON` is marked `@deprecated` (it has no effect since v24) and removed from the types in v27.
- deprecate: a language code without a region that v27 canonicalizes differently logs a deprecation warning in debug mode: `'EN'` stays `'EN'` today and becomes `'en'` in v27, `'iw'` becomes `'he'`. `cleanCode: true` already lower-cases them.
- deprecate: when `fallbackLng` is not set, the first request for the default fallback language `dev` (loading it, or saving missing keys to it) logs a notice in debug mode: v27 defaults to `fallbackLng: false` and no longer requests `dev`. Set `fallbackLng` to your source language, or to `'dev'` to keep the current behavior.
- deprecate: in debug mode, a language code that comes from `lng`, `changeLanguage()` or the language detector, is not configured (`supportedLngs`, `fallbackLng`, `preload` or the resources) and fails `isSafeLanguageCode` logs a deprecation warning, once per code: without `supportedLngs`, a detector that returns `"><img src=x onerror=alert(1)>` makes that string `i18next.language`, and apps put it into `<html lang>`. Nothing changes in 26.7; v27 is planned to refuse such codes and continue as with an unsupported code. Language codes are still not bound to a format.
- deprecate: the logger and post-processors are shared by all instances in v26 and per instance from v27 (clones keep their parent's). In debug mode, an instance that runs a post-processor only another instance registered with `use()` logs a deprecation warning (call `use()` on this instance too), and a non-clone `init()` that replaces the logger another instance set with `use()` logs one through that logger.
- deprecate: in debug mode, a value with a `/` under the default escape logs that v27 no longer escapes `/` (`$10/month` renders as `$10&#x2F;month` today; not with `escapeValue: false`, where react-i18next's `Trans` escapes one call itself and decodes the entities afterwards), and an object or array hit without `returnObjects` logs that v27 returns the key instead of the sentence `key '... (en)' returned an object instead of string.`.
- chore: the package is published from a `files` whitelist instead of `.npmignore`, which had to mirror every local or secret file by hand. The tarball is unchanged. The root `i18next.js` and `i18next.min.js` (copies of `dist/umd/`, still published for the unversioned unpkg URLs) are built by `npm run build` and no longer tracked in git.
- ci: the public types are checked on TypeScript 5.0, the lowest version of the peer range.

## 26.6.0

- feat(types): new `strictInterpolationChecks` type option (default `false`). With `strictInterpolationChecks: true` in `CustomTypeOptions`, `t()` needs its options for a string with `{{variables}}`: for `'Hello {{name}}!'`, `t('greeting')` is a type error and `t('greeting', { name })` compiles. Left out, the variable reaches the UI as the raw `{{name}}` placeholder. This applies to string keys, selectors, selector arrays and `getFixedT`, and with `strictKeyChecks` also to `t(key, defaultValue)`. Without the flag nothing changes. With the flag on, a wrapper that passes on a key type (`(key: ParseKeys<'ns'>) => t(key)`, or a generic `K extends ParseKeys`) no longer compiles without options, as the variables of its string are not known there. `parseInterpolation: 'icu'` and `'mf2'` require their arguments as before. Thanks @Alex0007 ([#2465](https://github.com/i18next/i18next/pull/2465)).
- fix(types): an array of selectors with a plural member now requires `count`, as a single selector does since v25.9.0. Without `count`, i18next skips the plural member at runtime, so `t([($) => $.item, ($) => $.plain])` returned the `plain` value while typed as the plural forms. An array of selectors with `defaultValue` now returns the literal values and the default value (`'a' | 'b' | 'x'`) instead of `string`. Thanks @Alex0007 ([#2465](https://github.com/i18next/i18next/pull/2465)).

## 26.5.12

- fix: with `keySeparator: false` or a custom separator like `'::'`, a nested interpolation value that is `0`, `false` or `''` is now inserted. `'You have {{stats.unread}} unread messages'` with `{ stats: { unread: 0 } }` kept the raw `{{stats.unread}}` placeholder (or became `''` with `skipOnVariables: false`), also for formatted values like `{{order.total, currency(USD)}}` and for nested `defaultVariables`: a falsy value was looked up again with the configured separator, which does not split `stats.unread`. The default `'.'` separator was not affected. When the same name exists both nested and as a flat dotted key (`{ a: { b: 0 }, 'a.b': 'flat' }`), the nested `0`, `false` or `''` now wins, as a truthy one already did; a nested `null` still falls back to the flat key. Thanks @nk-batman21 ([#2464](https://github.com/i18next/i18next/pull/2464)).
- fix: `cloneInstance({ forkResourceStore: true })` no longer changes the options object it is given. It deleted `forkResourceStore` from it, so reusing the same object for a second clone silently shared the parent's resource store (adding a resource to that clone also changed the parent), and frozen options threw a `TypeError`. Clones without `forkResourceStore` are unchanged. Thanks @edsonsims ([#2463](https://github.com/i18next/i18next/pull/2463)).
- perf(types): a selector `t(($) => ...)` (`enableSelector: true` / `'strict'`) no longer filters the whole namespace, and no longer does it again for every distinct `context` value. To drop keys without anything to select, the filtered type looked at the filtered keys of every nested object, down to the leaves, also for the branches the selector does not read. It now decides from the source value. With 10,000 keys in 100 groups, one call went from 3.3M type instantiations (1.7s) to 0.85M (0.8s), and ten calls with ten contexts from 21.7M (8.8s) to 1.05M (0.9s), on TypeScript 6. Selected values are unchanged for context, plural, ordinal, nested and array keys, with three side effects: a type error on a selector now shows the type as `FilterKeysObject<{ ...source keys }, Context>` instead of the filtered object, an object whose values are all `null` or `undefined` (`{ x: null }`) is kept as `{}` instead of being dropped, and a `null` key next to its plural forms (`foo: null`, `foo_one`, `foo_other`) is typed as the plural value instead of `never`. Thanks @GabrielVooDB ([#2462](https://github.com/i18next/i18next/issues/2462)).

## 26.5.11

- fix: a nested `false`, `0` or `''` is now returned when a flat key with the same dotted name also exists. With `{ a: { b: false }, 'a.b': 'flat' }`, `getResource('en', 'translation', 'a.b')` and `t('a.b')` returned `'flat'`: the nested result was checked for truthiness, so these present values fell through to the flat-key lookup. Without such a flat key they were already returned. A nested `null`, which is not a valid lookup by default (`returnNull: false`), still falls back to the flat key. Thanks @lprnmns ([#2461](https://github.com/i18next/i18next/pull/2461)).

## 26.5.10

- fix: when none of the detected languages is in `supportedLngs`, the best match no longer picks a different language whose code only starts with the same letters. The last fuzzy check took any supported code starting with the language part, so with `supportedLngs: ['en', 'fil-PH']` a Finnish user (`fi-FI`) got Filipino instead of the fallback language, and `ha` (Hausa) picked `haw-US` (Hawaiian). Other regions of the same language still match as before (`de-CH` → `de-DE`, `pt-PT` → `pt-BR`, `fil` → `fil-PH`). Compatibility note: a two-letter code no longer matches a supported three-letter code that extends it, like `ar` → `arz-EG`, `sw` → `swh-KE` or `no` → `nob-NO`; list the two-letter code in `supportedLngs` (or map it with `fallbackLng`) if you relied on that. Thanks @Pharex38 ([#2460](https://github.com/i18next/i18next/pull/2460)).

## 26.5.9

- fix: nested lookups no longer resolve to methods inherited from the prototype, like `constructor`, `toString` or `map`. Only the top level was guarded, so `{{constructor}}` was treated as missing, but `{{user.constructor}}` rendered the function source (with a class instance, the full source code of the class), and `{{user.toString}}`, `{{items.map}}` or a class method like `{{user.greet}}` did the same. The same lookup is used for translation keys when `ignoreJSONStructure` is on (the default): a nested key named like an inherited method that is missing in the current language (`t('roles.constructor')` with `roles.constructor` only in the fallback language) returned `function Object() { [native code] }` instead of falling back, and `exists('roles.valueOf')` returned `true`. These keys are now missing, so the fallback language, `missingInterpolationHandler`, `saveMissing` and the missing key handler apply as for any other missing key. Getters defined on a class (`{{user.fullName}}` with `get fullName()`) still work. Nested lookups also no longer walk into the prototype via `__proto__`, so `{{user.__proto__.constructor}}` no longer prints the class source either. Thanks @Pharex38 ([#2459](https://github.com/i18next/i18next/pull/2459)).

## 26.5.8

- fix: arrays returned with `joinArrays` now get the same resolved details as strings. The joined value was extended with `lastKey` in the place of the resolved lookup, so with `postProcessPassResolved` a post processor got no `usedLng`, `usedNS` or `exactUsedKey` (`t('steps', { joinArrays: ' / ' })` reported `undefined/undefined:undefined`). This affected the subliminal post processor used by the locize InContext editor, which could not map a joined array to its key. The nesting recursion guard did not get the parent key either, so arrays that nest each other (`listA: ['a', '$t(listB)']`, `listB: ['b', '$t(listA)']`) threw `Maximum call stack size exceeded`. They now stop at the guard, as strings do. An `i18nFormat` plugin with `handleAsObject` and `parse` also no longer throws `Cannot read properties of undefined (reading 'usedNS')` on joined arrays. Thanks @nk-batman21 ([#2458](https://github.com/i18next/i18next/pull/2458)).

## 26.5.7

- fix: with the default `cacheInBuiltFormats: true`, built-in formats now also work when the `t()` options contain a BigInt or a circular object. The cache key was built with `JSON.stringify` over all options, including the interpolation values, which throws on those, so every built-in format in that call returned the raw value: `t('num', { val: 12345678901234567890n })` with `'Total: {{val, number}}'` returned `'Total: 12345678901234567890'` instead of `'Total: 12,345,678,901,234,567,890'`, and passing an object with a back-reference (like an ORM entity) left all numbers, dates and lists of that call unformatted. When the key cannot be built, the value is now formatted without the cache, as with `cacheInBuiltFormats: false`. This also applies to formatters added with `addCached`. Other calls still use the cache as before. Thanks @nk-batman21 ([#2457](https://github.com/i18next/i18next/pull/2457)).

## 26.5.6

- fix: `cloneInstance({ forkResourceStore: true })` now copies the resources at every level. It copied them only down to the namespace objects, so nested keys and arrays stayed shared with the original instance: `addResource()` with a nested key (`fork.addResource('en', 'translation', 'greeting.hello', 'Hi')`) or a deep `addResourceBundle()` on the fork also changed the original instance and every other fork. Flat keys were already isolated. Forking a large store takes a bit longer: with 300k keys in nested groups, about 11 ms instead of 3 ms per fork. Clones without `forkResourceStore` still share the store as before. Thanks @nk-batman21 ([#2456](https://github.com/i18next/i18next/pull/2456), follow-up to [#2270](https://github.com/i18next/i18next/issues/2270)).

## 26.5.5

- fix: with the default `skipOnVariables: true`, a `{{placeholder}}` inside a value inserted with an unescaped `{{- var}}` now stays literal, as it already did for `{{var}}`. The escape pass ran after the unescaped values were written and scanned them again, so `t('{{- a}}', { a: '{{b}}', b: 'c' })` returned `'c'` instead of `'{{b}}'`. With pre-built HTML that carries user text, like `t('You may contact {{name}} at {{- emailHTML}}.', { name, emailHTML })`, that text could pull another variable of the same `t()` call into the output. Results with `skipOnVariables: false`, and values without placeholders, are unchanged. Compatibility note: a `{{- var}}` value whose placeholders were meant to be filled from the same `t()` call now keeps them literally; `skipOnVariables: false` restores the old behavior. Thanks @nk-batman21 ([#2455](https://github.com/i18next/i18next/pull/2455), reported in [#1595](https://github.com/i18next/i18next/issues/1595#issuecomment-814611747)).

## 26.5.4

- fix: with the default `skipOnVariables: true`, a `{{placeholder}}` inside an interpolated value now stays literal also when the same placeholder appears later in the translation. Each value was written with `String.replace`, which replaces the first copy of the placeholder text, and that could be the copy inside an earlier value: `t('{{name}} has {{count}} items', { name: '{{count}}', count: 5 })` returned `'5 has {{count}} items'` instead of `'{{count}} has 5 items'`. The value is now written at the position of the matched placeholder. Results with `skipOnVariables: false` are unchanged. Thanks @nk-batman21 ([#2454](https://github.com/i18next/i18next/pull/2454), reported in [#1595](https://github.com/i18next/i18next/issues/1595#issuecomment-814609503)).
- fix: with `useRawValueToEscape: true`, a non-string value in an unescaped `{{- var}}` placeholder or with `escapeValue: false` no longer throws `val.replace is not a function`; it is converted to a string like any other value.

## 26.5.3

- fix(types): with the selector API, a plural key now requires `count` also when the call passes an explicit `ns`. `t(($) => $.item)` already failed without `count`, but `t(($) => $.item, { ns: 'items' })` compiled, although at runtime it looks up `item` instead of `item_one` / `item_other` and returns the key. It now fails the same way, also with `ordinal: true`, `defaultValue`, an `ns` array, a key prefix and `i18n.t`. Calls with `count`, `context`, `returnObjects: true` and arrays of selectors, as well as return types, are unchanged. Thanks @nyarthan ([#2452](https://github.com/i18next/i18next/pull/2452)).

## 26.5.2

- fix(types): on TypeScript 7, a `t()` call with a missing, misspelled or wrongly typed option now reports that option again (`Property 'album' is missing`, `Type 'string' is not assignable to type 'number'`), as TypeScript 5 and 6 do. TypeScript 7 elaborated the error against the default-value signature instead and ended in `'{ count: 3; albm: "Summer"; }' is not assignable to type 'string'`: on a failed call TypeScript explains the last of the equally matching signatures, and TypeScript 7 sorts the 3-element `[key, defaultValue, options?]` last. It is now written as two signatures, `[key, defaultValue]` and `[key, defaultValue, options]`. This affects the default key checks with i18next `{{name}}` messages as well as `parseInterpolation: 'icu'` and `'mf2'`. Which calls compile, their return types and the error positions are unchanged on TypeScript 5.9, 6 and 7.

## 26.5.1

- perf(types): type-checking `t()` calls against a large namespace is no longer quadratic in the number of keys. TypeScript does not cache `keyof` of an object type, and the types rebuilt the union of all keys of a namespace once per key while building the key union, and again in every `t()` call to look up the return type. Both now use a cached key union, and a literal key is looked up directly instead of being intersected with every key. With 5,000 keys in one namespace and one call per key, the check time went from 14.8s to 1.1s (TypeScript 6); with 1,000 keys from 0.75s to 0.27s. Keys, return types and errors are unchanged.
- perf(types): the selector API (`enableSelector: true` / `'strict'`) with `context` is no longer quadratic in the size of an object. To decide which keys a context keeps, the types scanned all keys of the object once for every key, also when TypeScript checks the selector with `context` widened to `string`. With 1,000 keys plus one context variant each, a namespace took 18.7s and failed with "Type instantiation is excessively deep and possibly infinite" (TS2589); 2,500 and more ran out of memory. The context variants of an object are now collected once, in one pass over its keys: 1,000 keys check in 0.69s, 5,000 in 3.1s. Long keys (whole sentences with `keySeparator: false`) work as before. Selected values and errors are unchanged.

## 26.5.0

- feat(types): `parseInterpolation: 'icu'` and `parseInterpolation: 'mf2'` type `t()` options from the message's ICU MessageFormat arguments (i18next-icu) or MessageFormat 2 variables (i18next-mf2), so ICU and MF2 users no longer need `parseInterpolation: false` and lose argument checking. Missing, misspelled and wrongly typed arguments fail, and so does leaving out the options for a message with arguments (`t('greeting')`); that error names the missing arguments. Opt-in, default `true` is unchanged.
  - ICU: `{name}` takes `string | number`, `{n, number}`, `plural` and `selectordinal` take `number`, `{d, date}` and `{t, time}` take `Date`, `select` takes its case keys or any string (for `other`), and arguments nested in cases are required too. `#` and tags are not arguments, apostrophe quoting is read like intl-messageformat does.
  - MF2: `{$name}` takes `string | number`, a variable annotated with `:number`, `:integer`, `:currency`, `:percent` or `:unit` (inline or through `.input` / `.local`) takes `number`, `:datetime`, `:date` and `:time` take `Date`, `:string` takes `string`, option and markup variables (`minimumFractionDigits=$digits`, `{#link href=$url}`) are required too, `.local` variables are not arguments, and `|quoted literals|` and `\{` escapes are skipped.
  - `interpolationFormatTypeMap` overrides a type by ICU format or MF2 function name, e.g. `date: Date | number` or a custom `uppercase: string`.
  - Applies to `t()`, `getFixedT()`, `i18n.t`, key prefixes, namespaces, the selector API and react-i18next's `Trans` `values`. Messages need literal types, as the resources file from i18next-cli's `types` command has them.
  - Type-check cost with 1,000 messages and one call each: 1.35s instead of 0.86s with `false` (TypeScript 6), 0.5s instead of 0.26s with TypeScript 7. Messages that no call uses cost nothing.
- fix(types): with the default (non-strict) key checks, an options object with a missing or misspelled interpolation variable now reports the missing variable (`Property 'name' is missing`) instead of `'{ nmae: string }' is not assignable to type 'string'` from the default-value overload.

## 26.4.7

- perf: `cloneInstance()` no longer inherits `preload`. `loadResources()` adds every `preload` language to each load, and clones copied `preload` from the parent, so a clone's `init()` and every `changeLanguage()` walked all preloaded languages × all namespaces through `queueLoad()` / `hasResourceBundle()`, although the parent had already loaded them into the shared store. With i18next-http-middleware (one clone + `changeLanguage()` per request), 25 preloaded languages and 20 namespaces, that was most of the per-request CPU: the reproduction from the issue went from ~90 µs to ~10 µs per request, the same as with a single language. A clone now only loads what it uses itself: its `changeLanguage()` no longer waits for parent preload languages that are still loading (the parent's own `init()` still does), and `clone.loadNamespaces()` loads the new namespace for the clone's language and fallbacks instead of every preloaded language. `clone.loadLanguages()` works as before, the parent instance is unchanged, and passing `preload` to `cloneInstance()` keeps the old behavior. Thanks @theMostCuriousHomunculus for the detailed report ([#2451](https://github.com/i18next/i18next/issues/2451)).

## 26.4.6

- fix: a fallback language whose formatted code is already in the hierarchy is no longer added a second time. `toResolveHierarchy()` checked the raw `fallbackLng` value against the list, but the list holds formatted codes, so any fallback written differently from its formatted form slipped through: `lng: 'de-CH'` with `fallbackLng: 'de-ch'` gave `languages` `['de-CH', 'de', 'de-CH']`, and the same happened with `fallbackLng: 'EN'` + `cleanCode`, `lowerCaseLng`, and Intl aliases (`iw-IL` → `he-IL`). Missing keys were looked up in the same language twice. Only exact duplicates are removed; the order is unchanged. Thanks @lprnmns ([#2450](https://github.com/i18next/i18next/pull/2450)).

## 26.4.5

- fix: `hasLoadedNamespace(ns, { lng })` no longer stays `false` forever when the passed in `lng` is loaded under another code, or not at all. It checked the load state of the raw `lng`, but `loadLanguages()` stores a language under its resolved code (`de-ch` → `de-CH`, `de-CH` → `de` with `load: 'languageOnly'`) and skips a `lng` outside `supportedLngs` entirely (only the fallback gets loaded), so that state never got set. react-i18next's `useTranslation(ns, { lng })` then never became ready: with `useSuspense` it kept throwing an already resolved promise and React retried forever (100% CPU, SSR never finished), without it the load effect re-rendered in a loop. It now checks the code the language is actually loaded under, and for a `lng` outside `supportedLngs` only waits for the fallback, which is also what `t()` resolves to. Calls without `lng` and the `precheck` (react-i18next's `bindI18n: 'languageChanging'`) are unchanged ([react-i18next#1934](https://github.com/i18next/react-i18next/issues/1934)).

## 26.4.4

- fix(security): the nesting regexp no longer backtracks exponentially (ReDoS) on an unclosed `$t(`. Its repeated group had overlapping alternatives (`[^()"']+` inside `(?:...)*?`, and inside parentheses `[^()]` also matched quotes), so a string containing `$t(` without a closing `)` made the engine try every way to split the text: about 2x the runtime per extra character, and a ~25 character value hung `t()` for minutes. With the default config this was reachable through any interpolated value (`t('greet', { name: '$t(aaaaaaaaaaaaaaaaaaaaaaaa' })`): escaping does not touch `$`, `t` or `(`, and the `skipOnVariables` check runs the regexp on the interpolated result, so `nest: false` did not help either. Every alternative now starts with a different character (plain char, `"`, `'` or `(`), so there is only one way to match and the cost is linear. Quoted strings and one level of parentheses in nesting options keep working (#2336). The only difference: a lone `"` or `'` inside unquoted parentheses within `$t(...)` is no longer matched. Affects 25.3.3 to 26.4.3. See advisory [GHSA-5jr9-983r-c8x4](https://github.com/i18next/i18next/security/advisories/GHSA-5jr9-983r-c8x4), CVSS 7.5 (`CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`). Thanks to Anisetti Chaitanya Eshwar Prasad for the responsible disclosure.
- fix(security): `nest()` now resolves `$t(...)` in a single pass and no longer nests text that came out of a resolved value. Every nested lookup reset the shared nesting regexp, so the loop started over from the beginning of the string after each match. That had two effects. First, a `$t(...)` inside a variable that the nested lookup deliberately kept literal (default `skipOnVariables: true`) was resolved anyway by the outer loop: with `outer: 'A $t(inner) B'` and `inner: 'Hi {{name}}'`, `t('outer', { name: '$t(secret)' })` rendered the `secret` translation. It now stays `A Hi $t(secret) B`, the same as without the outer nesting; with `skipOnVariables: false` it is still resolved. Second, the cost was quadratic when an unclosed `$t(` preceded many nestings, which matters when an app passes untrusted input as the key itself (`t(userInput)`): 20,000 nestings took ~1.4 s, now ~25 ms. The resolved value is now sliced into the result instead of going through `String.replace`, so `$&`, `` $` ``, `$'` and `$$` stay literal as before (26.4.2).

## 26.4.3

- perf: `ResourceStore.hasLanguageSomeTranslations()` no longer enumerates every key of a large bundle on each call. It ran `Object.keys()` on the whole bundle just to learn whether it had at least one key, and `init()` / `changeLanguage()` reach it three times per instance (once while picking the language, twice via `setResolvedLanguage()`). With large flat bundles and one i18next instance per SSR request reusing the same resources, that showed up as measurable CPU work before any `t()` call. Bundle objects already found non-empty are now remembered in a `WeakSet` shared across instances, so later checks are O(1): 2,000 inits with a 6,800-key bundle went from ~750 ms to ~20 ms, the same as a one-key bundle. Only the non-empty result is cached. No API removes single keys from a bundle, so a non-empty bundle stays non-empty, and empty bundles are re-checked every time, so keys added later (backend loads, `addResource`, `addResourceBundle`, direct or silent changes) count right away. The only edge case: a bundle emptied by hand with `delete` on every key while it is still in the store keeps counting as having translations; use `removeResourceBundle()` for that. Thanks @dmchoi77 for the detailed report ([#2449](https://github.com/i18next/i18next/issues/2449)).

## 26.4.2

- fix: `$&`, `` $` ``, `$'` and `$$` inside a nested value (`$t(key)`) now stay literal. `nest()` handed the resolved value straight to `String.replace` as the replacement argument, so those sequences were read as replacement patterns: `$&` re-inserted the `$t(...)` match, `` $` `` / `$'` inserted the text before / after it, and `$$` collapsed to `$`. Through `t()` the `$&` case was worse than a wrong string: the nested lookup resets the shared nesting regexp, so the re-inserted `$t(...)` was matched again on every pass and `t()` never returned — also under the default `escapeValue: true` when the value arrives via a variable forwarded through nesting options (`$t(key, { "name": "{{name}}" })` with a name containing `$&`). The value is now `$`-escaped at the `String.replace` call, the same guard `interpolate()` already has, and a non-string value returned by a formatter in the nesting chain (`$t(key, myFormat)`) is stringified before that. Nested values are still not HTML-escaped (#854). Thanks @mahirhir ([#2447](https://github.com/i18next/i18next/pull/2447)).

## 26.4.1

- fix(types): the selector-form `keyPrefix` overload of `getFixedT()` is now available under `enableSelector: 'strict'`. Its constraint was gated on `true | 'optimize'` only, so under `'strict'` it collapsed to `never`, the overload dropped out, and the returned `t` silently lost its `keyPrefix` scope (`t(($) => $.deep)` failed with `Property 'deep' does not exist on type '{}'`). The same call already typechecked under `true` and `'optimize'`. Thanks @hovelopin ([#2446](https://github.com/i18next/i18next/pull/2446)).

## 26.4.0

- perf: cache `toResolveHierarchy` results per `(code, fallbackCode)` pair. The hierarchy resolver runs on every `t()` call and calls `Intl.getCanonicalLocales` multiple times, which showed up prominently when profiling render-heavy UIs (e.g. virtualized data grids); with the cache the per-call cost drops from ~886 ns to ~41 ns. The cache is invalidated automatically when `options.fallbackLng` changes (reassignment or in-place array mutation); if you mutate other resolution-relevant options at runtime (`load`, `lowerCaseLng`, `cleanCode`, `nonExplicitSupportedLngs`), call `i18next.services.languageUtils.clearCache()` afterwards. Function-valued `fallbackLng` and per-call array/object `fallbackLng` options are never cached, so dynamic fallbacks keep working as before. Thanks @equaterina ([#2444](https://github.com/i18next/i18next/pull/2444)).
- chore: update all devDependencies (Babel stays on 7.x until `@rollup/plugin-babel` supports 8, eslint on 9.x for neostandard). Removed the unused `coveralls` package (CI uses the Coveralls GitHub Action) and replaced `sinon` with `nise` + `vitest.spyOn` in the v1 compatibility tests, which resolves all open `npm audit` findings (0 vulnerabilities) and should close the dependabot alerts on the lockfile.

## 26.3.6

- fix: allow TypeScript 7 in the optional `typescript` peer dependency range (`^5 || ^6 || ^7`). With `typescript@7.0.2` in a project, `npm install` failed with an `ERESOLVE` peer conflict. The published types are TS7-compatible as-is: every `test/typescript` suite produces identical results under 6.0 and 7.0.2. Reported in [react-i18next#1927](https://github.com/i18next/react-i18next/issues/1927), thanks @andikapradanaarif.

## 26.3.5

- fix: `$t()` nesting options blocks that span multiple lines are now parsed. `nest()` decided where the nested key ends by testing `match[1]` with `/{.*}/`, whose dot does not cross line breaks — so a `$t(key, { ... })` options object containing a newline was treated as having no options, mis-split as formatters, and the nested lookup ran without its options (placeholders stayed unresolved). The nesting regexp itself already matches newlines inside `$t(...)`; adding the `s` (dotAll) flag makes multiline options behave like the single-line form. Thanks @spokodev ([#2440](https://github.com/i18next/i18next/pull/2440)).
- fix: `getUsedParamsDetails` (the `returnDetails: true` path) no longer mutates the passed `replace` object. It wrote `count` straight onto `options.replace` so the returned `usedParams` would include it — a caller reusing one `replace` object across `t()` calls then carried a stale `count` into later interpolations (e.g. a previous call's `count: 5` rendered instead of the current call's value). The details are now built from a copy; `usedParams` still includes `count`. Thanks @spokodev ([#2441](https://github.com/i18next/i18next/pull/2441)).
- fix: with the default `skipOnVariables: true` + `escapeValue: true`, a `{{placeholder}}` carried inside an interpolated value now stays literal even when the value contains escapable characters. The skip logic advanced the regex `lastIndex` by the raw value length, but the escaped text written into the string is longer, so `lastIndex` landed inside the inserted value and a trailing `{{placeholder}}` in it got interpolated — leaking another in-scope variable that should have stayed literal (values without escapable characters were already skipped correctly). The advance now uses the escaped length that is actually written, and the regex-safe `$`-doubling is applied only at the `String.replace` call so it can't distort the length arithmetic. Thanks @spokodev ([#2442](https://github.com/i18next/i18next/pull/2442)).

## 26.3.4

- fix(security): `deepExtend` (used by `addResourceBundle(..., deep, overwrite)`) no longer recurses into inherited properties. It checked key existence with the `in` operator, which walks the prototype chain, so a source key matching an inherited built-in (e.g. `hasOwnProperty`, `toString`) caused recursion into the shared `Object.prototype` function and, with `overwrite: true`, could overwrite e.g. `Object.prototype.hasOwnProperty.call` with a non-callable value — corrupting a shared built-in process-wide (DoS). Existence is now checked with `Object.prototype.hasOwnProperty.call`, so such keys are copied as plain own data instead. This complements the existing `__proto__`/`constructor` guard and is also strictly more correct for an own-property merge. Only affects applications that pass attacker-controlled data with `deep: true` and `overwrite: true`; no standard backend/integration does this. Distinct from CVE-2026-48713 / CVE-2026-48714 (different packages, `setPath` mechanism). See advisory [GHSA-6jcc-5g8w-32mx](https://github.com/i18next/i18next/security/advisories/GHSA-6jcc-5g8w-32mx), CVSS 5.9 (`CVSS:3.1/AV:N/AC:H/PR:L/UI:N/S:U/C:N/I:L/A:H`). Thanks to zx (Jace) @manus-use for the responsible disclosure.

## 26.3.3

- fix(types): selector `t($ => $.arr, { returnObjects: true, context })` on a JSON array of **heterogeneous** objects now preserves each element's full shape (e.g. `{ transKey1: string; transKey2: string }[]`) instead of collapsing to a union of partial element types. Two type-level causes: (1) `FilterKeys` evaluated the whole array element type at once, so `keyof (A | B)` only saw the keys common to every element — it now distributes over the object union and filters each element independently; (2) when TypeScript merges mismatched array element types it injects phantom optional `undefined` keys (e.g. `transKey1_withContext?: undefined` on elements that don't define it), which the context-detection helpers mistook for real context variants — they now skip keys typed as `undefined`. Also adds a dedicated `context` + `returnObjects: true` selector overload using `const Fn` + `ReturnType<Fn>`, so `Target` is no longer collapsed to `unknown` via `ApplyTarget`. Resolves Problem 1 of #2398 (Problem 2 was already fixed on master). Thanks @sauravgupta-dotcom ([#2438](https://github.com/i18next/i18next/pull/2438)). Fixes [#2398](https://github.com/i18next/i18next/issues/2398).

## 26.3.2

- fix: chained formatters with a parenthesised option that contains the format separator (e.g. `join(separator: ', ')`) now work at **any** position in the chain, not just first. Previously the comma-in-parens reassembly only repaired `formats[0]`, so `{{v, uppercase, join(separator: ', ')}}` split the `join(...)` option on the inner comma and never rejoined it, producing corrupt output. Replaced the first-position-only repair with a position-independent pass that re-joins fragments until each open paren closes. Thanks @spokodev ([#2437](https://github.com/i18next/i18next/pull/2437)).

## 26.3.1

- fix(types): `t()` with a `keyPrefix` no longer pollutes its return type with sibling keys' values. A regression in 26.3.0 — the `[Res] extends [never]` guards added to `KeysBuilderWithReturnObjects` / `KeysBuilderWithoutReturnObjects` turned the builders into deferred conditional types, so `KeyPrefix<Ns>` stopped resolving to a literal union and `keyPrefix` inference widened to the whole namespace. Symptom: `useTranslation(ns, { keyPrefix: 'a.b' })` then `t('title')` would resolve to `'<a.b>.title' | '<other.path>.title' | ...` instead of just the scoped value. Affected every `react-i18next` user using `keyPrefix`. Restored to the eager 26.2.0 form. The same-namespace conflict handling from #2434 still works via `_DropConflictKeys` at the merge layer (in `options.d.ts`). Thanks @aaronrosenthal ([#2436](https://github.com/i18next/i18next/pull/2436)).

## 26.3.0

- feat(types): introduce `ResourceNamespaceMap` — a separate mergeable augmentation surface for namespace resource types, designed for monorepos where multiple packages each want to contribute their own namespaces. Previously, every package had to coordinate on a single `CustomTypeOptions.resources` declaration (or fall back to typing dependency namespaces as `any`) because `resources` is a single property of an interface and TypeScript reports TS2717 when two declarations of the same property disagree. The new interface merges naturally across `declare module 'i18next'` blocks, so each package can ship its own `i18next.d.ts` independently. Per-property merge handles same-namespace contributions from multiple packages, and same-key/different-literal conflicts are silently dropped to avoid poisoning `t()` overload resolution. Fully backwards-compatible — existing `CustomTypeOptions.resources` augmentations continue to work, and both surfaces can coexist. Scalar options (`defaultNS`, `returnNull`, `enableSelector`, etc.) still belong on `CustomTypeOptions`. Thanks @sh3xu ([#2434](https://github.com/i18next/i18next/pull/2434)). Fixes [#2409](https://github.com/i18next/i18next/issues/2409).

## 26.2.0

- feat(types): new `parseInterpolation` TypeOption (default `true`). When set to `false` in `CustomTypeOptions`, the type-level extractor stops parsing translation strings for `{{variable}}` patterns. Required by `i18next-icu` users — the default extractor mistakes ICU MessageFormat nested-brace plurals like `{count, plural, one {{count} row} other {{count} rows}}` for an interpolation block and demands a phantom variable name. The flag is type-only; runtime interpolation is governed by `InterpolationOptions` and is unaffected. Fixes [i18next-icu#85](https://github.com/i18next/i18next-icu/issues/85).
- fix(types): expose `enableSelector` on `InitOptions` so `i18next.init({ enableSelector: 'strict' })` typechecks without a module augmentation. The runtime already reads `opts?.enableSelector` from init options; this lands the matching type declaration next to the other selector-resolution knobs. Accepts `false | true | 'optimize' | 'strict'`. Thanks @Faithfinder ([#2431](https://github.com/i18next/i18next/pull/2431))

## 26.1.0

- feat: `enableSelector: 'strict'` (TypeOptions + runtime option). Opt-in mode that drops the flattened-primary form from `NsResource` at the type level — every namespace (primary included) is exposed only under its own key on `$`, uniformly across single- and multi-ns hooks. At runtime, a leading selector path segment matching the scope's namespace list is always rewritten as a namespace prefix, including the primary. Eliminates the silent-miss surface area where `t($ => $.primary.foo)` typechecks but doesn't resolve under the default mode (see [#2429](https://github.com/i18next/i18next/issues/2429)). Backward-compatible: default `enableSelector: false | true | 'optimize'` behavior is unchanged. Note: strict mode is incompatible with the [#2405](https://github.com/i18next/i18next/issues/2405) pattern (keys whose names match sibling namespaces) — those users should stay on default mode.

## 26.0.10

- feat: `getFixedT` accepts a fourth optional `fixedOpts` argument carrying `scopeNs` — the full namespace list the bound `t` was created for. The selector API uses `scopeNs` to detect when a path's first segment is a namespace prefix, **without** changing resolution scope. Resolution still uses the bound `ns` (a single primary string in the typical react-i18next setup), so plain `t('key')` lookups stay isolated to the primary namespace exactly as before — only `t($ => $.secondaryNs.foo)` selectors now route correctly under `useTranslation([nsA, nsB])`. Fixes the runtime side of [#2429](https://github.com/i18next/i18next/issues/2429) for the `react-i18next` default-`nsMode` case. The 4th argument is opt-in: existing 3-arg `getFixedT(lng, ns, keyPrefix)` callers see no behavior change.

## 26.0.9

- fix(types): unformatted interpolation values are now typed as `string | number` (was `string`). i18next stringifies values at runtime, so requiring callers to wrap numbers in `String(...)` for plain `{{var}}` placeholders was unnecessary friction — and could mask the real problem when a non-string value was passed alongside multiple interpolation slots (the `t()` overload resolution would fall through to the 3-arg form and report a confusing "not assignable to string" error against the options object). Typed format specifiers like `{{x, number}}`, `{{x, currency}}`, `{{x, datetime}}`, etc. keep their precise types; this only relaxes the no-format default. The `count` variable remains `number`-only

## 26.0.8

- fix(types): restore the pre-v25.10.4 `ExistsFunction` shape so plain arrow functions can again be assigned to `ExistsFunction`-typed variables (TypeScript cannot infer type predicates through multi-overload assignment). Direct `i18next.exists(key)` calls still narrow `key` to `SelectorKey` — the predicate is now declared inline on `i18n.exists`. Custom wrappers that want the narrowing can type themselves as `typeof i18next.exists` [2425](https://github.com/i18next/i18next/issues/2425)

## 26.0.7

- fix: when a plural lookup misses, the `missingKey` debug log now shows the actual plural-resolved key (e.g. `foo.bar_many` for Polish `count: 14`) instead of the base key — making it obvious which plural category was expected and missing [2423](https://github.com/i18next/i18next/issues/2423)
- chore: drop `@babel/runtime` runtime dependency. The build no longer generates any `@babel/runtime` imports, so the package is unused by consumers. Rollup now uses `babelHelpers: 'bundled'` so any helpers that are ever needed in the future will be inlined rather than imported externally [2424](https://github.com/i18next/i18next/issues/2424)
- chore: stop emitting `dist/esm/i18next.bundled.js`. It was byte-identical to `dist/esm/i18next.js` because no helpers were being imported [2424](https://github.com/i18next/i18next/issues/2424)

## 26.0.6

Security release — all issues found via an internal audit.

- security: warn when a translation string combines `escapeValue: false` with interpolated variables inside a `$t(key, { ... "{{var}}" ... })` nesting-options block. In that narrow combination, attacker-controlled string values containing `"` can break out of the JSON options literal and inject additional nesting options (e.g. redirect `lng`/`ns`). The default `escapeValue: true` configuration is unaffected because HTML-escaping neutralises the quote before `JSON.parse`. See the [security note in the Nesting docs](https://www.i18next.com/translation-function/nesting#security-note-interpolated-values-inside-a-nesting-options-block) for the full pattern and mitigations
- security: apply `regexEscape` to `unescapePrefix` / `unescapeSuffix` on par with the other interpolation delimiters. Prevents ReDoS (catastrophic-backtracking) when a misconfigured delimiter contains regex metacharacters, and fixes silent breakage of the `{{- var}}` syntax when the delimiter contains characters like `(`, `[`, `.`
- security: strip CR/LF/NUL and other C0/C1 control characters from string log arguments to prevent log forging via user-controlled translation keys, language codes, namespaces, or interpolation variable names (CWE-117)
- chore: ignore `.env*` and `*.pem`/`*.key` files in `.gitignore`

## 26.0.5

- fix: `cloneInstance().changeLanguage()` no longer fails to update language state when the target language is not yet loaded — a race between `init()`'s deferred `load()` and the user's `changeLanguage()` could overwrite `isLanguageChangingTo`, causing `setLngProps` to be skipped [2422](https://github.com/i18next/i18next/issues/2422)

## 26.0.4

- fix(types): inline formatting options like `{{price, currency(EUR)}}` are now correctly resolved to their base format type (e.g. `number` for `currency`) instead of falling back to `string` [2378](https://github.com/i18next/i18next/issues/2378)

## 26.0.3

- fix(types): `addResourceBundle` now accepts an optional 6th `options` parameter (`{ silent?: boolean; skipCopy?: boolean }`) matching the runtime API [2419](https://github.com/i18next/i18next/issues/2419)

## 26.0.2

- fix(types): `t("key", {} as TOptions)` no longer produces a type error — the context constraint now bypasses strict checking when `context` is `unknown` (e.g. from `TOptions`) [2418](https://github.com/i18next/i18next/issues/2418)

## 26.0.1

- fix: Formatter no longer crashes when `alwaysFormat` is `true` and no format specifier is present (`format` is `undefined`)
- fix: Formatter now returns `undefined`/`null` values as-is instead of producing `NaN` when the value is missing

## 26.0.0

**This is a major breaking release:**

### Breaking Changes

- **Remove deprecated `initImmediate` option** — the backward-compatibility mapping from `initImmediate` to `initAsync` (introduced in v24) has been removed. Use `initAsync` instead.
- **Remove legacy `interpolation.format` function** — the old monolithic format function (`interpolation: { format: (value, format, lng) => ... }`) is no longer supported. The built-in Formatter (or a custom Formatter module via `.use()`) is now always used. Migrate to the [new formatting approach](https://www.i18next.com/translation-function/formatting) using `i18next.services.formatter.add()` or `.addCached()` for custom formatters.
- **Remove console support notice** — the console support notice introduced in v25.8.0 has been removed, along with the `showSupportNotice` option and all related internal suppression logic (`globalThis.__i18next_supportNoticeShown`, `I18NEXT_NO_SUPPORT_NOTICE` env var). See our blog post for the [full story](https://www.locize.com/blog/i18next-support-notice).
- **Remove `simplifyPluralSuffix` option** — this option was unused by the core PluralResolver (which relies entirely on `Intl.PluralRules`). It only had an effect in the old v1/v2/v3 compatibility layer. The v4 test compatibility layer now defaults to `true` internally.
- **Remove deprecated `@babel/polyfill`** from devDependencies.

### Improvements

- **Code modernization** across all source files:
  - Replace `indexOf() > -1` / `indexOf() < 0` with `.includes()` (~40+ occurrences)
  - Replace `indexOf() === 0` with `.startsWith()` where appropriate
  - Replace `var` with `const`, `'' + object` with `String(object)`, `.substring()` with `.slice()`
  - Replace `.apply(observer, [event, ...args])` with direct call `observer(event, ...args)`
  - Remove unnecessary `.call(this, ...)` in BackendConnector retry logic
  - Fix `array-callback-return` in LanguageUtils `getBestMatchFromCodes`
  - Clean up all stale `eslint-disable` comments from source files
- **EventEmitter**: add `once()` method for one-time event subscriptions
- **Memory leak fix**: move module-level `checkedLoadedFor` cache to Translator instance, preventing cross-instance state leakage
- **TypeScript**: fix `BackendModule` generic parameter naming inconsistency between CJS and ESM type definitions
- **TypeScript**: add `once()` method to `i18n` and `ResourceStore` type interfaces
- **ESLint 9**: migrate from ESLint 8 (airbnb-base) to ESLint 9 flat config with [neostandard](https://github.com/neostandard/neostandard)
- **Vitest 4**: upgrade from vitest 3 to vitest 4, migrate workspace files to `test.projects` config

## 25.10.10

- feat: suppress support notice automatically in production environments (`NODE_ENV=production`)

## 25.10.9

- feat(types): export `SelectorParam<Ns, KPrefix>` helper type — a stable, readable alternative to `Parameters<TFunction<Ns>>[0]` for typing selector function props [2414](https://github.com/i18next/i18next/issues/2414)

## 25.10.8

- fix(types): reorder `TFunctionSelector` overloads so `Parameters<TFunction>` resolves to the general selector signature instead of the branded `SelectorKey` type [2412](https://github.com/i18next/i18next/issues/2412)

## 25.10.7

- feat(types): support typescript 6 to address [https://github.com/i18next/react-i18next/issues/1910](https://github.com/i18next/react-i18next/issues/1910)

## 25.10.5

- feat(types): selector functions as `keyPrefix` in `getFixedT` now provide full type-safe key narrowing — the returned `t` function is scoped to the prefix subtree [2367](https://github.com/i18next/i18next/issues/2367)

## 25.10.4

- feat(types): `exists()` is now a type guard that narrows the key to `SelectorKey`, so a validated key can be passed directly to `t()` [2364](https://github.com/i18next/i18next/issues/2364)

## 25.10.3

- check also for I18NEXT_NO_SUPPORT_NOTICE env variable

## 25.10.2

- feat(types): `keyFromSelector` is now type-safe — the selector callback is constrained against your resource definitions, catching invalid keys at compile time. Supports optional `ns` and `keyPrefix` options for non-default namespace/prefix contexts [2364](https://github.com/i18next/i18next/issues/2364)

## 25.10.1

- fix(types): `FilterKeys` now correctly excludes base keys that have context variants when the provided context doesn't match any of them (e.g. key `some` with variant `some_me` is no longer accessible with `context="one"`)

## 25.10.0

- feat(types): `keyFromSelector` now returns a branded `SelectorKey` type that `t()` accepts directly, enabling pre-computed and reusable translation keys [2364](https://github.com/i18next/i18next/issues/2364)
- feat: support selector syntax for `keyPrefix` in `getFixedT` and per-call options [2367](https://github.com/i18next/i18next/issues/2367)
- feat(types): interpolation values are now automatically typed based on built-in format specifiers — `{{val, number}}` requires `number`, `{{val, datetime}}` requires `Date`, `{{name}}` requires `string`, etc. Custom formatters can be typed via `interpolationFormatTypeMap` in `CustomTypeOptions` [2378](https://github.com/i18next/i18next/issues/2378)
- fix(types): `FilterKeys` in selector mode now preserves non-context, non-plural leaf keys when `context` is provided, fixing incorrect type narrowing when combining `returnObjects: true` with `context` [2398](https://github.com/i18next/i18next/issues/2398)

## 25.9.0

- feat(types): selector API now enforces `{ count: number }` when a key resolves to plural forms [2373](https://github.com/i18next/i18next/issues/2373)
- fix(types): string unions with invalid members are now correctly detected as type errors when used as context option [2172](https://github.com/i18next/i18next/issues/2172)

## 25.8.20

- fix: `getFixedT()` selector now resolves namespaces against the effective `ns` rather than the global init options [2406](https://github.com/i18next/i18next/issues/2406)

## 25.8.19

- fix: selector API namespace resolution regression for single-string `ns` and primary namespace in array [2405](https://github.com/i18next/i18next/issues/2405). Reverts the broad namespace-prefix rewrite from v25.8.15 and replaces it with a targeted fix that only rewrites paths starting with a secondary namespace in a multi-namespace array, matching the type-level contract of `GetSource`

## 25.8.18

- improve selector api to accept array of selector functions, analogous to array of keys [2404](https://github.com/i18next/i18next/issues/2404)

## 25.8.17

- update deps

## 25.8.16

- fix(types): `on()` method now correctly returns `this` instead of `void`, matching the runtime behavior and enabling proper method chaining in TypeScript

## 25.8.15

- fix: Selector API unable to resolve namespaces [2402](https://github.com/i18next/i18next/issues/2402)

## 25.8.14

- fix: getCleanedCode now replaces all underscores

## 25.8.13

- improve support notice shown logic

## 25.8.12

- improve support notice shown logic

## 25.8.11

- revert fix: compatibility with moduleResolution bundler (issue [2380](https://github.com/i18next/i18next/issues/2380)) [2381](https://github.com/i18next/i18next/pull/2381)

## 25.8.10

- fix(interpolator): guard null matchedDoubleQuotes in nesting option parsing [2395](https://github.com/i18next/i18next/pull/2395)

## 25.8.9

- fix(interpolator): escape nestingOptionsSeparator in nesting option parsing [2394](https://github.com/i18next/i18next/pull/2394)

## 25.8.8

- types(i18n): add missing toJSON() declaration [2393](https://github.com/i18next/i18next/pull/2393)

## 25.8.7

- avoid crash due to ReferenceError without Intl API [2391](https://github.com/i18next/i18next/pull/2391)

## 25.8.6

- ts: address incomplete type definition for `getFixedT()` return value [2318](https://github.com/i18next/i18next/issues/2318)

## 25.8.5

- fix: compatibility with moduleResolution bundler (issue [2380](https://github.com/i18next/i18next/issues/2380)) [2381](https://github.com/i18next/i18next/pull/2381)

## 25.8.4

- fix: crashes when backend in backends array has no name property [2386](https://github.com/i18next/i18next/issues/2386)

## 25.8.3

- ts: document option to suppress the support message [2385](https://github.com/i18next/i18next/issues/2385)

## 25.8.2

- option to suppress the support message [2385](https://github.com/i18next/i18next/issues/2385)

## 25.8.1

- fix(types): Selector API - fix Namespace inference for selector ns option [2384](https://github.com/i18next/i18next/pull/2384)

## 25.8.0

- fix: TFunctionReturn fallback [2360](https://github.com/i18next/i18next/issues/2360)
- chore: added a `console.info` support notice regarding the open-source sustainability of the i18next ecosystem. _(Note: This can be easily suppressed via `showSupportNotice: false`, `globalThis`, or environment variables. See [the FAQ](https://www.locize.com/docs/general-questions/why-am-i-seeing-a-support-notice-for-i18next) for details on how to disable it)._

## 25.7.4

- fix: Interpolation breaks when cloning an instance [2376](https://github.com/i18next/i18next/issues/2376)

## 25.7.3

- type definitions for new transDefaultProps option in react-i18next [react-i18next: #1895](https://github.com/i18next/react-i18next/issues/1895)

## 25.7.2

- fix: Invalid overwrite of default value for overloadTranslationOptionHandler [2374](https://github.com/i18next/i18next/issues/2374).

## 25.7.1

- TS: remove wrong signature [2372](https://github.com/i18next/i18next/issues/2372).

## 25.7.0

- Enhance `cloneInstance` to create a new interpolator if interpolation options are passed in. This will address [2371](https://github.com/i18next/i18next/issues/2371).

## 25.6.3

- chore: dependency updates [2368](https://github.com/i18next/i18next/issues/2366)

## 25.6.2

- types: export `InterpolationMap`

## 25.6.1

- fix: createInstance does not exist on an instance [2366](https://github.com/i18next/i18next/issues/2366)

## 25.6.0

- **feat**: `exists()` method now respects `returnObjects` option - returns `false` when accessing an object key with `returnObjects: false`, enabling detection of object vs string keys [2359](https://github.com/i18next/i18next/issues/2359)

  **Note**: This is a potential behavior change. If you were previously calling `exists()` with `returnObjects: false` on object keys, those calls will now return `false` instead of `true`. This enables developers to detect whether a key points to an object or string value.

## 25.5.3

- export esm type declaration for keyFromSelector [2356](https://github.com/i18next/i18next/pull/2356)

## 25.5.2

- fix [last change](https://github.com/i18next/i18next/pull/2347) => for cjs there is just 1 default export, no named exports, fixes [2348](https://github.com/i18next/i18next/issues/2348)

## 25.5.1

- export keyFromSelector from index.cjs [2347](https://github.com/i18next/i18next/pull/2347)

## 25.5.0

- export keyFromSelector function for testing purposes [2346](https://github.com/i18next/i18next/pull/2346)

## 25.4.2

- fix: enableSelector: true doesn't work with custom keySeparator [2341](https://github.com/i18next/i18next/issues/2341)

## 25.4.1

- fix: KeyPrefix not working with new selector api [2340](https://github.com/i18next/i18next/issues/2340)

## 25.4.0

- add new selector API to improve TypeScript IDE performance [2322](https://github.com/i18next/i18next/pull/2322)
  - To enable it, set `enableSelector: true` in your configuration options
  - With `enableSelector: "optimize"`, i18next can now handle translation dictionaries of any size, without affecting IDE performance or build times
  - To assist with the migration, we've published the following packages:
    - [@i18next-selector/codemod](https://github.com/ahrjarrett/i18next-selector/tree/main/packages/codemod)
    - [@i18next-selector/vite-plugin](https://github.com/ahrjarrett/i18next-selector/tree/main/packages/vite-plugin)

## 25.3.6

- improve fix: Ordinals and non-ordinals don't work together [2337](https://github.com/i18next/i18next/issues/2337)

## 25.3.5

- fix: Ordinals and non-ordinals don't work together [2337](https://github.com/i18next/i18next/issues/2337)

## 25.3.4

- remove unnecessary debug logs

## 25.3.3

- fix: Brackets breaking nesting interpolation [2336](https://github.com/i18next/i18next/issues/2336)

## 25.3.2

- fix `dir()` for non-Intl language codes [2330](https://github.com/i18next/i18next/issues/2330)

## 25.3.1

- warn if legacy `interpolation.format` function is still used

## 25.3.0

- feat: support formatting function with plural and interpolation [2325](https://github.com/i18next/i18next/pull/2325)
- fix `dir()` for Latn language codes [2324](https://github.com/i18next/i18next/issues/2324)

## 25.2.1

- streamline `fallbackLng` option of t call with the init options [2312](https://github.com/i18next/i18next/issues/2312)

## 25.2.0

- introduce `cacheInBuiltFormats` option to address [2227](https://github.com/i18next/i18next/issues/2227)

## 25.1.3

- Ensure nsSeparator is respected when appendNamespaceToMissingKey is true [2311](https://github.com/i18next/i18next/pull/2311), fixes [2310](https://github.com/i18next/i18next/issues/2310)

## 25.1.2

- do not mutate t options, fixes [2307](https://github.com/i18next/i18next/issues/2307)

## 25.1.1

- fix options type for `parseMissingKeyHandler`

## 25.1.0

- feat: `parseMissingKeyHandler` now takes options as parameter like in missingKeyHandler [2304](https://github.com/i18next/i18next/issues/2304)

## 25.0.2

- fix `cloneInstance` with `forkResourceStore: true` addresses [2303](https://github.com/i18next/i18next/issues/2303)

## 25.0.1

- optimize `changeLanguage` to correctly use `getBestMatchFromCodes` (string or array) [2299](https://github.com/i18next/i18next/issues/2299) and improve `resolvedLanguage` set for non canonical codes

## 25.0.0

**This is a potentially breaking release:**

- fix multiple changeLanguage call that may have result in wrong order in previous versions [1605](https://github.com/i18next/i18next/issues/1605) [2298](https://github.com/i18next/i18next/pull/2298)
- adapt `changeLanguage` to always (string or array) use `getBestMatchFromCodes` [2299](https://github.com/i18next/i18next/issues/2299)
- `getBestMatchFromCodes` now tries to fallback to language code with same script [2299](https://github.com/i18next/i18next/issues/2299)

## 24.2.3

- Upgrade @babel/runtime package to version v7.26.10 [2293](https://github.com/i18next/i18next/issues/2293)

## 24.2.2

- fix: Interpolation fails with arrays (TypeError) and doesn't work with objects in defaultValue [1829](https://github.com/i18next/react-i18next/issues/1829)

## 24.2.1

- Standardize null/undefined checks across codebase [2275](https://github.com/i18next/i18next/pull/2275)
- fix(typescript): make TFunction augmentable again [2279](https://github.com/i18next/i18next/pull/2279), fixes [2278](https://github.com/i18next/i18next/issues/2278)

## 24.2.0

- feat(typescript): Add strictKeyChecks option to enforce checking key existence when defaultValue is used [2274](https://github.com/i18next/i18next/pull/2274), fixes [2043](https://github.com/i18next/i18next/issues/2043)

## 24.1.2

- optimize fix: Bug Report: Unsafe Behavior in i18n.t Function Leading to Potential Code Execution [2273](https://github.com/i18next/i18next/issues/2273)

## 24.1.1

- fix: Bug Report: Unsafe Behavior in i18n.t Function Leading to Potential Code Execution [2273](https://github.com/i18next/i18next/issues/2273)

## 24.1.0

- try to address [2270](https://github.com/i18next/i18next/issues/2270) by cloning the store data [2271](https://github.com/i18next/i18next/pull/2271)

## 24.0.5

- remove extra log for [2268](https://github.com/i18next/i18next/pull/2268)

## 24.0.4

- simplify fix: incorrect locale detected [2268](https://github.com/i18next/i18next/pull/2268)

## 24.0.3

- fix: incorrect locale detected [2268](https://github.com/i18next/i18next/pull/2268)
- fix: Intl.getCanonicalLocales throws with custom regions [2267](https://github.com/i18next/i18next/issues/2267)

## 24.0.2

- if no Intl api, log error and use dummy rule

## 24.0.1

- early return and log error, if no Intl api

## 24.0.0

**This is a major breaking release:**

- remove support for older environments
- remove old i18next JSON formats
  - To convert your existing v3 translations to the v4 format, have a look at [i18next-v4-format-converter](https://github.com/i18next/i18next-v4-format-converter) or this [web tool](https://i18next.github.io/i18next-v4-format-converter-web/).
- remove support for compatibility to v1 API
- Intl API is mandatory now and will not fallback anymore
- possible compatibility layer for older formats: `test/compatibility/v4/v4Compatibility.js`
- rename `initImmediate` to `initAsync`
- fallback to `dev` language if plural rule not found
- Dropped support for Node.js < v14
- remove TypeScript v4 support. TypeScript v5 is now an optional peer dependency
- addresses
  - [2244](https://github.com/i18next/i18next/pull/2244)
  - [2184](https://github.com/i18next/i18next/pull/2184)
  - [2213](https://github.com/i18next/i18next/issues/2213)
  - [2206](https://github.com/i18next/i18next/pull/2206)
  - [2208](https://github.com/i18next/i18next/issues/2208)
  - [2148](https://github.com/i18next/i18next/issues/2148)
  - [2254](https://github.com/i18next/i18next/issues/2254)

➡️ check out the [migration guide](https://www.i18next.com/misc/migration-guide#v23.x.x-to-v24.0.0)

## 23.16.8

- fix(plural): Create cache entry for PluralRules created as part of the fallback flow [2256](https://github.com/i18next/i18next/pull/2256)

## 23.16.7

- if plural rule is not found, try to search with language only code [2252](https://github.com/i18next/i18next/issues/2252)

## 23.16.6

- fix: Small typo in the type definitions [2250](https://github.com/i18next/i18next/pull/2250)

## 23.16.5

- fix extractFromKey for use cases like [this](https://github.com/i18next/react-i18next/issues/1810)

## 23.16.4

- revert formatter change [2247](https://github.com/i18next/i18next/pull/2247) because of caching not working anymore

## 23.16.3

- fix utils imports for Deno

## 23.16.2

- perf(size): Adds a isString utility [2248](https://github.com/i18next/i18next/pull/2248)

## 23.16.1

- perf: Optimize size of Formatter [2247](https://github.com/i18next/i18next/pull/2247)

## 23.16.0

- use `Intl.getCanonicalLocales` function if available to format language code, like suggested in [2244](https://github.com/i18next/i18next/pull/2244)

## 23.15.2

- fix(types): make context related keys detection stricter [2243](https://github.com/i18next/i18next/pull/2243) fixes [2242](https://github.com/i18next/i18next/issues/2242)

## 23.15.1

- types(TFunction): make return not inferrable and use defaultValue as return when provided [2234](https://github.com/i18next/i18next/pull/2234)

## 23.15.0

- support unescaped variables in TypeScript [2233](https://github.com/i18next/i18next/pull/2233)

## 23.14.0

- If backend errors with retry flag, set internal state to 0, so reloadingResources should work [147](https://github.com/i18next/i18next-http-backend/issues/147)

## 23.13.0

- Cache output of getRule to optimize performance [2226](https://github.com/i18next/i18next/pull/2226)

## 23.12.7

- revert last optimization to address [2227](https://github.com/i18next/i18next/issues/2227)

## 23.12.6

- remove console.log statement [2227](https://github.com/i18next/i18next/issues/2227)

## 23.12.5

- try to optimize last fix for [2227](https://github.com/i18next/i18next/issues/2227)

## 23.12.4

- try to address [2227](https://github.com/i18next/i18next/issues/2227) without the removal of cached formatter for in-built formatters

## 23.12.3

- fix: Using a comma in a formatter parameter [2225](https://github.com/i18next/i18next/issues/2225)

## 23.12.2

- fix: Nested translation resolution between languages uses the fallback language for nested translations [2216](https://github.com/i18next/i18next/issues/2216) by preserving issue fix "`lng` is undefined when formatter used in `$t( )`" [1938](https://github.com/i18next/i18next/issues/1938)

## 23.12.1

- Use explicit imports for utils [2212](https://github.com/i18next/i18next/pull/2212)

## 23.12.0

- feat: Add posibility to override keyPrefix for certain translation. [2211](https://github.com/i18next/i18next/issues/2211)

## 23.11.5

- perf: use Array.isArray() [2193](https://github.com/i18next/i18next/pull/2193)
- perf: trim keys once [2194](https://github.com/i18next/i18next/pull/2194)

## 23.11.4

- perf(interpolator): use object deconstruction [2181](https://github.com/i18next/i18next/pull/2181)

## 23.11.3

- fix: Unsupported language is automatically added to preload option [2178](https://github.com/i18next/i18next/issues/2178)

## 23.11.2

- allow defaultValue in nested translation [2174](https://github.com/i18next/i18next/issues/2174)

## 23.11.1

- types: remove const from ParseKeys Context type parameter and disable `skipLibCheck` [2169](https://github.com/i18next/i18next/pull/2169)

## 23.11.0

- Fix typing performance regression [2166](https://github.com/i18next/i18next/pull/2166)

## 23.10.1

- optimize getBestMatchFromCodes for https://github.com/i18next/i18next-browser-languageDetector/issues/281

## 23.10.0

- Add 'isInitializing' property so we're able to detect init() was already called [2141](https://github.com/i18next/i18next/issues/2141)

## 23.9.0

- types: support nested keys in `InterpolationMap` [2140](https://github.com/i18next/i18next/pull/2140) fixes [2014](https://github.com/i18next/i18next/issues/2014)

## 23.8.3

- prevent resource mutation when using `addResourceBundle` [2081](https://github.com/i18next/i18next/issues/2081)

## 23.8.2

- optimize `addResources` to address [2130](https://github.com/i18next/i18next/issues/2130)

## 23.8.1

- types: support stricter typechecking for returnEmptyString and returnNull [2129](https://github.com/i18next/i18next/pull/2129)

## 23.8.0

- improve performance by reducing array slices and RegExp recreation [2128](https://github.com/i18next/i18next/pull/2128)

## 23.7.20

- optimize: consistent \_zero special handling also for defaultValue_zero [2124](https://github.com/i18next/i18next/issues/2124)
- intl plural rule for dev is now en (consistent with v3 compatibility)

## 23.7.19

- fix: consistent \_zero special handling also for defaultValue_zero [2124](https://github.com/i18next/i18next/issues/2124)

## 23.7.18

- types: support readonly defaultNS [2123](https://github.com/i18next/i18next/pull/2123)

## 23.7.17

- types: fix support for defaultNS as array (fixes [2118](https://github.com/i18next/i18next/issues/2118)) [2121](https://github.com/i18next/i18next/pull/2121)
- types: fix typo in `CustomInstanceExtensions` [2122](https://github.com/i18next/i18next/pull/2122)

## 23.7.16

- fix: Use Typescript 5 types with Typescript 5+ [2108](https://github.com/i18next/i18next/pull/2108)
  - Hint: If you're using TypeScript 4 and you navigate to the type definitions in your code editor, it might be you will see the TypeScript 5 types, but the TS compiler should use the correct types.

## 23.7.15

- types: simplifies types for array access and fixes [2103](https://github.com/i18next/i18next/issues/2103)

## 23.7.14

- types: fix types for array access

## 23.7.13

- types: optimise ParseTReturn [2095](https://github.com/i18next/i18next/pull/2095)

## 23.7.12

- types: fix for older ts version (context validation only for TS 5)

## 23.7.11

- types: fix for older ts versions [2090](https://github.com/i18next/i18next/issues/2090)

## 23.7.10

- types: initializedStoreOnce and initializedLanguageOnce [2089](https://github.com/i18next/i18next/pull/2089)

## 23.7.9

- types: fix FormatFunction should allow any value inside options parameter

## 23.7.8

- prevent cosmetic SyntaxError because of non catched error variable

## 23.7.7

- optimize TypeScript V4 export

## 23.7.6

- types: CustomInstanceExtenstions

## 23.7.5

- fix types export for TypeScript v4 in combination with react-i18next

## 23.7.4

- fix for TypeScript v4 in combination with react-i18next

## 23.7.3

- fix: consider importing '\*.js'

## 23.7.2

- types: optimize mts

## 23.7.1

- fix some mjs typings

## 23.7.0

- fix: separate cjs and mjs typings [2010](https://github.com/i18next/i18next/issues/2010)
- fix: consider importing './typescript/t.js' [2048](https://github.com/i18next/i18next/issues/2048)

## 23.6.0

- add interpolation data to response if returnDetails is true [2053](https://github.com/i18next/i18next/pull/2053)

## 23.5.1

- types: use unknown to better infer types on nested t functions also for older typescript version [2032](https://github.com/i18next/i18next/issues/2032)

## 23.5.0

- types: use unknown to better infer types on nested t functions [2018](https://github.com/i18next/i18next/pull/2018)

## 23.4.9

- fix: preload languages also on cimode, if configured also as fallbackLng

## 23.4.8

- fix: preload languages also on cimode, if configured

## 23.4.7

- preload languages also on cimode, if configured

## 23.4.6

- pass correct language for custom i18nFormat

## 23.4.5

- types: named export for FlatNamespace

## 23.4.4

- types: add customisation of contextSeparator also on v4 t types [2019](https://github.com/i18next/i18next/pull/2019)

## 23.4.3

- types: add customisation of contextSeparator [2017](https://github.com/i18next/i18next/pull/2017)

## 23.4.2

- types: export some types for next-i18next

## 23.4.1

- types: fix typescript imports

## 23.4.0

- types: Support const modifier for options and key [2007](https://github.com/i18next/i18next/pull/2007)
- types: Support context [2006](https://github.com/i18next/i18next/pull/2006)

## 23.3.0

- types: Fix performance issue that affects flat object with multiple (thousands) keys [2004](https://github.com/i18next/i18next/pull/2004)

## 23.2.11

- types: Fix $TFunctionBrand [1997](https://github.com/i18next/i18next/pull/1997)

## 23.2.10

- types: emit function can have additional arguments [1993](https://github.com/i18next/i18next/issues/1993)

## 23.2.9

- types: Add brand to TFunction type so different namespaces' TFunctions are not treated as compatible [1994](https://github.com/i18next/i18next/pull/1994)

## 23.2.8

- types for hasLoadedNamespace

## 23.2.7

- fix utils import (for Deno)

## 23.2.6

- Re-allow unknown keys, when a defaultValue is provided [1867](https://github.com/i18next/i18next/issues/1867)

## 23.2.5

- Clean language code before passing to formatters [1988](https://github.com/i18next/i18next/pull/1988)

## 23.2.4

- types: Constrain return type when returnObjects is true [1985](https://github.com/i18next/i18next/pull/1985)

## 23.2.3

- types: Optimize logic for fallback ns [1984](https://github.com/i18next/i18next/pull/1984)

## 23.2.2

- types: try to fix fallbackNS type handling also for older TS version [1981](https://github.com/i18next/i18next/issues/1981)

## 23.2.1

- types: fix fallbackNS type handling [1979](https://github.com/i18next/i18next/pull/1979)

## 23.2.0

- types: add fallbackNS type handling [1975](https://github.com/i18next/i18next/pull/1975)

## 23.1.0

- cloneInstance: introduce `forkResourceStore` [1974](https://github.com/i18next/i18next/issues/1974)
- types: default argument values for ParseKeys type

## 23.0.2

- refactor: static createInstance for wider browser support [1973](https://github.com/i18next/i18next/pull/1973)

## 23.0.1

- types: export ParseKeys

## 23.0.0

**This is a major breaking release:**

- redesigned TypeScript types [1911](https://github.com/i18next/i18next/pull/1911)
- removed `setDebug` function in the logger: [1954](https://github.com/i18next/i18next/issues/1954#issuecomment-1537117407)
- changed `returnNull` default to `false` [1885](https://github.com/i18next/i18next/pull/1885)
- drop support for old browsers and Node.js < v12 [1948](https://github.com/i18next/i18next/issues/1948)

- ordinal plural keys are now prefixed with `_ordinal` to help translators (non-breaking, because of fallback) [1945](https://github.com/i18next/i18next/pull/1945)

➡️ check out the [migration guide](https://www.i18next.com/misc/migration-guide#v22.x.x-to-v23.0.0)

## 22.5.1

- ResourceStore addResource: offer possibility to pass keySeparator via options [1968](https://github.com/i18next/i18next/issues/1968)

## 22.5.0

- extend hasLoadedNamespace function options to pass optional lng to optimize server side usage of react-i18next

## 22.4.15

- fix: function t() passed options alteration [1947](https://github.com/i18next/i18next/issues/1947)

## 22.4.14

- fix: pass lng to format function used in nesting [1938](https://github.com/i18next/i18next/issues/1938)

## 22.4.13

- fix: deepFind as fallback for interpolation [1930](https://github.com/i18next/i18next/issues/1930)

## 22.4.12

- fix: getBestMatchFromCodes when dev is a supported lng [1927](https://github.com/i18next/i18next/issues/1927)

## 22.4.11

- types: fix postProcessor key argument type, fixes [1919](https://github.com/i18next/i18next/issues/1919)

## 22.4.10

- format options are optional, fixes [1913](https://github.com/i18next/i18next/issues/1913)

## 22.4.9

- fix: getFixedT with keyPrefix and fallback keys usage [1604](https://github.com/i18next/react-i18next/issues/1604)

## 22.4.8

- fix: nested interpolation with data model "replace"

## 22.4.7

- fix: interpolation with data model "replace"

## 22.4.6

- types: missing dir function export for typescript

## 22.4.5

- types: allow als general options as second argument for t function

## 22.4.4

- types: fix some strange t function overloads fixes [1882](https://github.com/i18next/i18next/issues/1882)

## 22.4.3

- types: t function overloads fix (open issue is still calling t with optional options argument)

## 22.4.2

- types: t function overloads for call with ns option in combination with objects

## 22.4.1

- types: more t function overloads for call with options argument but without ns value

## 22.4.0

- types: more overloads for t function

## 22.3.0

- offer possibility to define a language detector's detect function as promise

## 22.2.0

- types: extend the init method with a generic parameter for backend options [1878](https://github.com/i18next/i18next/pull/1878), [105](https://github.com/i18next/i18next-http-backend/pull/105), [34](https://github.com/i18next/i18next-fs-backend/pull/34)

## 22.1.5

- types: ability to pass ns as option instead of prefix i.e. `i18next.t('bar', { ns: 'alternate' });`

## 22.1.4

- dir function executable also without initialization

## 22.1.3

- named export for dir function

## 22.1.2

- revert: guess if languageDetector is async if no info provided

## 22.1.1

- guess if languageDetector is async if no info provided

## 22.1.0

- extend backend connector to accept also backends with promise / async-await signature

## 22.0.8

- fix options for continuous nesting [1876](https://github.com/i18next/i18next/issues/1876)

## 22.0.7

- Expose some types [1871](https://github.com/i18next/i18next/pull/1871)

## 22.0.6

- fix CallbackError type

## 22.0.5

- Change DefaultTFuncReturn to return null if returnNull typeOption is true [1865](https://github.com/i18next/i18next/pull/1865)

## 22.0.4

- Add type for Formatter.addCached [1862](https://github.com/i18next/i18next/pull/1862)

## 22.0.3

- Make getFixedT type-safe [1860](https://github.com/i18next/i18next/pull/1860)
- types: Omit object from t function [1858](https://github.com/i18next/i18next/pull/1858)

## 22.0.2

- [TypeScript] Add default value for TDefaultResult [1853](https://github.com/i18next/i18next/pull/1853)

## 22.0.1

- Fix normalize type options [1850](https://github.com/i18next/i18next/pull/1850)

## 22.0.0

- Make the translation function fully type-safe [1775](https://github.com/i18next/i18next/pull/1775)

BREAKING:
Since this is a major rewrite for [TypeScript usage](https://www.i18next.com/overview/typescript) we decided to create a major version.
For JavaScript users v22.0.0 is equivalent to 21.10.0

## 21.10.0

- Add formatter cache [1843](https://github.com/i18next/i18next/pull/1843)

## 21.9.2

- optimize single quotes replacement for $t() nesting [1836](https://github.com/i18next/i18next/issues/1836)

## 21.9.1

- defaultNS can now also be set to false

## 21.9.0

- Add Customizable Retry Logic [1810](https://github.com/i18next/i18next/pull/1810)
- types: extend compatibilityJSON with v4

## 21.8.16

- types: fix getDataByLanguage type [1810](https://github.com/i18next/i18next/pull/1810)

## 21.8.15

- fix: make sure retry logic ends for failed backend reads

## 21.8.14

- allow overriding keyPrefix option t function returned from getFixedT (does not work for normal t function)

## 21.8.13

- types: new optional unescape option for react-i18next

## 21.8.12

- fix: respect pluralSeparator for special \_zero handling

## 21.8.11

- fix: types should always come first in exports [1796](https://github.com/i18next/i18next/pull/1796)

## 21.8.10

- types: fix loaded event result

## 21.8.9

- fix: deepFind for null values [1790](https://github.com/i18next/i18next/issues/1790)

## 21.8.8

- fix: loadNamespaces() doesn't keep resolving order when the second request completes before the first one [1785](https://github.com/i18next/i18next/issues/1785)

## 21.8.7

- fix: allow formatters having '' for string options eg. `this is an {{val, array(join: ' | ’)}}`

## 21.8.6

- fix: regression introduced in v21.6.11, respect `appendNamespaceToMissingKey` for `parseMissingKeyHandler` [1507](https://github.com/i18next/react-i18next/issues/1507)

## 21.8.5

- fix: interpolation with $ in values resets nextIndex to wrong position with skipOnVariables [1782](https://github.com/i18next/i18next/issues/1782)

## 21.8.4

- types: keyPrefix in react options

## 21.8.3

- prevent chrome warnings because of `window.navigator.userAgent` usage [1778](https://github.com/i18next/i18next/issues/1778)

## 21.8.2

- types: add saveMissingPlurals option [1774](https://github.com/i18next/i18next/issues/1774)

## 21.8.1

- fix regression introduced with [1768](https://github.com/i18next/i18next/pull/1768)

## 21.8.0

- add maxParallelReads option, default 10 [1771](https://github.com/i18next/i18next/pull/1771)
- reduce CPU usage loading large numbers of items [1768](https://github.com/i18next/i18next/pull/1768)

## 21.7.1

- types: missing returnDetails option in init options [1765](https://github.com/i18next/i18next/issues/1765)

## 21.7.0

- introduce returnDetails option [1764](https://github.com/i18next/i18next/pull/1764)

## 21.6.16

- fix: defaultVariables were not accessible inside plugin parse function [1751](https://github.com/i18next/i18next/pull/1751)

## 21.6.15

- fix hasLoadedNamespace when providing inmemory resources and a backend but partialBundledLanguages is not set

## 21.6.14

- fix formatter for false inline options

## 21.6.13

- make sure resolvedLanguage is set if lazy loading resources

## 21.6.12

- fix ordinal-suffixes for saveMissingWithPlurals [1734](https://github.com/i18next/i18next/pull/1734)

## 21.6.11

- make sure key and additionally optional defaultValue are passed to parseMissingKeyHandler function [1445](https://github.com/i18next/react-i18next/issues/1445)

## 21.6.10

- fix: types for hasLoadedNamespace [1724](https://github.com/i18next/i18next/pull/1724)

## 21.6.9

- fix: respect skipOnVariables option passed in t function also for $t() usage

## 21.6.8

- fix: respect skipOnVariables option passed in t function

## 21.6.7

- fix: consistently lowercase new formatter names internally

## 21.6.6

- fix: deepFind fallback when accessing missing flat dotted key [1719](https://github.com/i18next/i18next/issues/1719)

## 21.6.5

- fix: passed format parameter value truncation in options argument for custom formatter [1715](https://github.com/i18next/i18next/issues/1715)

## 21.6.4

- fix: skipOnVariables (and all other interpolation options should respect defaults) [1711](https://github.com/i18next/i18next/issues/1711)

## 21.6.3

- types: wait option does not exist anymore for react-i18next

## 21.6.2

- remove console.log statement

## 21.6.1

- fix when completely lazy loading namespaces [1709](https://github.com/i18next/i18next/issues/1709)

## 21.6.0

- add \_zero suffix lookup if count === 0 [1705](https://github.com/i18next/i18next/pull/1705)

## 21.5.6

- fix: correct defaults for plural forms (if supplied) [1703](https://github.com/i18next/i18next/issues/1703)

## 21.5.5

- fix: prevent TypeError when using `returnObjects: true` with non string values [1702](https://github.com/i18next/i18next/issues/1702)

## 21.5.4

- include version info in generated package.json of esm dist

## 21.5.3

- do not use options.interpolation reference

## 21.5.2

- missing named exports for TypeScript usage [1692](https://github.com/i18next/i18next/issues/1692)

## 21.5.1

- add package.json to exports subpath

## 21.5.0

- named exports for esm usage [1681](https://github.com/i18next/i18next/pull/1681)

## 21.4.2

- trim multiple formatters, fixes [1689](https://github.com/i18next/i18next/issues/1689)

## 21.4.1

- rtl fix for -arab language codes

## 21.4.0

- bind all i18next functions to this, this way you can for example just use t() instead of i18n.t() [1682](https://github.com/i18next/i18next/issues/1682)

## 21.3.3

- apply default interpolation formatter when interpolation options don't specify one [1680](https://github.com/i18next/i18next/issues/1680)

## 21.3.2

- formatter typescript declarations [1679](https://github.com/i18next/i18next/pull/1679)

## 21.3.1

- get rid of internal isDummy check to prevent react-native issue [1675](https://github.com/i18next/i18next/issues/1675)

## 21.3.0

- adds support for formats provided by Intl API (number, currency, datetime, relativedate, list)

## 21.2.6

- optimize do skip natural language detection also if user provided nsSeparator option is passed via direct options

## 21.2.5

- do skip natural language detection also if user provided nsSeparator option is passed [1665](https://github.com/i18next/i18next/issues/1665)

## 21.2.4

- optimize Intl api check

## 21.2.3

- fix Intl.PluralRules fallback

## 21.2.2

- log error if Intl.PluralRules API is not available

## 21.2.1

- do skip natural language detection, if user provided keySeparator option is passed [1670](https://github.com/i18next/i18next/issues/1670)

## 21.2.0

- provide bundled esm distributable [1667](https://github.com/i18next/i18next/issues/1667)

## 21.1.1

- optimize natural language detection [1661](https://github.com/i18next/i18next/issues/1661)

## 21.1.0

- A new RTL support added for `ckb` language code

## 21.0.2

- fix defaultNS regression if translation namespace is defined in ns option, fixes #1658

## 21.0.1

- fix typescript typo for skipOnVariables

## 21.0.0

**This is a major breaking release:**

- introduce new v4 json format (intl plural forms with ordinal support), simplifyPluralSuffix not used anymore
- `skipOnVariables` by default now is true
- automatically detect natural language keys (no need to set nsSeparator or keySeparator to false)
- remove deprecated whitelist features
- introduce new i18next.resolvedLanguage property

➡️ check out the [migration guide](https://www.i18next.com/misc/migration-guide#v20.x.x-to-v21.0.0)

## 20.6.1

- fix deepFind if looking for nesting array item

## 20.6.0

- feature: key prefix option [1644](https://github.com/i18next/i18next/pull/1644)

## 20.5.0

- introduce missingKeyNoValueFallbackToKey option

## 20.4.0

- change to return false when a nullable argument is passed [1635](https://github.com/i18next/i18next/pull/1635)
- make sure parseMissingKeyHandler is called when defaultValue is provided [1354](https://github.com/i18next/react-i18next/issues/1354)
- types: Fix i18n.use() cannot pass module constructors in TypeScript [1442](https://github.com/i18next/i18next/pull/1442)
- types: fix TypeScript definition for "loaded" event handler [1637](https://github.com/i18next/i18next/issues/1637)

## 20.3.5

- change init warning to only trigger if not using useSSR on react-i18next

## 20.3.4

- fix(types): only use readonly array of strings in API [1629](https://github.com/i18next/i18next/pull/1629)

## 20.3.3

- add transWrapTextNodes to types [1626](https://github.com/i18next/i18next/pull/1626)

## 20.3.2

- context can also be a number [1622](https://github.com/i18next/i18next/issues/1622)

## 20.3.1

- add 'ns' to the 'returnedObjectHandler' options [1619](https://github.com/i18next/i18next/pull/1619)
- disable warn 'accessing an object' when the 'returnedObjectHandler' is defined [1617](https://github.com/i18next/i18next/pull/1617)

## 20.3.0

- add simple toJSON function to fix uncontrolled serialization, fixes [1322](https://github.com/i18next/react-i18next/issues/1322)

## 20.2.4

- fix types for LanguageDetector detect function

## 20.2.3

- if detected lng is falsy, set it to empty array, to make sure at least the fallbackLng will be used

## 20.2.2

- fix plural equations for Kazakh [1608](https://github.com/i18next/i18next/pull/1608)

## 20.2.1

- fix lastIndex in regex when skipOnVariables is true

## 20.2.0

- add ignoreJSONStructure into the types
- stop recursive interpolation also for "{{variable}}" when skipOnVariables is true [1595](https://github.com/i18next/i18next/issues/1595)
- old browser fix for "includes" usage [1597](https://github.com/i18next/i18next/pull/1597)

## 20.1.0

- Add alwaysFormat into the types [1586](https://github.com/i18next/i18next/pull/1586)
- Add interpolation key name to format function [1571](https://github.com/i18next/i18next/pull/1571)

## 20.0.0

- add support to proper augment PluginOptions type [1583](https://github.com/i18next/i18next/pull/1583)
- introduce ignoreJSONStructure flag, to automatically lookup for a flat key if a nested key is not found an vice-versa [1584](https://github.com/i18next/i18next/pull/1584) (MAJOR: because of ignoreJSONStructure is true by default)

## 19.9.2

- try to fix another edge case issue [1570](https://github.com/i18next/i18next/issues/1570) introduces by fixing [1552](https://github.com/i18next/i18next/issues/1552)

## 19.9.1

- Fallback on singular defaultValue [1563](https://github.com/i18next/i18next/pull/1563)

## 19.9.0

- Improve updateMissing default plural behavior [1558](https://github.com/i18next/i18next/pull/1558)
- typescript: type definitions improvements for backend [1560](https://github.com/i18next/i18next/pull/1560)

## 19.8.10

- try to fix another edge case issue [1570](https://github.com/i18next/i18next/issues/1570) introduces by fixing [1552](https://github.com/i18next/i18next/issues/1552)

## 19.8.9

- warn if i18next gets initialized multiple times

## 19.8.8

- fix for cases when calling changeLanguage before finished to initialize [1552](https://github.com/i18next/i18next/issues/1552)

## 19.8.7

- use "Object.prototype.hasOwnProperty" instead of "object.hasOwnProperty", fixes [1542](https://github.com/i18next/i18next/issues/1542)

## 19.8.6

- regression fix because of last prototype pollution fix in v19.8.5

## 19.8.5

- fix potential prototype pollution when backend plugin resolves a malicious language value
- use fallbackLng as default lng

## 19.8.4

- update format function signature for TS [1520](https://github.com/i18next/i18next/pull/1480))

## 19.8.3

- fix prototype pollution with constructor

## 19.8.2

- allow nesting recursively with context (could theoretically generate infinite loop, prevented in [1480](https://github.com/i18next/i18next/pull/1480))

## 19.8.1

- fix "no languageDetector is used" log statement
- do not log "initialized" on cloned instances

## 19.8.0

- allow fallbackLng as function [1508](https://github.com/i18next/i18next/pull/1508)

## 19.7.0

- resource manipulation functions are now chainable

## 19.6.3

- plural rules for ht and iw

## 19.6.2

- fix interpolation with option skipOnVariables when there are multiple placeholders [1490](https://github.com/i18next/i18next/issues/1490)

## 19.6.1

- extend interpolation option skipOnVariables [1488](https://github.com/i18next/i18next/pull/1488)
- typescript: Change bindStore to bindI18nStore in ReactOptions type and update default values [1489](https://github.com/i18next/i18next/pull/1489)

## 19.6.0

- fix prototype pollution
- introduce new interpolation option skipOnVariables [1483](https://github.com/i18next/i18next/pull/1483)

## 19.5.6

- fix local usage of nsSeparator option

## 19.5.5

- fix: recursion when passing nesting to interpolated [1480](https://github.com/i18next/i18next/pull/1480)

## 19.5.4

- typescript fix: getDataByLanguage typings & test [1472](https://github.com/i18next/i18next/pull/1472)
- typescript fix: type declaration of exposed EventEmitter#off methods [1460](https://github.com/i18next/i18next/pull/1460)

## 19.5.3

- fix Macedonian plural formula [1476](https://github.com/i18next/i18next/pull/1476)

## 19.5.2

- fix nesting interpolation with prepended namespace, fixes #1474 [1475](https://github.com/i18next/i18next/pull/1475)

## 19.5.1

- getBestMatchFromCodes: use fallbackLng if nothing found, fixes #1470 [1471](https://github.com/i18next/i18next/pull/1471)

## 19.5.0

- language detectors can return an array of languages and let i18next figure out best match

- rename option whitelist to supportedLngs
- rename option nonExpicitWhitelist to nonExplicitSupportedLngs
- rename function languageUtils.isWhitelisted to languageUtils.isSupportedCode

These changes are made with temporal backwards compatibility and will warn your for deprecated usage of old terms to give users and plugin providers some time to adapt their code base.

The temporal backwards compatibility will be removed in a follow-up major release.

Learn more about why this change was made [here](https://github.com/i18next/i18next/issues/1466).

## 19.4.5

- Add store events to typings [1451](https://github.com/i18next/i18next/pull/1451)

## 19.4.4

- typescript: Allow passing retry boolean to `ReadCallback` [1439](https://github.com/i18next/i18next/pull/1439)

## 19.4.3

- fix regression introduced in "support formatting in nesting" [1419](https://github.com/i18next/i18next/pull/1419)

## 19.4.2

- fix for deno [1428](https://github.com/i18next/i18next/pull/1428)

## 19.4.1

- add getLanguagePartFromCode as in language fallback resolution [1424](https://github.com/i18next/i18next/pull/1424)

## 19.4.0

- support formatting in nesting [1419](https://github.com/i18next/i18next/pull/1419)

## 19.3.4

- fix cloning of service.utils binding to clone [1415](https://github.com/i18next/i18next/pull/1415)

## 19.3.3

- backendConnector extend initial retry from 250 to 350

## 19.3.2

- fix the nested string options parsing introduced in v19.2.0 which broke having multiple options

## 19.3.1

- typescript: add `options.interpolation.nestingOptionsSeparator`

## 19.3.0

- Double fix for 1395 issue [1399](https://github.com/i18next/i18next/pull/1399)
- adds `options.interpolation.nestingOptionsSeparator: ','` to specify that separator

## 19.2.0

- Add ability to use commas in nested keys [1398](https://github.com/i18next/i18next/pull/1398)

## 19.1.0

- explict warning when no languageDetector is used and no lng is defined [1381](https://github.com/i18next/i18next/pull/1381)
- Add option to always format interpolated values [1385](https://github.com/i18next/i18next/pull/1385)
- pass all options to format function [992#issuecomment-577797162](https://github.com/i18next/i18next/issues/992#issuecomment-577797162)

## 19.0.3

- fixes retry interval in backend connector [1378](https://github.com/i18next/i18next/issues/1378)

## 19.0.2

- typescript: Type ResourceStore [1366](https://github.com/i18next/i18next/pull/1366)

## 19.0.1

- ignore non valid keys in saveMissing [1359](https://github.com/i18next/i18next/pull/1359)

## 19.0.0

- typescript: Typescript use `export default` for esm-first approach [1352](https://github.com/i18next/i18next/pull/1352)

## 18.0.1

- check loadedNamespace only once per lng-ns inside using `t` for better performance

## 18.0.0

- When calling `i18next.changeLanguage()` both `i18next.language` and `i18next.languages` will be set to the new language after calling `loadResources` -> means when accessing `t` function meanwhile you will get still the translations for the previous language instead of the fallback.

- **When is this breaking?** this does not break any current test - but if you depend on accessing i18next.language or i18next.dir during language change and expect the new language this will break your app.

- Reasoning: In react-i18next we get in a not ready state for loaded translations while we would prefer just waiting for the new language ready and trigger a rerender then - also a triggered rerender outside of the bound events would end in Suspense...

- How can I get the language i18next will be set to? `i18next.isLanguageChangingTo` is set to the language called

## 17.3.1

- typescript: Add missing `cleanCode` option to TypeScript def [1344](https://github.com/i18next/i18next/pull/1344)

## 17.3.0

- pass used language & namespace to postprocessor [1341](https://github.com/i18next/i18next/pull/1341)

## 17.2.0

- Support using ImmutableJS Records as the data model in interpolation [1339](https://github.com/i18next/i18next/pull/1339)

## 17.1.0

DX improvements:

- warning if accessing t before i18next was initialized or namespace loaded
- warning and cancelling save if saveMissing key before i18next was initialized or namespace loaded

Both are a clear sign you render your app / call t to early not waiting for the callbacks or Promise.resolve on i18next.init, i18next.loadNamespace or i18next.changeLanguage.

## 17.0.18

- Improve performance of EventEmitter.off [1333](https://github.com/i18next/i18next/pull/1333)

## 17.0.17

- fixes: missing nested key fails if no nested value found and defaultValue contains interpolation -> results in endless loop [1332](https://github.com/i18next/i18next/issues/1332)

## 17.0.16

- typescript: fix incorrect callback type for backend module read callback [1322](https://github.com/i18next/i18next/pull/1322)
- typescript: add getDataByLanguage into index.d.ts [1326](https://github.com/i18next/i18next/pull/1326)

## 17.0.15

- Fixed default value as string in IE [1325](https://github.com/i18next/i18next/pull/1325)

## 17.0.14

- typescript: Allow TFunction to receive 1-3 parameters [1317](https://github.com/i18next/i18next/pull/1317)

## 17.0.13

- fixes: Interpolation defaultVariables not recognized on t() [1314](https://github.com/i18next/i18next/issues/1314)

## 17.0.12

- remove unused Interpolator#init reset param (only used internally) [1313](https://github.com/i18next/i18next/pull/1313)
- Cope with null interpolation (unescaped case) [1310](https://github.com/i18next/i18next/pull/1310)

## 17.0.11

- fix issue with unset value in interpolation throwing exception
- typescript: Allow augmentation of TFunction to be able to add overloads [1308](https://github.com/i18next/i18next/pull/1308)

## 17.0.10

- Update Interpolator.js to use regexSafe for unescaped interpolation [1307](https://github.com/i18next/i18next/pull/1307)

## 17.0.9

- typescript: use() should accept a class or object [1301](https://github.com/i18next/i18next/pull/1301)

## 17.0.8

- typescript: Correct `use(module)` types [1296](https://github.com/i18next/i18next/pull/1296)

## 17.0.7

- typescript: Typescript imports [1291](https://github.com/i18next/i18next/pull/1291)
- Disabled default returnedObjectHandler [1288](https://github.com/i18next/i18next/pull/1288)

## 17.0.6

- support montenegrien "crn" plurals

## 17.0.4

- typescript: ResourceKey type should allow top level string value [1267](https://github.com/i18next/i18next/pull/1267)

## 17.0.3

- don't do named exports for umd

## 17.0.2

- typescript: Allow null as TResult [1263](https://github.com/i18next/i18next/pull/1263)
- bring back ./i18next.js and ./i18next.min.js -> used by wildcard unpkg users...<= bad idea doing so
- main export in package.json points to cjs dist

## 17.0.1

- adapt ./index.js to 17.0.0 export

## 17.0.0

- removes checking in build files (umd) into source code - for CDN usage use: [https://unpkg.com/i18next@16.0.0/dist/umd/i18next.js](https://unpkg.com/i18next@16.0.0/dist/umd/i18next.js)
- removes named exports in main file - avoids issues in mixed exports makes usage better in commonjs scenarios (node.js) - no strange `const i18next = require('i18next').default;`
- **impact** you can't no longer `import { changeLanguage } from 'i18next'; changeLanguage('de');` you will have to `import i18next from 'i18next'; i18next.changeLanguage('de');`
- **note** if can create a own file providing the named bound functions and use that instead, sample: [https://github.com/i18next/i18next/blob/v15.0.0/src/index.js#L5](https://github.com/i18next/i18next/blob/v15.0.0/src/index.js#L5)

## 16.0.0

- removes deprecated jsnext:main from package.json
- Bundle all entry points with rollup [1256](https://github.com/i18next/i18next/pull/1256)
- **note:** dist/es -> dist/esm, dist/commonjs -> dist/cjs (individual files -> one bundled file)

## 15.1.3

- typescript: Fix type error when init with locize plugin options [1248](https://github.com/i18next/i18next/pull/1248)

## 15.1.2

- typescript: types(ReactOptions): Add missing props to React Options interface [1247](https://github.com/i18next/i18next/pull/1247)

## 15.1.1

- typescript: Update BackendModule interface to allow null or undefined for the callback [1244](https://github.com/i18next/i18next/pull/1244)

## 15.1.0

- trigger a languageChanging event

## 15.0.9

- IE: <=IE10 fix (unable to call parent constructor) [1227](https://github.com/i18next/i18next/pull/1227)

## 15.0.8

- typescript: adding init function to 3rdParty module typings and enforcing type property [1223](https://github.com/i18next/i18next/pull/1223)

## 15.0.7

- typescript: Add useSuspense to ReactOptions, fix error throwing on test [1219](https://github.com/i18next/i18next/pull/1219)

## 15.0.6

- typescript: add Interpolator interface [1213](https://github.com/i18next/i18next/pull/1213)

## 15.0.5

- typescript: Add `hashTransKey` to `ReactOptions` [1208](https://github.com/i18next/i18next/pull/1208)
- Expose error on reloadResources [1212](https://github.com/i18next/i18next/pull/1212)

## 15.0.4

- add default export on node.js entry [1204](https://github.com/i18next/i18next/pull/1204)
- typescript: Add defaultValue tests and allow second arg string as defaultValue [1206](https://github.com/i18next/i18next/pull/1206)

## 15.0.3

- typescript: accept templatestringsarray as TKey [1199](https://github.com/i18next/i18next/pull/1199)
- allow arrays on addResources

## 15.0.2

- try fixing UMD build

## 15.0.1

- fix export name on global (typo)

## 15.0.0

- update build process (while all test passes feeling more save making this a major release)

## 14.1.1

- allow empty string for array join [1191](https://github.com/i18next/i18next/issues/1191)

## 14.1.0

- support plurals in returning objecttree array [1196](https://github.com/i18next/i18next/issues/1196)

## 14.0.1

- typescript: Parameterized use of TFunction fails while WithT use works [1188](https://github.com/i18next/i18next/pull/1188)

## 14.0.0

- typescript: BREAKING Refactor generics usage [1180](https://github.com/i18next/i18next/pull/1180)

## 13.1.5

- es modules: Fix bug when import by ES Module [1179](https://github.com/i18next/i18next/pull/1179)
- typescript: Add module property [1176](https://github.com/i18next/i18next/pull/1176)

## 13.1.4

- fixes plural rule for JSON compatibility v2 introduced in 11.3.3 https://github.com/i18next/i18next/commit/d4d329fd7042f932eedf8bba1d92234707efd04c#diff-e171f9b8b4e0f5df027bd8bd7b962f1bR1140 [1174](https://github.com/i18next/i18next/issues/1174)

## 13.1.3

- TypeScript: Pull up WithT interface allowing for overrides [1172](https://github.com/i18next/i18next/pull/1172)

## 13.1.2

- Add typescript testing [1165](https://github.com/i18next/i18next/pull/1165)
- Add `transEmptyNodeValue` to `ReactOptions` [1166](https://github.com/i18next/i18next/pull/1166)
- Run prettier on typescript files for easier diffing in PRs [1167](https://github.com/i18next/i18next/pull/1167)

## 13.1.1

- fix init() attributes typings [1158](https://github.com/i18next/i18next/pull/1158)

## 13.1.0

- Support interpolation for defaultValue as parameter [1151](https://github.com/i18next/i18next/pull/1151)

## 13.0.1

- update typedefinitions [1152](https://github.com/i18next/i18next/pull/1152)

## 13.0.0

- pass options to missingInterpolationHandler [1146](https://github.com/i18next/i18next/pull/1146)
- refactor non valid keys handling [1143](https://github.com/i18next/i18next/pull/1143)

BREAKING:

- adds typescript definitions directly into this repo - no longer need to grab them from definitlytyped [1142](https://github.com/i18next/i18next/pull/1142)
- promise API added for all functions providing a callback [1130](https://github.com/i18next/i18next/pull/1130) -> means those will now return a Promise and not this -> so you can't chain eg. i18next.init().on() anylonger as init returns a Promise

## 12.1.0

- adds partialBundledLanguages flag in init options [1136](https://github.com/i18next/i18next/pull/1136)

## 12.0.0

- add hebrew update [1121](https://github.com/i18next/i18next/pull/1121)

## 11.10.2

- revert hebrew

## 11.10.1

- Adds Hebrew plural support [1121](https://github.com/i18next/i18next/pull/1121)

## 11.10.0

- Allow missingInterpolationHandler to be provided as t() option [1118](https://github.com/i18next/i18next/pull/1118)

## 11.9.1

- fixes allow overriding of fallbackLng when in options passed to t functions call

## 11.9.0

- merge load and reloadResources functionality to allow an optional callback in reloadResources

## 11.8.0

- deeper support for i18nFormats - add getResource function from format

## 11.7.0

- allows defining defaultValues for plurals -> same logic as using pluralsuffixes in translation files [details](https://www.i18next.com/translation-function/plurals#how-to-find-the-correct-plural-suffix) using eg. defaultValue_plural / defaultValue_2 based on request [1096](https://github.com/i18next/i18next/issues/1096)

## 11.6.0

- expose new store function getDataByLanguage [1087](https://github.com/i18next/i18next/pull/1087)

## 11.5.0

- EventEmitter.prototype.on returns this for chaining calls [1079](https://github.com/i18next/i18next/pull/1079)

## 11.4.0

- Allow to pass raw value to the custom interpolation escape function [1076](https://github.com/i18next/i18next/pull/1076)

## 11.3.6

- fix support zero for saveMissing plurals [1072](https://github.com/i18next/i18next/pull/1072)

## 11.3.5

- trigger loaded event only once per loaded namespace - consolidate all the loaded and done queued load calls [react-i18next 456 ](https://github.com/i18next/react-i18next/issues/456)

## 11.3.4

- fixes simplifyPluralSuffix: false cases for languages having only singular, plural [1069](https://github.com/i18next/i18next/issues/1069)

## 11.3.3

- pass down resolved to i18nFormat.parse as last argument

## 11.3.2

- Properly handle arguments containing arrays while listening to a wildcard event [1052](https://github.com/i18next/i18next/pull/1052)

## 11.3.1

- Fixes allowing setting keySeparator to false in calling t function [1051](https://github.com/i18next/i18next/pull/1051)

## 11.3.0

- Option to skip interpolation when calling t. [1050](https://github.com/i18next/i18next/pull/1050)

## 11.2.3

- Remove unnecessary warning when value is empty string [1046](https://github.com/i18next/i18next/pull/1046)

## 11.2.2

- adds used key to call parse of i18nFormat

## 11.2.1

- fixes for i18nFormat plugin

## 11.2.0

- allows new plugin of type 'i18nFormat' to override i18next format with eg. ICU format

## 11.0.0 - 11.1.1 (fixing version mismatch cdn.js - npm)

- **[BREAKING]** removes plugin of type cache. Can be replace by [i18next-chained-backend](https://github.com/i18next/i18next-chained-backend) example cache for localStorage [i18next-localstorage-backend](https://github.com/i18next/i18next-localstorage-backend#getting-started)
- **[BREAKING]** removes the support for multiload (multiRead) in backends - will just use read per language-namespace. You can enable multiRead support in backends again by using [i18next-multiload-backend-adapter](https://github.com/i18next/i18next-multiload-backend-adapter)

## 10.6.0

- adds missingInterpolationHandler [1039](https://github.com/i18next/i18next/pull/1039)

## 10.5.1

- fixes call to getPluralFormsOfKey if called with unsupported language [1032](https://github.com/i18next/i18next/issues/1032)
- Avoid mutating whitelist array. [1037](https://github.com/i18next/i18next/pull/1037)

## 10.5.0

- Adds options.silent to addResources and addResourceBundle [1024](https://github.com/i18next/i18next/pull/1024)

## 10.4.1

- forward options in backend.create saveMissing

## 10.4.0

- fixes combination of returnObject and context by returning original value for deep translation when lookup for inner returns a key (failed to translate proper) [1014](https://github.com/i18next/i18next/issues/1014)
- _[EXPERIMENTAL]_ additional you can pass `tDescription` to the `t` options or as a third param to calling `t` -> `t(key, defaultValue, tDescription);`. Those will get forwarded to the backend and can be submitted on saveMissing to provide contextual information for translators.

## 10.3.0

- new option saveMissingPlurals (default true) will enable submitting plural forms on saveMissing if t call is for plural (count passed in options).

## 10.2.2

- fixes Context and nested lost initial options [1009](https://github.com/i18next/i18next/issues/1009)

## 10.2.1

- optimize update output in log

## 10.2.0

- _[EXPERIMENTAL]_ init option updateMissing: enable to update default values if different from translated value (only useful on initial development or when keeping code as source of truth not changing values outside of code)

## 10.1.0

- return boolean, number from translator
- initial set language on translator if non set yet (after that only if loaded) [#998](https://github.com/i18next/i18next/issues/998)

## 10.0.7

- support all overloadTranslationOptionHandler in getFixedT [react-i18next/issues/332](https://github.com/i18next/react-i18next/issues/332)

## 10.0.6

- native browser es modules via adding .js where needed [PR980](https://github.com/i18next/i18next/pull/980)

## 10.0.5

- should fix sync of options in clone and its translator

## 10.0.2

- fixes issue in object return when passing in multiple keys

## 10.0.1

- fixes support for using suffix `_0` on languages only having "singular" form

## 10.0.0

- **[BREAKING]** brings pt, pt-PT, pt-BR plurals in line with, new pt reflects pt-BR and pt-PT gets a special case for plural handling http://www.unicode.org/cldr/charts/26/supplemental/language_plural_rules.html

## 9.1.0

- support for using suffix `_0` on languages only having "singular" form enables easier convert in tool chains

## 9.0.1

- propagate changeLanguage to translator after loadResources

## 9.0.0

- **[BREAKING]** removes the compatibility options to i18next v1 you can add that back like we do in our backward compatibility tests: [https://github.com/i18next/i18next/blob/master/test/backward/v1.11.1.compat.js#L45-L52](https://github.com/i18next/i18next/blob/master/test/backward/v1.11.1.compat.js#L45-L52)
- removes the compatibility options to i18next v1
- allows passing in second param as string on getFixedT returned t function so we could use that as defaultValue
- add setting maxReplaces in interpolation options to prevent endless loop in interpolation

## 8.4.3

- getFixedT lng parameter of array type -> pass as lngs to t function [PR949](https://github.com/i18next/i18next/pull/949)

## 8.4.2

- fixes merging options in clone instance...do not override passed values by values on main instance

## 8.4.1

- emits correct lng to changeLanguage event (fixes async detection behaviour) [PR933](https://github.com/i18next/i18next/pull/933)

## 8.4.0

- expose i18next.options.interpolation.format on i18next.format
- i18next.dir if not passing lng use first of i18next.languages before using i18next.language

## 8.3.0

- allows nesting objects/arrays into objects [#925](https://github.com/i18next/i18next/issues/925)

## 8.2.1

- fixes issue in async lng detection

## 8.2.0

- supports now async language detection - when language detector has member async = true

## 8.1.0

- option to disable nesting by calling `i18next.t('key', { nest: false })` [PR920](https://github.com/i18next/i18next/pull/920)
- fixes passing lng from options to formatter function if available

## 8.0.0

- nonExplicitWhitelist flag now not only gets considered on a fallback lng but also on user language. Eg. userlng 'de-AT' and whitelist ['de'] will now let de-AT pass as whitelisted if nonExplicitWhitelist is set true.

## 7.2.3

- rebuild seems we had a mistake in pushing latest build

## 7.2.2

- fixes issue in accepting string as a result of "nested" lookup [PR909](https://github.com/i18next/i18next/pull/909)

## 7.2.1

- fixes iterating over object's own properties [#904](https://github.com/i18next/i18next/pull/904)

## 7.2.0

- new init option simplifyPluralSuffix - setting it to false will treat all plurals using suffix numbers even for locals only having singular and plural
- even if no lng set or detected at least load the fallback languages
- delay init call on createInstance if not set initImmediate to false [#879](https://github.com/i18next/i18next/issues/879)

## 7.1.3

- fixes issue in returnObject tree called with options including ns: [react-i18next #240](https://github.com/i18next/react-i18next/issues/240)

## 7.1.2

- remove regex escape from format separators [#896](https://github.com/i18next/i18next/pull/896)

## 7.1.1

- change to named plugins for 3rd party - just calling init

## 7.1.0

- add option to include plugins not directly related - they get called their init function with current instance of i18next on init

## 7.0.1

- fix issue in fallback lng detection if no code was detected
- check for having a lng in append when searching locals to load on loadResources - avoid error on express middleware

## 7.0.0

- [BREAKING] Removed special cases for norwegian which resolved nb-NO to nb-NO, no will now resolve to nb-NO, nb [#870](https://github.com/i18next/i18next/issues/870) using norwegian you could migrate to old behaviour like:

  fallbackLng: {
  'nb': ['no', 'en'],
  'nn': ['no', 'en'],
  'default': ['en']
  }

- adding exports for named import (destruction es6) [#873](https://github.com/i18next/i18next/issues/873)
- change entry point for umd build to /src/i18next to avoid mixed export
- replace cloning in interpolation nesting to use object assign instead of json.stringify/parse so circular structures can be used [#875](https://github.com/i18next/i18next/issues/875)
- update all build dependencies

## 6.1.2

- fixes fix in 6.1.1

## 6.1.1

- patching same separators to lookup if the ns exists - else guess the first item is just part of the key and not meant as a namespace

## 6.1.0

- you now can use same nsSeparator and keySeparator (eg. use a dot for both)

## 6.0.3

- do not loop over objectTree if keySeparator is set to false

## 6.0.2

- fixes init flow of clone

## 6.0.1

- fixes issue in event emitter, assert all emitters get called even if one called get removed and changes the array index

## 6.0.0

- Return namespace in cimode with appendNamespaceToCIMode option (default now will only return key without namespace - independent of call to t function) [#863](https://github.com/i18next/i18next/issues/863)

## 5.0.0

- Nested keys should not be escaped by default [#854](https://github.com/i18next/i18next/issues/854)
- Make sure i18next.init() runs for i18next.cloneInstance() [#860](https://github.com/i18next/i18next/pull/860)

## 4.2.0

- adds i18next.isInitialized when isInitialized
- triggers backend loaded event before initialized

## 4.1.3 / 4.1.4

- smaller changes suggested to still inofficial support ie8 [#852](https://github.com/i18next/i18next/issues/852)

## 4.1.2

- fixes same interpolation object with multiple getFixedT() in different locales yields wrong translation [#851](https://github.com/i18next/i18next/issues/851)
- updated all build deps

## 4.1.1

- remove subs array from logger - no longer keep changing debug flag on subs if changing on main

## 4.1.0

- Custom escape function, single-quotes in nested [#843](https://github.com/i18next/i18next/pull/843)

## 4.0.0

- [BREAKING; only webpack2-beta users] will add module entry point used by webpack2, this might break your current build with webpack2-beta if configured incorrectly, see: [#836](https://github.com/i18next/i18next/issues/836)

## 3.5.2

- remove the module entry point again will be added in 4.0.0

## 3.5.1

- fix build output add a test file to test the generated build

## 3.5.0

- Setting options on individual translations override, rather than merge global configs [#832](https://github.com/i18next/i18next/issues/832)
- Create an new translator when cloning i18next instance [#834](https://github.com/i18next/i18next/pull/834)
- allows fallbackLng to be an string, an array or an object defining fallbacks for lng, lng-region plus default, eg

  fallbackLng: {
  'de-CH': ['fr', 'it', 'en'],
  'de': ['fr', 'en'],
  'zh-Hans': ['zh-Hant', 'en'],
  'zh-Hant': ['zh-Hans', 'en'],
  'default': ['en']
  }

## 3.4.4

- Fix Interpolator.escapeValue defaulting to undefined in some cases [#826](https://github.com/i18next/i18next/issues/826)

## 3.4.3

- Fix Interpolator formatter exception error propagation due to not reset RegExp indices [#820](https://github.com/i18next/i18next/issues/820)

## 3.4.2

- assert dir function does not crash if no language available

## 3.4.1

- fix issue with format containing formatSeparator for interpolation formatting

## 3.4.0

- adds formatting 'format this: {{var, formatRule}}' having a function on options.interpolation.format: function(value, format, lng) { return value } like suggested here [#774](https://github.com/i18next/i18next/issues/774)

## 3.3.1

- fixed an issue with several unescaped key in the interpolation string [#746](https://github.com/i18next/i18next/pull/746)

## 3.3.0

- allows option `nonExplicitWhitelist` on init [#741](https://github.com/i18next/i18next/pull/741)

## 3.2.0

- adds api function i18next.reloadResources(), i18next.reloadResources(lngs, ns) to trigger a reload of translations

## 3.1.0

- emits missingKey always (like console.log) even if saveMissing is of -> use missingKeyHandler if you only want the trigger only on saveMissing: true

## 3.0.0

- **[BREAKING]** per default i18next uses now the same index as used in gettext for plurals. eg. for arabic suffixes are 0,1,2,3,4,5 instead of 0,1,2,3,11,100. You can enforce old behaviour by setting compatibilityJSON = 'v2' on i18next init.
- **[BREAKING]** AMD export will be unnamed now
- don't call saveMissing if no lng

## 2.5.1

- fixes rtl support [#656](https://github.com/i18next/i18next/pull/656/files)

## 2.5.0

- allow null or empty string as defaultValue
- init option `initImmediate (default: true)` to init without immediate

## 2.4.1

- if passing resources don't immediate loading fixes [#636](https://github.com/i18next/i18next/issues/636)

## 2.4.0

- support now language code variants with scripts and other exotic forms: zh-Hans-MO, sgn-BE-fr, de-AT-1996,...
- trigger of changeLanguage, load of data with a setTimeout to allow other operations meanwhile

## 2.3.5

- Only add language to preload array when new [#613](https://github.com/i18next/i18next/pull/613/files)

## 2.3.4

- get babel 6 output IE compatible: https://jsfiddle.net/jamuhl/2qc7oLf8/

## 2.3.2

- add index to make export compatible again

## 2.3.1

- build /dist/es with included babelhelpers

## 2.3.0

- change build chain to use rollup...allows 'js:next' and reduces build from 45kb to 33kb minified (/lib --> /dist/commonjs folder, new /dist/es for rollup,...)
- fixes detection when using both context and pluralization and context not found. [#851](https://github.com/i18next/i18next/pull/581)

## 2.2.0

- return instance after init for further chaning
- make init optional on backend, cache
- package.json entry points now to /lib not to mangled version...this might be the better solution for most use cases (build chains built on npm, webpack, browserify, node,...)

## 2.1.0

- allow keySeparator, nsSeparator = false to turn that off

## 2.0.26

- extended emitted arguments on 'added' event

## 2.0.24

- fixes unneeded reload of resources that failed to load

## 2.0.23

- fixes returnObjects in case of multiple namespaces

## 2.0.22

- add options for context, pluralSeparator

## 2.0.21

- clear done load request in backendConnector

## 2.0.20

- pass full options to detectors as third arg

## 2.0.19

- do not callback err in backendConnector if no backend is specified

## 2.0.18

- check for fallbackLng exist

## 2.0.17

- adds cimode to options.whitelist if set
- emits failedLoading on load error

## 2.0.16

- adds addResource to i18next API
- fix init of i18next without options, callback

## 2.0.15

- avoid loading of resources for lng=cimode

## 2.0.14

- enhance callback on load from backend...wait for pendings

## 2.0.10

- fixing build chain
- do not post process on nested translation resolve

## 2.0.5

- fixing allow nesting on interpolated nesting vars

## 2.0.4

- don't log lng changed if no lng was detected
- extend result on arrayJoins

## 2.0.1

- assert defaults are arrays where needed
- assert calling lngUtils.toResolveHierarchy does not add undefined as code if called without code param

## 2.0.0

- complete rewrite of i18next codebase

---

## 1.11.2

- replace forEach loop to support IE8 [PR 461](https://github.com/i18next/i18next/pull/461)

## 1.11.1

- fixes issue in nesting using multiple namespaces and lookups in fallback namespaces
- Fix use of sprintf as shortcutFunction when first argument falsey [PR 453](https://github.com/i18next/i18next/pull/453)

## 1.11.0

- Add nsseparator and keyseparator as options to translation function [PR 446](https://github.com/i18next/i18next/pull/446)
- Resolves issue #448 - TypeScript errors [PR 449](https://github.com/i18next/i18next/pull/449)
- Fixing \_deepExtend to handle keys deep existing in source and target [PR 444](https://github.com/i18next/i18next/pull/444)
- `resource` to `resources` in addResources function [PR 440](https://github.com/i18next/i18next/pull/440)
- Runs multiple post processes for missing translations [PR 438](https://github.com/i18next/i18next/pull/438)
- Add support to override Ajax HTTP headers [PR 431](https://github.com/i18next/i18next/pull/431)
- Fixed mnk plural definition [PR 427](https://github.com/i18next/i18next/pull/427)
- Add dir function to return directionality of current language, closes… [PR 413](https://github.com/i18next/i18next/pull/413)

## 1.10.3

- fixes issue where lng get fixed on data-i18n-options
- [SECURITY] merges Reimplement XSS-vulnerable sequential replacement code [PR 443](https://github.com/i18next/i18next/pull/443)

## 1.10.2

- streamline callback(err, t) for case where resStore is passed in

## 1.10.1

- fixes Adds jquery like functionality without the jquery plugin. [PR 403](https://github.com/i18next/i18next/pull/403) by adding it to output

## 1.10.0

- [BREAKING] new callbacks will be node.js conform function(err, t) | Forward the error from sync fetch methods to the init callback function [PR 402](https://github.com/i18next/i18next/pull/402)
- fix fallback lng option during translations [PR 399](https://github.com/i18next/i18next/pull/399)
- Adds jquery like functionality without the jquery plugin. [PR 403](https://github.com/i18next/i18next/pull/403)

## 1.9.1

- fix fallback lng option during translations [PR 399](https://github.com/i18next/i18next/pull/399)
- Adds jquery like functionality without the jquery plugin. [PR 403](https://github.com/i18next/i18next/pull/403)

## 1.9.0

- i18n.noConflict() [PR 371](https://github.com/i18next/i18next/pull/371)
- fix fallback to default namepsace when namespace passed as an option [PR 375](https://github.com/i18next/i18next/pull/375)
- cache option for ajax requests [PR 376](https://github.com/i18next/i18next/pull/376)
- option to show key on value is empty string [PR 379](https://github.com/i18next/i18next/pull/379)
- Add isInitialized method [PR 380](https://github.com/i18next/i18next/pull/380)
- Null check for detectLngFromLocalStorage [PR 384](https://github.com/i18next/i18next/pull/384)
- support for adding timeout in configuration for ajax request [PR 387](https://github.com/i18next/i18next/pull/387)

## 1.8.2

- fixes build of commonjs with jquery file

## 1.8.0

- [BREAKING] adds custom build for commonjs with jquery...default will be without require for jquery
- fixes issue [issue 360](https://github.com/i18next/i18next/issues/360)
- expose applyReplacement on api
- save resources to localStorage when useLocaleStore is true
- add support on key is a number
- added getResourceBundle to API
- allow multiple post-processors
- fallback to singular if no plural is found fixes issue [issue 356](https://github.com/i18next/i18next/issues/356)
- access localstorage always with try catch fixes issue [issue 353](https://github.com/i18next/i18next/issues/353)

## 1.7.7

- fixes issue with stack overflow on t(lng, count)
- fixes empty value fallback when processing secondary ns

## 1.7.6

- fixes lng detection (i18next-client on npm)

## 1.7.5

- adds option to define defaultOptions, which gets merged into t(options) [issue 307](https://github.com/i18next/i18next/issues/307)
- optimization of size added by plural rules
- handle error on json parse when using internal xhr
- fixes plural/singular on count if going on fallbacks eg. fr --> en
- fixes global leak of sync in amd versions
- apply options.lowerCaseLng to fallbackLng too
- added hasResourceBundle(lng, ns) to check if bundle exists
- added experimental i18n.sync.reload --> resets resStore and reloads resources
- catch issues with localStorage quota
- changes detectlanguage to support whitelist entries

## 1.7.4

- add resource bundle gets deep extend flag i18n.addResourceBundle(lng, ns, { 'deep': { 'key2': 'value2' }}, true);
- new functions to add one key value or multiple i18n.addResource(lng, ns, key, value);, i18n.addResources(lng, ns, {'key1': 'value1', 'deep.key2': 'value2'});
- lngWhitelist merged
- override postMissing function
- allow floats for count
- added indefinite functionality for plurals
- optional set replacing vars to replace member to avoid collision with other options
- experimental optional detectLngFromLocalStorage
- fix for norwegian language

## 1.7.3

- solves issue with ie8 not providing .trim function on string -> added to shim
- set data using \$(selector).i18n() on data-i18n='[data-someDataAttr]key'
- more bullet proof state handling on failed file load
- corrected latvian plurals based on [issue 231](https://github.com/jamuhl/i18next/issues/231)
- allow array of fallback languages
- allow int in values passed to shortcut sprintf
- setLng to 'cimode' will trigger a CI mode returning 'key' instead of translation

## 1.7.2

- introducing option fallbackOnEmpty -> empty string will fallback
- added function removeResourceBundle(lng, ns) -> removes a resource set
- fixed issue with no option passed to setLng
- added ability to prepend, append content with data-i18n attributes
- introducing objectTreeKeyHandler
- fixes issue with i18n.t(null), i18n.t(undefined) throwing exception
- returnObjectTrees does not mangle arrays, functions, and regexps
- optimized structure for bower support

## 1.7.1

- fixed some typo
- allow translate to take an array of keys - take first found
- allow numbers in object trees

## 1.7.0

- test if initialisation finished before allowing calling t function
- setting option fixLng=true will return t function on init or setLng with the lng fixed for every subsequent call to t
- grab key from content if attr data-i18n has no value
- setting shortcutFunction to 'defaultValue' allows calling i18n.t(key, defaultValue)
- empty string in defaultValue is now valid no longer displaying key
- allow option cookieDomain
- fixes issue #115 out of stack exception in IE8 by recursing \_translate in objectTrees

## 1.6.3

- option to parse key if missing
- fixes issue where plural don't get translated if language is passed in t options
- fixes issue where key or defaultValue aren't postProcessed with itself as value
- fixes issue with fallbackLng = false in combination with sendMissingTo = fallback
- fixes namespace fallback loop to only loop if array has really a ns in it

## 1.6.2

- fixes some var typo
- fixes sendMissing to correct namespace
- fixes sendMissing in combination with fallbackNS

## 1.6.1

- PR #106 optionally un/escape interpolated content
- PR #101 automatic gettext like sprintf syntax detection + postprocess injection
- customload will get called on dynamicLoad too
- fixes namespace array settings if loaded resourcebundle or additional namespaces
- lookup of not existend resources can be fallbacked to other namespaces - see option fallbackNS (array or string if one ns to fallback to)
- defaultValues get postProcessed
- BREAKING: per default null values in resources get translated to fallback. This can be changed by setting option fallbackOnNull to false
- PR #81 added support for passing options to nested resources
- PR #88 added an exists method to check for the existence of a key in the resource store
- fixed issue with null value throws in applyReplacement function
- fixed issue #80 empty string lookup ends in fallback instead of returning result in language
- fixed issue with null value in resources not returning expected value
- optimized tests to use on server (nodejs) too
- allow zepto as drop in replacement for \$
- using testacular as runner
- upgraded to grunt 0.4.0
- fixed optional interpolation prefix/suffix not used in plural translation cases
- optimized check if there are multiple keys for the data-i18n attribute to parse

## 1.6.0

- option to specify target to set attributes with jquery function by using 'data-i18n-target attribute'
- function to set new options for nesting functionality
- function to add resources after init
- option to lookup in default namespace if value is not found in given namespace
- option to change interpolation prefix and suffix via translation options
- fixed issue with using ns/keyseparator on plurals, context,...
- fixed issue with posting missing when not using jquery
- post missing in correct lng if lng is given in translation options
- proper usage of deferred object in init function
- fixed issue replacing values in objectTree

## 1.5.10

- BREAKING: fixed plural rules for languages with extended plural forms (more than 2 forms)
- merged pull #61 - custom loader (enables jsonp or other loading custom loading strategies)
- escaping interpolation prefix/suffix for proper regex replace

## 1.5.9

- functions to load additional namespaces after init and to set default namespace to something else
- set if you don't want to read defaultValues from content while using jquery fc
- set dataAttribute to different value
- set cookieName to different value
- some smallbugfixes
- typesafe use of console if in debug mode

## 1.5.8

- disable cookie usage by setting init option useCookie to false
- accept empty string as translation value
- fixed bug in own ajax implementation not using proper sendType
- fixed bug for returning objTree in combination with namespace
- fixed bug in plurals of romanic lngs

## 1.5.7

- pass namespace in t() options
- interpolation nesting
- changable querystring param to look language up from

## 1.5.6

- typesafe check for window, document existance
- runnable under rhino
- seperated amd builds with/without jquery

## 1.5.5

- **BREAKING** added all plurals: suffixes will new be same as in gettext usage (number indexes key_plural_0|2|3|4|5|7|8|10|11|20|100), additional if needed signature of addRule has changed
- added sprintf as postprocessor -> postProcess = 'sprintf' and sprintf = obj or array
- set default postProcessor on init
- redone build process with grunt
- drop in replacement for jquery each, extend, ajax
- setting fallbackLng to false will stop loading and looking it up
- option to load only current or unspecific language files

## 1.5.0

- pass options to sync.\_fetchOne, use options for fetching
- support for i18next-webtranslate

## 1.4.1

- post processor
- **BREAKING:** localStorage defaults to false
- added localStorageExpirationTime for better caching control
- few bug fixes

## 1.4.0

- preload multiple languages
- translate key to other language than current
- fixed issue with namespace usage in combination with context and plurals
- more options to send missing values
- better amd support

## 1.3.4

- set type of ajax request to GET (options sendType: default POST)
- set cookie expiration (options cookieExpirationTime: in minutes)
- read / cache translation options (context, count, ...) in data-attribute (options useDataAttrOptions: default false)

## 1.3.3

- optional return an objectTree from translation
- use jquery promises or callback in initialisation
- rewrote all tests with mocha.js

## 1.3.2

- options to init i18next sync (options -> getAsync = false)
- replace all occurence of replacement string

## 1.3.1

- pass options to selector.i18n() thanks to [@hugojosefson](https://github.com/jamuhl/i18next/pull/10)
- close [issue #8(https://github.com/jamuhl/i18next/issues/8)]: Fail silently when trying to access a path with children
- cleanup
- debug flag (options.debug -> write infos/errors to console)

## 1.2.5

- fix for IE8

## 1.2.4

- added indexOf for non ECMA-262 standard compliant browsers (IE < 9)
- calling i28n() on element with data-i18n attribute will localize it now (i18n now not only works on container elements child)

## 1.2.3

- extended detectLng: switch via qs _setLng=_ or cookie _i18next_
- assert county in locale will be uppercased `en-us` -> `en-US`
- provide option to have locale always lowercased _option lowerCaseLng_
- set lng cookie when set in init function

## 1.2

- support for translation context
- fixed zero count in plurals
- init without options, callback

## 1.1

- support for multiple plural forms
- common.js enabled (for node.js serverside)
- changes to be less dependent on jquery (override it's functions, add to root if no jquery)
- enable it on serverside with node.js [i18next-node](https://github.com/jamuhl/i18next-node)

## 1.0

- support for other attribute translation via _data-i18n_ attribute
- bug fixes
- tests with qunit and sinon

## 0.9

- multi-namespace support
- loading static files or dynamic route
- jquery function for _data-i18n_ attibute
- post missing translations to the server
- graceful fallback en-US -> en -> fallbackLng
- localstorage support
- support for pluralized strings
- insertion of variables into translations
- translation nesting
