# Change log

## 0.9.0 (G11.23.43.12, 17 December 2026)

The first release: a draft for review.

- `SPEC.md`: the specification, version 0.9 (draft), drawn from Revision 4 of the live page. Section 11 lists the choices it makes that are not yet settled.
- `test-vectors.json`: expected results computed with exact rational arithmetic, independently of the library. They cover the notation, short forms, durations, the calendar, nine UTC readings across the leap-second table and beyond, the second before, during and after each of the 27 leap seconds, and the UTC instant at which seven vipala begin.
- `src/spacer-time.js`: the reference library, taken from the page's conversion code. New here: durations, a strict reader with a lenient option, and reasons for every refusal.
