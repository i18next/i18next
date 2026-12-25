import baseLogger from './logger.js';
import { getCleanedCode, splitFormats } from './utils.js';

// Options split at `;`, except inside a quoted value: `separator: '; '` is one option. As in
// splitFormats, the quote closes before the next `;` or at the end; one that never closes is text.
const splitOptions = (str) => {
  const opts = [];
  const closing = /'\s*(?=;|$)/g;
  let canClose = true; // once no closing quote is found, there is none further on either
  let start = 0;

  while (start <= str.length) {
    let end = str.indexOf(';', start);
    if (end === -1) end = str.length;

    const opening = canClose && /^[^:]*:\s*'/.exec(str.slice(start, end));
    if (opening) {
      closing.lastIndex = start + opening[0].length;
      canClose = closing.test(str);
      if (canClose) end = closing.lastIndex;
    }

    opts.push(str.slice(start, end));
    start = end + 1;
  }

  return opts;
};

const parseFormatStr = (formatStr) => {
  const trimmed = formatStr.trim();
  let formatName = trimmed.toLowerCase();
  const formatOptions = {};
  const openIdx = trimmed.indexOf('(');
  if (openIdx > -1) {
    formatName = trimmed.slice(0, openIdx).toLowerCase().trim();

    const closeIdx = trimmed.lastIndexOf(')');
    const optStr =
      closeIdx > openIdx ? trimmed.slice(openIdx + 1, closeIdx) : trimmed.slice(openIdx + 1);

    // extra for currency
    if (formatName === 'currency' && !optStr.includes(':')) {
      if (!formatOptions.currency) formatOptions.currency = optStr.trim();
    } else if (formatName === 'relativetime' && !optStr.includes(':')) {
      if (!formatOptions.range) formatOptions.range = optStr.trim();
    } else {
      const opts = splitOptions(optStr);

      opts.forEach((opt) => {
        if (opt) {
          const [key, ...rest] = opt.split(':');
          const val = rest
            .join(':')
            .trim()
            .replace(/^'+|'+$/g, ''); // trim and replace ''

          const trimmedKey = key.trim();

          if (!formatOptions[trimmedKey]) formatOptions[trimmedKey] = val;
          if (val === 'false') formatOptions[trimmedKey] = false;
          if (val === 'true') formatOptions[trimmedKey] = true;
          if (!isNaN(val) && val.trim() !== '') formatOptions[trimmedKey] = parseFloat(val);
        }
      });
    }
  }

  return {
    formatName,
    formatOptions,
  };
};

// The cache key holds the options of the t() call, and so its other interpolated values: a
// formatter is kept for each new one. Without a limit, a long running process that formats ever
// new amounts, dates or names keeps them all (#2227).
const cachedFormattersLimit = 1000;

const createCachedFormatter = (fn) => {
  const cache = new Map();
  return (v, l, o) => {
    let optForCache = o;
    // the value to format is passed to the formatter, not built into it: one formatter serves
    // every value (#2492). Other values of the call stay in the key.
    if (o?.interpolationkey && o[o.interpolationkey] !== undefined) {
      optForCache = { ...o, [o.interpolationkey]: undefined };
    }
    let key;
    try {
      key = l + JSON.stringify(optForCache);
    } catch (e) {
      // options are not serializable (e.g. BigInt or circular values): format without the cache
      return fn(getCleanedCode(l), o)(v);
    }
    let frm = cache.get(key);
    if (!frm) {
      frm = fn(getCleanedCode(l), o);
      // forget the oldest formatter, which is made again if it is needed
      if (cache.size >= cachedFormattersLimit) cache.delete(cache.keys().next().value);
      cache.set(key, frm);
    }
    return frm(v);
  };
};

const createNonCachedFormatter = (fn) => (v, l, o) => fn(getCleanedCode(l), o)(v);

class Formatter {
  constructor(options = {}) {
    this.logger = baseLogger.create('formatter');
    this.options = options;
    this.init(options);
  }

  init(services, options = { interpolation: {} }) {
    // the instance's logger (the constructor runs init() with the options instead of the services)
    if (services?.logger?.create) this.logger = services.logger.create('formatter');
    this.formatSeparator = options.interpolation.formatSeparator || ',';
    const cf = options.cacheInBuiltFormats ? createCachedFormatter : createNonCachedFormatter;
    this.formats = {
      number: cf((lng, opt) => {
        const formatter = new Intl.NumberFormat(lng, { ...opt });
        return (val) => formatter.format(val);
      }),
      currency: cf((lng, opt) => {
        const formatter = new Intl.NumberFormat(lng, { ...opt, style: 'currency' });
        return (val) => formatter.format(val);
      }),
      datetime: cf((lng, opt) => {
        const formatter = new Intl.DateTimeFormat(lng, { ...opt });
        return (val) => formatter.format(val);
      }),
      relativetime: cf((lng, opt) => {
        const formatter = new Intl.RelativeTimeFormat(lng, { ...opt });
        return (val) => formatter.format(val, opt.range || 'day');
      }),
      list: cf((lng, opt) => {
        const formatter = new Intl.ListFormat(lng, { ...opt });
        return (val) => formatter.format(val);
      }),
    };
  }

  add(name, fc) {
    this.formats[name.toLowerCase().trim()] = fc;
  }

  addCached(name, fc) {
    this.formats[name.toLowerCase().trim()] = createCachedFormatter(fc);
  }

  format(value, format, lng, options = {}) {
    if (!format) return value;
    if (value == null) return value;
    const formats = splitFormats(format, this.formatSeparator);

    const result = formats.reduce((mem, f) => {
      const { formatName, formatOptions } = parseFormatStr(f);

      if (this.formats[formatName]) {
        let formatted = mem;
        try {
          // options passed explicit for that formatted value
          const valOptions = options?.formatParams?.[options.interpolationkey] || {};

          // language
          const l = valOptions.locale || valOptions.lng || options.locale || options.lng || lng;

          formatted = this.formats[formatName](mem, l, {
            ...formatOptions,
            ...options,
            ...valOptions,
          });
        } catch (error) {
          this.logger.warn(error);
        }
        return formatted;
      } else {
        this.logger.warn(`there was no format function for ${formatName}`);
      }
      return mem;
    }, value);

    return result;
  }
}

export default Formatter;
