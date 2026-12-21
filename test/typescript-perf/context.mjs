// Print a standalone type-check fixture. No runtime or application dependencies.
import assert from 'node:assert/strict';

// Examples: node context.mjs mixed, node context.mjs snake 5
const [profile = 'mixed', count = '1', share = '100'] = process.argv.slice(2);
const lines = ["import type { TFunction } from 'i18next';"];
const calls = [];
const resources = {};

function mixed() {
  const keys = [];
  const literals = new Set();
  // Reuse 533 context names across the unions. The remaining 21 appear
  // only at single-valued call sites. Some context names contain "_".
  const context = (i) => {
    if (i === 220) return 'active';
    return i >= 100 && i < 141 ? `kind_${i}` : `c${String(i).padStart(3, '0')}`;
  };
  const counted = (i) => i >= 30 && i < 38;
  const add = (i, key) => keys.push([`group${i % 150}`, key]);
  const call = (i, values, optional = false, direct = false) => {
    const id = `value${calls.length}`;
    const type = values.map((value) => `'${value}'`).join(' | ') || 'string';
    values.forEach((v) => literals.add(v));
    if (!direct) lines.push(`declare const ${id}: ${type}${optional ? ' | undefined' : ''};`);
    const countOption = counted(i) ? ', count: 2' : '';
    calls.push(
      `t('group${i % 150}.status${i}', { context: ${direct ? type : id}${countOption} });`,
    );
  };

  // Number of distinct unions of each size, starting at two members.
  const histogram = [44, 29, 21, 15, 9, 7, 7, 5, 2, 2, 2, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1];
  const sizes = histogram.flatMap((n, i) => Array(n).fill(i + 2));
  let next = 0;
  const unions = sizes.map((size, i) => {
    const values = Array.from({ length: size }, () => context(next++ % 533));
    for (const value of values) {
      const key = `status${i}_${value}`;
      if (counted(i)) {
        add(i, `${key}_one`);
        add(i, `${key}_other`);
      } else add(i, key);
    }
    call(i, values, i < 25);
    return values;
  });
  assert.equal(new Set(unions.map((u) => u.join('|'))).size, 149);
  for (let i = 0; i < 104; i++) {
    const group = (i * 43) % unions.length;
    call(group, unions[group], group < 25);
  }

  // 37 inline literals (27 distinct), 20 single-valued variables and 19 wide strings.
  for (let i = 0; i < 57; i++) {
    const value = context((533 + (i < 37 ? i % 27 : i - 16)) % 554);
    add(i + 150, `status${i + 150}_${value}`);
    call(i + 150, [value], i >= 39, i < 37);
  }
  for (let i = 207; i < 226; i++) {
    add(i, `status${i}`);
    add(i, `status${i}_enabled`);
    call(i, []);
  }
  // 16 contextual pairs above, 175 ordinary pairs and one extra plural category.
  for (let i = 0; i < 175; i++) {
    add(i, `item${i}_one`);
    add(i, `item${i}_other`);
  }
  add(0, 'item0_many');

  // Make some contexts recur across unrelated keys. Five are partial matches.
  for (let i = 0; i < 196; i++) add(i, `option${i}_active${i < 5 ? '_label' : ''}`);
  for (let i = 0; i < 27; i++) {
    for (let j = 0; j < (i < 6 ? 4 : 6); j++) add(i, `extra${i}v${j}_${context(i)}`);
  }
  for (let i = 0; i < 5; i++) add(i, `item${i}_unused`);
  for (let i = keys.length; i < 5340; i++) add(i, `label${i}`);
  assert.equal(literals.size, 554);
  assert.equal(calls.length, 329);
  assert.equal(new Set(keys.map((k) => k.join('.'))).size, 5340);
  assert.equal(keys.filter(([, k]) => k.includes('_')).length, 1515);
  assert.equal(keys.filter(([, k]) => /_.*_/.test(k)).length, 119);
  const paths = new Set(keys.map((k) => k.join('.')));
  const singular = [...paths].filter((k) => k.endsWith('_one'));
  assert.equal(singular.length, 191);
  assert.ok(singular.every((k) => paths.has(k.replace(/_one$/, '_other'))));
  assert.equal([...paths].filter((k) => /_(one|other|many)$/.test(k)).length, 383);
  assert.ok(calls.some((call) => call.includes('count:')));
  const matches = [...literals]
    .map((c) => keys.filter(([, k]) => k.includes(`_${c}`)).length)
    .sort((a, b) => a - b);
  assert.deepEqual([matches[277], matches[526], matches.at(-1)], [1, 8, 197]);
  const ns = {};
  for (const [group, key] of keys) (ns[group] ??= {})[key] = 'text';
  resources.ns0 = ns;
}

