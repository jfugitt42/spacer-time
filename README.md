# Spacer Time

A base-60 clock and calendar for the whole solar system: one continuous day count in Barycentric Coordinate Time (TCB), with no time zones.

```
G11.23.42.36/44:35:00
```

**[See the live clock](https://jonathan.fugitt.org/spacer-clock.html)** · **[Read the specification](SPEC.md)**

This repository holds three things.

| File | What it is |
|---|---|
| [`SPEC.md`](SPEC.md) | The specification, version 0.9 (draft) |
| [`test-vectors.json`](test-vectors.json) | Expected results for anyone writing a converter, computed independently of the library |
| [`src/spacer-time.js`](src/spacer-time.js) | The reference library: one JavaScript file with no dependencies |

## Spacer Time in one minute

- **One day is exactly 86,400 seconds of TCB**, the IAU's time scale for the whole solar system. The day turns over when the Julian Date reaches a whole number.
- **Each unit is 60 of the one below it.** Below the day: ghati (24 minutes), pala (24 seconds), vipala (0.4 seconds). Above it: gesh (60 days), shar (3,600 days), shar-gal (216,000 days).
- **Every value starts with G.** Dates use dots, times use colons, and a slash separates them. A full value is G, then shar-gal.shar.gesh.day/ghati:pala:vipala.
- **Short forms** drop places a reader already knows: `G42.36` is a date (gesh.day) and `G44:35` is a time (ghati:pala).
- **Durations carry a sign**: `G+02:30:00` is 2 ghati 30 pala, and `G+03/02:30:00` adds 3 days in front.
- **Machines store one number**: vipala since JD 0 (TCB). The written form is that number in base 60.
- **The week is 6 days**: Nabu, Ishtar, Ki, Erra, Marduk, Kayyamanu. Marduk and Kayyamanu are the weekend. The weekday is the day number divided by 6, remainder kept.
- **A day is six watches** of 10 ghati each, the same everywhere.

## Using the library

The library is one ES module. Copy [`src/spacer-time.js`](src/spacer-time.js) into a project, or install it from this repository:

```
npm install github:jfugitt42/spacer-time
```

It runs in browsers and in Node 18 or later. Installed with npm, it is imported as `'spacer-time'`.

```html
<script type="module">
  import * as spacer from './spacer-time.js';
  document.body.textContent = spacer.format(spacer.now());
</script>
```

```js
import * as spacer from './src/spacer-time.js';

// The time now, from the device clock
spacer.format(spacer.now());                             // for example 'G11.23.43.12/12:50:05'

// From UTC
const t = spacer.fromDate(new Date('2026-11-11T11:58:26.600Z'));
spacer.format(t);                                        // 'G11.23.42.36/00:00:00'
spacer.format(t, 'short-date');                          // 'G42.36'
spacer.read(t).count;                                    // 531652896000, vipala since JD 0 (TCB)
spacer.WEEKDAYS[spacer.read(t).weekday];                 // 'Nabu'
spacer.tcbMinusUtc(t);                                   // 93.579752 seconds, near enough

// To UTC
const meeting = spacer.parse('G11.23.42.36/44:35:00');
spacer.formatUtc(spacer.utcInside(meeting));             // '2026-11-12 05:48:26.42'
spacer.WATCHES[spacer.read(meeting).watch];              // 'Morning'

// Short forms are read from "now": the nearest date that ends that way
spacer.format(spacer.parse('G42.36', { now: t }));       // 'G11.23.42.36/00:00:00'
spacer.format(spacer.parse('G44:35', { now: t }));       // 'G11.23.42.36/44:35:00'
spacer.parse('G42.36', { fullDate: true });              // throws: a link or a record needs a full date

// Durations are whole vipala
const d = spacer.parseDuration('G+03/02:30:00');         // 657000
spacer.format(spacer.add(meeting, d));                   // 'G11.23.42.39/47:05:00'
spacer.formatDuration(spacer.between(t, meeting));       // 'G+44:35:00'

// Leap seconds are written 23:59:60
const leap = spacer.parseUtc('2016-12-31 23:59:60.5');   // { ms: 1483228799500, leap: true }
spacer.format(spacer.utcToTcb(leap.ms, leap.leap));      // 'G11.22.42.34/30:03:40'
```

### What the numbers are

- **An instant** is a number: milliseconds since 1970-01-01 00:00 on the TCB scale, the way a JavaScript `Date` counts UTC.
- **A duration** is a whole number of vipala, negative for "back".
- **A UTC reading** is `{ ms, leap }`. A UTC count cannot hold a leap second, so a reading inside one is the 23:59:59 before it with `leap` set.

### Functions

| Function | Does |
|---|---|
| `now()` | The current instant, from the device clock |
| `fromDate(date)`, `toDate(instant)` | To and from a JavaScript `Date` |
| `utcToTcb(utcMs, leap)`, `tcbToUtc(instant)` | To and from a UTC reading, with leap seconds |
| `tcbMinusUtc(instant)` | TCB − UTC in seconds |
| `fromCount(count)` | The instant at which a vipala count begins |
| `read(instant)` | The count, the places, and the weekday, week, spacer year and watch |
| `format(instant, form)` | Write it: `'full'`, `'date'`, `'medium-date'`, `'short-date'`, `'time'` or `'short-time'` |
| `parse(text, options)` | Read a written value. Options: `now`, `fullDate`, `lenient` |
| `parseParts(text)`, `hasFullDate(parts)`, `resolve(parts, now)` | The same in steps, for input boxes. `parseParts` does not throw, and says whether text is wrong or only half typed |
| `parseDuration(text, options)`, `formatDuration(vipala)` | Read and write a duration |
| `add(instant, vipala)`, `between(from, to)` | Arithmetic on counts |
| `parseUtc(text)`, `formatUtc(reading, digits)` | Read and write UTC as `2026-11-11 11:58:26.60` |
| `utcInside(instant)` | The first hundredth of a second of UTC inside that vipala. Use it to show a UTC time that converts back to the same value |
| `inRange(instant)` | Whether four date places can write it |
| `taiMinusUtc(utcMs)` | TAI − UTC in milliseconds at a UTC count, from the leap-second table |

Constants: `SPEC_VERSION`, `WEEKDAYS`, `WATCHES`, `PLACES`, `LEAP_SECONDS`, `RANGE`, `DAY_MS`, `VIPALA_MS`, `VIPALA_PER_DAY`. Errors are `SpacerTimeError`.

### Limits

- The library reads four date places and time to the vipala. The notation allows more in both directions.
- `parse` is strict unless asked: an uppercase G and no spaces. Pass `lenient: true` for text a person typed.
- Instants are double-precision numbers. That resolves about a quarter of a microsecond today and about 60 microseconds ten thousand years from now.
- A clock built on `now()` is as accurate as the device clock, and no better.
- UTC before 1972 converts by a convention (TAI − UTC held at 10 s), so those results are approximate.

## Writing your own converter

1. Follow the steps in [section 7 of the specification](SPEC.md#7-converting-from-utc). The worked example there shows every intermediate value.
2. Run the result against [`test-vectors.json`](test-vectors.json). The file's `about` lines say which sections must match exactly and which are measurements with a tolerance.
3. Start with `counts` and `utc_to_spacer`. `leap_seconds` then checks the second before, during and after every leap second, and `vipala_start` checks the way back to UTC.

Every UTC reading in the vectors that is paired with a Spacer value sits at least 0.1 s inside its vipala, so a small rounding difference will not flip a result.

## How the time scales relate

No clock ticks TCB. Every world's clocks convert to it.

```mermaid
flowchart TD
    TCB["<b>TCB</b><br/>the solar system's time<br/>Spacer Time: TCB in base 60"]
    TCG["<b>TCG</b><br/>Earth's coordinate time"]
    TT["<b>TT</b><br/>clocks at sea level"]
    TAI["<b>TAI</b><br/>atomic time"]
    UTC["<b>UTC</b><br/>civil time"]
    TCL["<b>TCL</b><br/>the Moon's coordinate time<br/>IAU, 2024"]
    MARS["<b>Mars</b><br/>no standard yet"]
    TCB -->|"slower by 1,279 µs a day"| TCG
    TCG -->|"slower by 60 µs a day"| TT
    TT -->|"minus 32.184 s"| TAI
    TAI -->|"minus 37 s"| UTC
    TCB --> TCL
    TCB -.-> MARS
```

The TCB to TCG step also carries a yearly wobble under 2 ms. Spacer Time read about 93.6 s ahead of UTC in December 2026, and the gap grows by 0.489 s a year.

## Tests

```
npm test
```

This runs the library against every row of `test-vectors.json`, and checks its behaviour beyond them, with Node's built-in test runner. Nothing needs installing first.

## Status

- Version 0.9 is a draft. [Section 11 of the specification](SPEC.md#11-open-decisions-in-this-draft) lists the choices that are not settled, and they may change before 1.0.
- The live page carries its own copy of the conversion code so that it stays one file. The two copies were compared function by function for this release.
- Not here yet: finer places than the vipala, a fifth date place, type declarations, and ports to other languages.
- Questions and corrections are welcome as [issues](https://github.com/jfugitt42/spacer-time/issues).

## Licence

The code is under the MIT licence, the specification text under CC BY 4.0, and the test vectors under CC0. See [`LICENSE.md`](LICENSE.md).
