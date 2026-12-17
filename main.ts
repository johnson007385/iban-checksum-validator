// Fastest Bulk IBAN Checksum Validator in Node
//
// One pass over the input bytes. For each line: spaces are skipped and
// a-z is upper-cased as bytes arrive. The first two non-space bytes must
// be ASCII letters (the country code), the next two must be digits
// (check digits); their combined numeric value is kept aside because
// the mod-97 rearrangement moves them to the end. Body bytes feed a
// running remainder directly: a digit appends one decimal digit, a
// letter appends two (A=10 .. Z=35). The remainder is reduced mod 97
// only once 12 decimal digits have accumulated, which keeps it exact
// in a double (below 97 * 10^13) while avoiding a modulo per byte.
// Consecutive digit pairs are folded in one step. A line is valid iff
// it is 15..34 characters, matches the IBAN shape, and the rearranged
// number is 1 mod 97. Anything else is INVALID, with XX when the line
// has fewer than two leading ASCII letters.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inputDir).find((f) => f.endsWith('.in'));
const buf = readFileSync(join(inputDir, name));
const n = buf.length;

let cap = n + 65536;
let out = Buffer.allocUnsafe(cap);
let o = 0;
let i = 0;

while (i < n) {
  if (o + 11 > cap) {
    const bigger = Buffer.allocUnsafe(cap * 2);
    out.copy(bigger, 0, 0, o);
    out = bigger;
    cap *= 2;
  }

  let pos = 0; // non-space characters seen on this line (-1: line ended in head)
  let c0 = 88; // 'X'
  let c1 = 88;
  let head = 0; // numeric value of the first four characters
  let bad = false;
  let ccOk = false;
  let rem = 0;
  let dig = 0; // decimal digits accumulated in rem since last reduction

  // Fast head: the common case is LLDD with no leading spaces.
  {
    const a = buf[i];
    const b = buf[i + 1];
    const d = buf[i + 2];
    const e = buf[i + 3];
    if (
      ((a >= 65 && a <= 90) || (a >= 97 && a <= 122)) &&
      ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) &&
      d >= 48 && d <= 57 &&
      e >= 48 && e <= 57
    ) {
      const la = a >= 97;
      const lb = b >= 97;
      const va = la ? a - 87 : a - 55;
      const vb = lb ? b - 87 : b - 55;
      c0 = la ? a - 32 : a;
      c1 = lb ? b - 32 : b;
      ccOk = true;
      head = (va * 100 + vb) * 100 + (d - 48) * 10 + (e - 48);
      pos = 4;
      i += 4;
    }
  }

  // Slow head: spaces anywhere, or a malformed start.
  while (pos < 4 && i < n) {
    const c = buf[i++];
    if (c === 10) {
      pos = -1;
      break;
    }
    if (c === 32) continue;
    if (pos < 2) {
      let v;
      let u;
      if (c >= 65 && c <= 90) {
        v = c - 55;
        u = c;
      } else if (c >= 97 && c <= 122) {
        v = c - 87;
        u = c - 32;
      } else {
        bad = true;
        break;
      }
      if (pos === 0) {
        c0 = u;
        head = v;
        pos = 1;
      } else {
        c1 = u;
        ccOk = true;
        head = head * 100 + v;
        pos = 2;
      }
    } else {
      if (c < 48 || c > 57) {
        bad = true;
        break;
      }
      head = head * 10 + (c - 48);
      pos++;
    }
  }

  let valid = false;
  if (pos === -1 || bad || pos < 4) {
    if (!ccOk) {
      c0 = 88;
      c1 = 88;
    }
    if (bad) {
      while (i < n && buf[i] !== 10) i++;
      if (i < n) i++;
    }
  } else {
    let bodyBad = false;
    while (i < n) {
      const c = buf[i++];
      if (c <= 32) {
        if (c === 10) break;
        if (c === 32) continue;
        bodyBad = true;
        break;
      }
      let v;
      let m;
      if (c >= 48 && c <= 57) {
        const c2 = buf[i];
        if (c2 >= 48 && c2 <= 57) {
          i++;
          v = (c - 48) * 10 + (c2 - 48);
          m = 100;
          pos++;
          dig += 2;
        } else {
          v = c - 48;
          m = 10;
          dig++;
        }
      } else if (c >= 65 && c <= 90) {
        v = c - 55;
        m = 100;
        dig += 2;
      } else if (c >= 97 && c <= 122) {
        v = c - 87;
        m = 100;
        dig += 2;
      } else {
        bodyBad = true;
        break;
      }
      if (++pos > 34) {
        bodyBad = true;
        break;
      }
      rem = rem * m + v;
      if (dig >= 12) {
        rem %= 97;
        dig = 0;
      }
    }
    if (bodyBad) {
      while (i < n && buf[i] !== 10) i++;
      if (i < n) i++;
    } else if (pos >= 15) {
      // Append the first four characters (6 decimal digits) to the body;
      // 10^6 mod 97 = 27, so the shift folds into a small multiplier.
      valid = ((rem % 97) * 27 + head) % 97 === 1;
    }
  }

  out[o] = c0;
  out[o + 1] = c1;
  out[o + 2] = 32;
  if (valid) {
    out[o + 3] = 86; // V
    out[o + 4] = 65; // A
    out[o + 5] = 76; // L
    out[o + 6] = 73; // I
    out[o + 7] = 68; // D
    out[o + 8] = 10;
    o += 9;
  } else {
    out[o + 3] = 73; // I
    out[o + 4] = 78; // N
    out[o + 5] = 86; // V
    out[o + 6] = 65; // A
    out[o + 7] = 76; // L
    out[o + 8] = 73; // I
    out[o + 9] = 68; // D
    out[o + 10] = 10;
    o += 11;
  }
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, name.slice(0, -3) + '.out'), out.subarray(0, o));
