# Context type-check fixtures

Generate a single module per compiler run. Use the same generator, compiler and config across all revisions. These manual benchmarks are separate from the type test suite.

## Profiles

- `mixed` combines 5,340 synthetic leaf paths in one typed namespace. Of these, 1,515 contain underscores and 119 contain more than one. The 383 plural forms comprise 191 co-located pairs and one extra category. Sixteen pairs carry a context. Thirteen calls pass both `context` and `count`.
- `snake 1` uses 5,500 keys with one literal context. The count can be 0, 1, 5, 10 or 40. Zero makes a single call without context.
- `multi 1` uses three namespaces with 9,600 keys each. It takes the same counts as `snake`.
- `depth` uses three namespaces with five separators per ordinary key and one call with a two-member context union.
- `wide` and `union50` each use 5,500 keys and one call. The former passes a value typed as `string` and has a base key. The latter passes a union of 50 valid contexts.
- `dense 40 80` uses 40 contexts and makes 80% of 5,460 ordinary keys survive the first pass. Another 40 keys are valid context variants. The contexts are successive prefixes of one long string. The first argument accepts the same counts as `snake`. The second accepts 0, 10, 50, 80 or 100 and defaults to 100. This deliberately stresses the case where the prefilter discards little.

The mixed profile approximates selected statistics from an application. It has 253 calls with unions of 2–25 literals, 37 with inline literals, 20 with single-valued variables and 19 with wide strings. The 329 calls cover 554 distinct possible string literals. Among those literals, the median number of raw paths containing the separator and context is 1, the 95th percentile is 8 and the maximum is 197. These counts precede plural expansion and namespace prefixing. The generator checks the distribution and co-location of plural forms. It does not reproduce the application's entire type graph.

## Running a comparison

Start in the checkout containing the generator. Set `target` to each revision's absolute checkout path and point `tsc` at a fixed compiler installation.

```sh
target="$PWD"
tsc="$PWD/node_modules/.bin/tsc"
fixture=$(mktemp -d)
node test/typescript-perf/context.mjs mixed > "$fixture/case.ts"
cat > "$fixture/tsconfig.json" <<EOF_CONFIG
{
  "compilerOptions": {
    "strict": true, "skipLibCheck": true, "noEmit": true, "types": [],
    "target": "ES2020", "module": "ESNext", "moduleResolution": "bundler",
    "paths": { "i18next": ["$target/index.d.mts"] }
  },
  "files": ["case.ts"]
}
EOF_CONFIG
"$tsc" --version
"$tsc" -p "$fixture" --extendedDiagnostics
```

Check exit status before comparing counters. A failing run may stop early. For timing comparisons, rotate revision order and use the median of at least three successful cold compiler processes. Compare `Check time` separately from instantiations and report the compiler version. The `Memory used` diagnostic is an end-of-run reading, not peak resident memory.
