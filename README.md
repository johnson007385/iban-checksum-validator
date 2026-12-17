# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/johnson007385/iban-checksum-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/johnson007385/iban-checksum-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Entry for the make.fun competition
`u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9`.

`main.ts` (plain JavaScript, Node.js standard library only) reads the
single `<id>.in` file from `MAKEFUN_INPUT_DIR` (fallback `/input`) and
writes `<id>.out` to `MAKEFUN_OUTPUT_DIR` (fallback `/output`), one
answer line per input line: `<CC> VALID`, `<CC> INVALID`, or
`XX INVALID` when a line has fewer than two leading ASCII letters.

## Approach

One pass over the input bytes, no string splitting, no regex, no
BigInt:

- Spaces are skipped and `a-z` is upper-cased as bytes arrive.
- A fast path recognises the common `LLDD` head (country code + check
  digits) in four byte checks; a slow path handles spaces anywhere
  and malformed starts. The head's numeric value is kept aside because
  the mod-97 rearrangement moves the first four characters to the end.
- Body bytes feed a running remainder directly: a digit appends one
  decimal digit, a letter appends two (`A=10` .. `Z=35`), and
  consecutive digit pairs are folded in a single step.
- The remainder is reduced mod 97 only once 12 decimal digits have
  accumulated, keeping it exact in a double (below `97 * 10^13`)
  while avoiding a modulo per byte.
- Output is written byte-by-byte into a preallocated buffer.
- Lines already known invalid are skipped with a plain byte scan
  (measured faster than `Buffer.indexOf` at these line lengths).

A line is valid iff, after removing spaces and upper-casing, it is
15..34 characters, matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`, and the
rearranged number is 1 mod 97. No country list or per-country length
is checked.

Validated locally against the kit's three public examples (including
the ~95k-line practice case, byte-identical output) and against a
slow BigInt reference implementation on randomized corpora.