function snake(namespaces, size, depth = false) {
  const prefix = depth ? 'item_code_code_code_code_' : 'item_label_number_';
  const n = Number(count);
  assert.ok([0, 1, 5, 10, 40].includes(n));
  for (let i = 0; i < namespaces; i++) {
    const ns = {};
    for (let j = 0; j < size - 40; j++) ns[`${prefix}${j}`] = 'text';
    for (let j = 0; j < 40; j++) ns[`status_c${j}`] = 'text';
    resources[`ns${i}`] = ns;
  }
  if (depth) {
    calls.push("t('status', { context: 'c0' as 'c0' | 'c1' });");
    return;
  }
  if (!n) calls.push("t('item_label_number_0');");
  for (let j = 0; j < n; j++) calls.push(`t('status', { context: 'c${j}' });`);
}

// All 40 contexts are prefixes of the longest one. Vary how many
// ordinary keys contain it without changing their length or separator count.
function dense() {
  const n = Number(count);
  const percent = Number(share);
  assert.ok([0, 1, 5, 10, 40].includes(n));
  assert.ok([0, 10, 50, 80, 100].includes(percent));
  const names = Array.from({ length: 40 }, (_, i) => 'active' + 'x'.repeat(i));
  const ns = {};
  for (let i = 0; i < 5460; i++) {
    const segment = i < (5460 * percent) / 100 ? names.at(-1) : 'unused' + 'x'.repeat(39);
    ns[`item_${segment}_label_${i}`] = 'text';
  }
  for (const name of names) ns[`status_${name}`] = 'text';
  resources.ns0 = ns;
  if (!n) calls.push(`t('${Object.keys(ns)[0]}');`);
  for (const name of names.slice(0, n)) calls.push(`t('status', { context: '${name}' });`);
}

function singleCall() {
  const ns = {};
  for (let i = 0; i < 5450; i++) ns[`item_label_number_${i}`] = 'text';
  const names = Array.from({ length: 50 }, (_, i) => `c${i}`);
  for (const name of names) ns[`status_${name}`] = 'text';
  if (profile === 'wide') {
    delete ns.item_label_number_0;
    ns.status = 'text';
    lines.push('declare const state: string;');
  } else {
    lines.push(`declare const state: ${names.map((c) => `'${c}'`).join(' | ')};`);
  }
  resources.ns0 = ns;
  calls.push("t('status', { context: state });");
}

if (profile === 'mixed') mixed();
else if (profile === 'dense') dense();
else if (profile === 'snake') snake(1, 5500);
else if (profile === 'multi') snake(3, 9600);
else if (profile === 'depth') snake(3, 9600, true);
else if (profile === 'wide' || profile === 'union50') singleCall();
else throw new Error('Expected mixed, snake, multi, dense, depth, wide or union50');

const namespaces = Object.keys(resources).map((ns) => `'${ns}'`);
lines.push(
  "declare module 'i18next' {",
  '  interface CustomTypeOptions {',
  "    defaultNS: 'ns0';",
  `    resources: ${JSON.stringify(resources, null, 2)};`,
  '  }',
  '}',
  `declare const t: TFunction<${namespaces.length === 1 ? namespaces[0] : '[' + namespaces.join(', ') + ']'}>;`,
  ...calls,
);
console.log(lines.join('\n'));
