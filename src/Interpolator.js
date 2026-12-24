import {
  getPathWithDefaults,
  deepFind,
  escape as utilsEscape,
  regexEscape,
  makeString,
  isString,
  splitFormats,
} from './utils.js';
import baseLogger from './logger.js';

const deepFindWithDefaults = (
  data,
  defaultData,
  key,
  keySeparator = '.',
  ignoreJSONStructure = true,
) => {
  let path = getPathWithDefaults(data, defaultData, key);
  // false, 0 and '' are values; null still falls back to a flat key
  if (path == null && ignoreJSONStructure && isString(key)) {
    path = deepFind(data, key, keySeparator);
    if (path === undefined) path = deepFind(defaultData, key, keySeparator);
  }
  return path;
};

// A value inside the `{ ... }` options of a `$t(key, { ... })`, escaped for a JSON string:
// it can not end the string, and no markup reaches the output if the options do not parse.
const escapeNestingOptionsValue = (value) =>
  makeString(value).replace(
    // eslint-disable-next-line no-control-regex
    /["'\\&<>\u0000-\u001f]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

// How often a placeholder or a nesting can start in a text, or in the texts of an object.
const countStarts = (value, marks) => {
  if (isString(value)) {
    let n = 0;
    marks.forEach((m) => {
      for (let i = value.indexOf(m); i !== -1; i = value.indexOf(m, i + 1)) n += 1;
    });
    return n;
  }
  if (value && typeof value === 'object') {
    return Object.values(value).reduce((n, v) => n + countStarts(v, marks), 0);
  }
  return 0;
};

class Interpolator {
  constructor(options = {}, logger = baseLogger) {
    this.logger = logger.create('interpolator');

    this.options = options;
    this.format = options?.interpolation?.format || ((value) => value);
    this.init(options);
  }

  init(options = {}) {
    if (!options.interpolation) options.interpolation = { escapeValue: true };

    const {
      escape,
      escapeValue,
      useRawValueToEscape,
      prefix,
      suffix,
      formatSeparator,
      unescapeSuffix,
      unescapePrefix,
      nestingPrefix,
      nestingSuffix,
      nestingOptionsSeparator,
      maxReplaces,
      alwaysFormat,
    } = options.interpolation;

    this.escape = escape !== undefined ? escape : utilsEscape;
    this.escapeValue = escapeValue !== undefined ? escapeValue : true;
    this.useRawValueToEscape = useRawValueToEscape !== undefined ? useRawValueToEscape : false;

    this.prefix = prefix ? regexEscape(prefix) : '{{';
    this.suffix = suffix ? regexEscape(suffix) : '}}';

    this.formatSeparator = formatSeparator || ',';

    this.unescapePrefix = unescapeSuffix ? '' : unescapePrefix ? regexEscape(unescapePrefix) : '-';
    this.unescapeSuffix = this.unescapePrefix
      ? ''
      : unescapeSuffix
        ? regexEscape(unescapeSuffix)
        : '';

    // the plain texts every match of the regexps starts with: a text without them has no match
    this.prefixText = prefix || '{{';
    this.nestingPrefixText = nestingPrefix || '$t(';
    this.nestingPrefix = regexEscape(nestingPrefix || '$t(');
    this.nestingSuffix = regexEscape(nestingSuffix || ')');

    this.nestingOptionsSeparator = nestingOptionsSeparator || ',';

    this.maxReplaces = maxReplaces || 1000;

    this.alwaysFormat = alwaysFormat !== undefined ? alwaysFormat : false;

    // the regexp
    this.resetRegExp();
  }

  reset() {
    if (this.options) this.init(this.options);
  }

  resetRegExp() {
    const getOrResetRegExp = (existingRegExp, pattern) => {
      if (existingRegExp?.source === pattern) {
        existingRegExp.lastIndex = 0;
        return existingRegExp;
      }
      return new RegExp(pattern, 'g');
    };

    this.regexp = getOrResetRegExp(this.regexp, `${this.prefix}(.+?)${this.suffix}`);
    this.regexpUnescape = getOrResetRegExp(
      this.regexpUnescape,
      `${this.prefix}${this.unescapePrefix}(.+?)${this.unescapeSuffix}${this.suffix}`,
    );
    // Every alternative starts with a different char (plain / " / ' / "("), so there is
    // only one way to split the input. Overlapping alternatives (e.g. `[^()"']+` inside
    // `*?`) backtrack exponentially on an unclosed `$t(` (ReDoS).
    this.nestingRegexp = getOrResetRegExp(
      this.nestingRegexp,
      `${this.nestingPrefix}((?:[^()"']|"[^"]*"|'[^']*'|\\((?:[^()"']|"[^"]*"|'[^']*')*\\))*?)${this.nestingSuffix}`,
    );
  }

  interpolate(str, data, lng, options, escape) {
    let match;
    let value;
    let replaces;
    const original = str;

    const defaultData =
      (this.options && this.options.interpolation && this.options.interpolation.defaultVariables) ||
      {};

    const handleFormat = (key) => {
      if (!key.includes(this.formatSeparator)) {
        const path = deepFindWithDefaults(
          data,
          defaultData,
          key,
          this.options.keySeparator,
          this.options.ignoreJSONStructure,
        );
        return this.alwaysFormat
          ? this.format(path, undefined, lng, { ...options, ...data, interpolationkey: key })
          : path;
      }

      const p = key.split(this.formatSeparator);
      const k = p.shift().trim();
      const f = p.join(this.formatSeparator).trim();

      return this.format(
        deepFindWithDefaults(
          data,
          defaultData,
          k,
          this.options.keySeparator,
          this.options.ignoreJSONStructure,
        ),
        f,
        lng,
        {
          ...options,
          ...data,
          interpolationkey: k,
        },
      );
    };

    // Security warning: a `{{- var}}` inside a $t() nesting options block
    // (i.e. $t(key, { ... "{{- var}}" ... })) is inserted unescaped, so an
    // attacker-controlled value that contains `"` can break out of the JSON
    // string literal and inject extra nesting options (e.g. redirect lng/ns).
    // A `{{var}}` there is escaped for JSON by nest(), whatever escapeValue is.
    // See the CHANGELOG (26.0.6 and later) and the security docs.
    // Only with debug, where warn() writes: the regexp is quadratic on a long `$t($t($t(` text,
    // and t() interpolates a missing key, which may come from a request.
    if (this.logger.debug && typeof str === 'string' && /\$t\([^)]*\{[^}]*\{\{-/.test(str)) {
      this.logger.warn(
        'nesting options string contains a variable inserted unescaped with {{- }}: ' +
          'if its value is attacker-controlled it can inject additional nesting options ' +
          '(e.g. redirect lng/ns). Use {{var}} there, which is escaped for the options, or ' +
          'sanitise untrusted input before passing it to t().',
      );
    }

    const missingInterpolationHandler =
      options?.missingInterpolationHandler || this.options.missingInterpolationHandler;

    const skipOnVariables =
      options?.interpolation?.skipOnVariables !== undefined
        ? options.interpolation.skipOnVariables
        : this.options.interpolation.skipOnVariables;

    // no placeholder at all: neither regexp can match
    if (isString(str) && !str.includes(this.prefixText)) return str;

    this.resetRegExp();

    if (!escape) {
      escape = (val) => (this.escapeValue ? this.escape(val) : val);
      // The `{ ... }` options of a `$t(key, { ... })` are left for nest(), which fills them in
      // escaped for JSON. Escaped for HTML here, a value was escaped again by the nested t().
      if (isString(str) && str.includes(this.nestingPrefixText)) {
        const nestingRegexp = new RegExp(this.nestingRegexp);
        const optionsRegexp = new RegExp(`${regexEscape(this.nestingOptionsSeparator)}[ ]*{`);
        let out = '';
        let lastEnd = 0;
        let nesting;
        while ((nesting = nestingRegexp.exec(str))) {
          const inner = nesting.index + this.nestingPrefixText.length;
          const opts = optionsRegexp.exec(nesting[1]);
          const start = opts ? inner + opts.index + opts[0].length - 1 : -1;
          // nest() takes the options up to the last `}` (formatters may follow)
          const end = inner + nesting[1].lastIndexOf('}') + 1;
          // `$t(key, {{- options}})`: the options are a variable, filled in here
          if (start !== -1 && end > start && !str.startsWith(this.prefixText, start)) {
            out +=
              this.interpolate(str.slice(lastEnd, start), data, lng, options, escape) +
              str.slice(start, end);
            lastEnd = end;
          }
        }
        if (lastEnd) return out + this.interpolate(str.slice(lastEnd), data, lng, options, escape);
      }
    }

    const todos = [
      {
        // unescape if has unescapePrefix/Suffix
        regex: this.regexpUnescape,
        safeValue: (val) => val,
      },
      {
        // regular escape on demand
        regex: this.regexp,
        safeValue: escape,
      },
    ];
    // skipOnVariables: the escape pass skips the unescaped values, offset by its own edits.
    const unescapedValues = [];
    let shift = 0;
    todos.forEach((todo) => {
      replaces = 0;
      // from the start: a t() inside a callback of the unescape pass may have moved the regexp
      todo.regex.lastIndex = 0;
      while ((match = todo.regex.exec(str))) {
        const at = match.index - shift;
        const written = unescapedValues.find(([start, end]) => at >= start && at < end);
        if (written) {
          todo.regex.lastIndex = written[1] + shift;
          continue;
        }
        const matchedVar = match[1].trim();
        const matchEnd = todo.regex.lastIndex;
        value = handleFormat(matchedVar);
        // a formatter or handler that calls t() resets the shared regexps: scan on after this match
        todo.regex.lastIndex = matchEnd;
        let fromHandler = false;
        if (value === undefined) {
          if (typeof missingInterpolationHandler === 'function') {
            const temp = missingInterpolationHandler(str, match, options);
            todo.regex.lastIndex = matchEnd;
            value = isString(temp) ? temp : '';
            fromHandler = true;
          } else if (
            options &&
            Object.prototype.hasOwnProperty.call(
              options,
              matchedVar.split(this.formatSeparator)[0].trim(),
            )
          ) {
            value = ''; // undefined becomes empty string
          } else if (skipOnVariables) {
            // keyed by the placeholder text: both passes see an unescaped `{{- var}}`.
            // Checked here too, so a call without debug does not build the strings.
            if (this.logger.debug) {
              this.logger.once(
                `${original}\u0000${match[0]}`,
                'warn',
                `missed to pass in variable ${matchedVar} for interpolating ${original}`,
              );
            }
            value = match[0];
            continue; // this makes sure it continues to detect others
          } else {
            this.logger.warn(`missed to pass in variable ${matchedVar} for interpolating ${str}`);
            value = '';
          }
        } else if (!isString(value) && !this.useRawValueToEscape) {
          value = makeString(value);
        }
        // makeString: with useRawValueToEscape, `{{- var}}` and escapeValue: false pass the raw value.
        // nest() learns whether the text came from missingInterpolationHandler instead of a value.
        const safeValue = makeString(todo.safeValue(value, fromHandler));
        // Sliced in at match.index: String.replace may hit a copy inside an earlier value.
        str = str.slice(0, match.index) + safeValue + str.slice(match.index + match[0].length);
        if (skipOnVariables) {
          if (todo.regex === this.regexpUnescape) {
            unescapedValues.push([match.index, match.index + safeValue.length]);
          } else {
            shift += safeValue.length - match[0].length;
          }
          // from matchEnd, not from lastIndex: a value's toString or an escape function that calls
          // t() resets the shared regexps too
          todo.regex.lastIndex = matchEnd + safeValue.length - match[0].length;
        } else {
          todo.regex.lastIndex = 0;
        }
        replaces++;
        if (replaces >= this.maxReplaces) {
          break;
        }
      }
    });
    return str;
  }

  nest(str, fc, options = {}) {
    let match;
    let value;

    let clonedOptions;

    // if value is something like "myKey": "lorem $(anotherKey, { "count": {{aValueInOptions}} })"
    const handleHasOptions = (key, inheritedOptions) => {
      const sep = this.nestingOptionsSeparator;
      if (!key.includes(sep)) return key;

      const c = key.split(new RegExp(`${regexEscape(sep)}[ ]*{`));

      const template = `{${c[1]}`;
      key = c[0];
      let optionsString;
      // interpolate() left the variables in the options to this: escaped for JSON, a value is
      // passed on unchanged, and the nested t() escapes it once, as a direct t() call does
      const parse = (escape) => {
        optionsString = this.interpolate(template, inheritedOptions, options.lng, options, escape);
        const matchedSingleQuotes = optionsString.match(/'/g);
        const matchedDoubleQuotes = optionsString.match(/"/g);
        if (
          ((matchedSingleQuotes?.length ?? 0) % 2 === 0 && !matchedDoubleQuotes) ||
          (matchedDoubleQuotes?.length ?? 0) % 2 !== 0
        ) {
          optionsString = optionsString.replace(/'/g, '"');
        }
        return JSON.parse(optionsString);
      };

      try {
        const parsed = parse(escapeNestingOptionsValue);
        // the nested t() reads these as text, not as values: their values are escaped here
        const verbatim = Object.keys(parsed).filter(
          (k) => k.startsWith('defaultValue') || k === 'joinArrays',
        );
        if (verbatim.length) {
          const fill = this.escapeValue
            ? (val) => escapeNestingOptionsValue(this.escape(val))
            : escapeNestingOptionsValue;
          const escaped = this.escapeValue ? parse(fill) : parsed;
          // With skipOnVariables a value adds no placeholder or nesting to them, alone or with the
          // text next to it: an option where it does is left out. Compared with the options where
          // each value is a digit that is in no mark (and an unquoted value stays a number); what a
          // missingInterpolationHandler writes stays as it is.
          const skipOnVariables =
            options.interpolation?.skipOnVariables ?? this.options.interpolation.skipOnVariables;
          const marks = [this.prefixText, this.nestingPrefixText];
          const digit = ['1', '2', '3'].find((d) => !marks.some((m) => m.includes(d)));
          const literal =
            skipOnVariables &&
            verbatim.some((k) => countStarts(escaped[k], marks) > 0) &&
            parse((val, fromHandler) => (fromHandler ? fill(val) : digit));
          verbatim.forEach((k) => {
            if (literal && countStarts(escaped[k], marks) > countStarts(literal[k], marks)) {
              this.logger.warn(
                `a value in the nesting options of ${key} adds a placeholder or a nesting to ${k}, which is left out`,
              );
              delete parsed[k];
            } else {
              parsed[k] = escaped[k];
            }
          });
        }

        clonedOptions = inheritedOptions ? { ...inheritedOptions, ...parsed } : parsed;
      } catch (e) {
        this.logger.warn(`failed parsing options string in nesting for key ${key}`, e);
        return `${key}${sep}${optionsString}`;
      }

      return key;
    };

    // nothing to nest (the common case): no copy of the regexp to scan with
    if (isString(str) && !str.includes(this.nestingPrefixText)) return str;

    // One pass over the original str with an own copy of the regexp. The nested lookups
    // (fc) reset the shared nestingRegexp, so the loop used to rescan from 0 after every
    // match: quadratic, and it nested again any `$t(...)` inside a resolved value (e.g. a
    // variable the nested lookup kept literal under skipOnVariables).
    const nestingRegexp = new RegExp(this.nestingRegexp);
    let out = '';
    let lastEnd = 0;
    while ((match = nestingRegexp.exec(str))) {
      let formatters = [];

      // the values in replace are passed on next to the options of the call (lng, ns, count, ...)
      const { replace, ...callOptions } = options;
      clonedOptions =
        replace && !isString(replace) ? { ...callOptions, ...replace } : { ...options };
      clonedOptions.applyPostProcessor = false; // avoid post processing on nested lookup
      clonedOptions.returnDetails = false; // the nested value is written into the text
      // assert we do not get a endless loop on interpolating defaultValue (or a plural form of it) again and again
      delete clonedOptions.defaultValue;
      Object.keys(clonedOptions).forEach((k) => {
        if (k.startsWith(`defaultValue${this.options.pluralSeparator}`)) delete clonedOptions[k];
      });

      /**
       * If there is more than one parameter (contains the format separator). E.g.:
       *   - t(a, b)
       *   - t(a, b, c)
       *
       * And those parameters are not dynamic values (parameters do not include curly braces). E.g.:
       *   - Not t(a, { "key": "{{variable}}" })
       *   - Not t(a, b, {"keyA": "valueA", "keyB": "valueB"})
       *
       * Since v25.3.0 also this is possible: https://github.com/i18next/i18next/pull/2325
       */
      const keyEndIndex = /{.*}/s.test(match[1])
        ? match[1].lastIndexOf('}') + 1
        : match[1].indexOf(this.formatSeparator);
      if (keyEndIndex !== -1) {
        // a separator inside a format's options stays: $t(key, join(separator: ', '))
        formatters = splitFormats(match[1].slice(keyEndIndex), this.formatSeparator)
          .map((elem) => elem.trim())
          .filter(Boolean);
        match[1] = match[1].slice(0, keyEndIndex);
      }

      value = fc(handleHasOptions.call(this, match[1].trim(), clonedOptions), clonedOptions);

      // is only the nesting key (key1 = '$(key2)') return the value without stringify
      if (value && match[0] === str && !isString(value)) return value;

      // no string to include or empty
      if (!isString(value)) value = makeString(value);
      if (!value) {
        this.logger.warn(`missed to resolve ${match[1]} for nesting ${str}`);
        value = '';
      }

      if (formatters.length) {
        value = formatters.reduce(
          (v, f) =>
            this.format(v, f, options.lng, { ...options, interpolationkey: match[1].trim() }),
          value.trim(),
        );
      }

      // Nested keys should not be escaped by default #854
      // Sliced in, not String.replace, so `$&`, `$'`, "$`" and `$$` in the value stay literal.
      // makeString: a formatter in the nesting chain may have returned a non-string.
      out += str.slice(lastEnd, match.index) + makeString(value);
      lastEnd = nestingRegexp.lastIndex;
      this.regexp.lastIndex = 0;
    }
    // no match: str untouched (it may be a non-string)
    return lastEnd ? out + str.slice(lastEnd) : str;
  }
}

export default Interpolator;
