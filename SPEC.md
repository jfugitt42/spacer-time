# Spacer Time Specification

**Version 0.9, draft** · G11.23.43.12 · 17 December 2026

Author: Jonathan Fugitt · Live clock and notes: <https://jonathan.fugitt.org/spacer-clock.html>

> **Status.** This is a draft for review. It was drawn from the notes on the live page (Revision 4) and adds the rules the page leaves open. Those additions are listed in [section 11](#11-open-decisions-in-this-draft) and are not settled. If this draft and the page disagree, treat it as an error in the draft.

Spacer Time is a base-60 clock and calendar for the whole solar system: one continuous day count in Barycentric Coordinate Time, with no time zones.

```
G11.23.42.36/44:35:00
| |  |  |  |  |  |  +- vipala    0.4 seconds
| |  |  |  |  |  +---- pala      24 seconds
| |  |  |  |  +------- ghati     24 minutes
| |  |  |  +---------- day       86,400 seconds of TCB
| |  |  +------------- gesh      60 days
| |  +---------------- shar      3,600 days
| +------------------- shar-gal  216,000 days
+--------------------- the marker: every Spacer value starts with G
```

## 1. Scope and conformance

This document has four parts.

- **The core** (sections 2 to 6): the definition, the units, the count, the written form and durations.
- **Conversion** (section 7): how to get Spacer Time from UTC and back.
- **Civil conventions** (section 8): the week, the weekday names, the spacer year and the watches.
- **Notes** (section 9): reasons, figures and background. Nothing in the notes is a requirement.

The words MUST, MUST NOT, SHOULD and MAY are used as in BCP 14 (RFC 2119, RFC 8174) when they appear in capitals.

An implementation takes one or more of these roles:

| Role | What it does | Sections | Test vectors it reproduces |
|---|---|---|---|
| Writer | Produces Spacer values | 4, 5, 6 | `counts`, `forms`, `durations`, `arithmetic` |
| Reader | Accepts Spacer values | 4, 5, 6 | `counts`, `short_forms`, `durations`, `durations_read_but_not_canonical`, `refused`, `durations_refused` |
| Converter | Turns UTC into Spacer Time, or back | 7 | `leap_second_table`, `utc_to_spacer`, `leap_seconds`, `vipala_start` |
| Calendar | Shows a weekday, week, spacer year or watch | 8 | `calendar` |

An implementation conforms in a role when it meets every MUST for that role and reproduces those sections of [`test-vectors.json`](test-vectors.json). Section 10 describes the file.

## 2. Definition

> Spacer Time is a continuous sexagesimal representation of Julian Date expressed in Barycentric Coordinate Time (TCB), as defined by the International Astronomical Union. One Spacer day comprises exactly 86,400 seconds of TCB. All primary subdivisions and multiples of the day are successive integer powers of sixty.

- TCB's origin and rate are fixed by the IAU. TCB read 1977 January 1, 00:00:32.184 at the instant 1977 January 1, 00:00:00 TAI at the geocentre (JD 2443144.5003725).
- JD 0 is the nominal origin of the numbering, not a measured instant.
- The day rolls over when the Julian Date reaches a whole number.
- There are no time zones, no leap seconds and no daylight saving.
- Spacer Time is TCB. A count of days of UTC, TT or TDB is not Spacer Time, however it is written.

## 3. Units

Each unit is 60 of the one below it.

| Unit | In days | In seconds of TCB |
|---|---|---|
| shunutag | 12,960,000 | |
| shar-gal | 216,000 | |
| shar | 3,600 | |
| gesh | 60 | |
| **day** | **1** | **86,400 exactly** |
| ghati | 1/60 | 1,440 (24 minutes) |
| pala | 1/3,600 | 24 |
| vipala | 1/216,000 | 0.4 exactly |
| prativipala | 1/60⁴ | 1/150 (about 6.7 milliseconds) |
| para | 1/60⁵ | 1/9,000 (about 0.11 milliseconds) |
| tatpara | 1/60⁶ | 1/540,000 (about 1.9 microseconds) |

- The second, the minute and the hour keep their SI meanings. They are not reused as names.
- Unit names are written in lower case.
- The week, the spacer year and the watch are not powers of 60. They are civil conventions (section 8).

## 4. The count

The machine form of an instant is one whole number, **vipala since JD 0 (TCB)**:

```
N = floor(JD_TCB × 216,000)
```

- **Truncate, never round.** N is cut off, so every place of a written value shows the unit in progress. A writer MUST NOT round up to the next vipala.
- The written form is N in base 60. From the right, its base-60 digits are the vipala, pala, ghati, day, gesh, shar, shar-gal and shunutag places.
- The day number is `floor(N / 216,000)`, which is the Julian day number on the TCB scale.
- N is zero or more. Dates before JD 0 are outside this version.
- Four date places hold N up to 60⁷ − 1 = 2,799,359,999,999. A 64-bit integer holds that, and so does a double-precision float, exactly.
- For finer precision, count a smaller unit the same way: prativipala since JD 0 is `floor(JD_TCB × 216,000 × 60)`, and so on down.

## 5. Written form

### 5.1 Grammar

In ABNF (RFC 5234):

```abnf
value     = instant / duration

instant   = %x47 ( date [ "/" time ] / time )     ; %x47 is an uppercase G
duration  = %x47 sign [ days "/" ] time

date      = place 1*( "." place )                 ; the last place is the day
time      = place 1*( ":" place )                 ; the first place is the ghati
days      = place *( "." place )                  ; whole days in base 60
sign      = "+" / "-"
place     = 2DIGIT                                ; 00 to 59
```

Beyond the grammar, no place is above 59.

### 5.2 What the places mean

- **Date places are named from the right**: day, gesh, shar, shar-gal, and then shunutag.
- **Time places are named from the left**: ghati, pala, vipala, then prativipala, para, tatpara, and unnamed places after that.
- So a date is shortened from the left and always ends at the day. A time is shortened from the right and always starts at the ghati. Dots mark a date and colons mark a time, and that is how `G42.36` and `G44:35` are told apart.

| Form | Example | Places |
|---|---|---|
| Full | `G11.23.42.36/44:35:00` | shar-gal.shar.gesh.day/ghati:pala:vipala |
| Date | `G11.23.42.36` | shar-gal.shar.gesh.day |
| Medium date | `G23.42.36` | shar.gesh.day; comes round every 216,000 days, about 591 Earth years |
| Short date | `G42.36` | gesh.day; comes round every 3,600 days |
| Time | `G44:35:00` | ghati:pala:vipala |
| Short time | `G44:35` | ghati:pala |

A short date and a time may be joined, as in `G42.36/44:35`.

- A date of four places is complete. Its day number is the four places read as one base-60 number.
- A date with no time names the whole day. Where an instant is needed, it is the first vipala of that day.
- A time with no vipala place names the whole pala. Where an instant is needed, it is the first vipala of that pala.
- Finer precision adds places after the vipala, each behind another colon. `G44:35:00:12` is 12 prativipala past `G44:35:00`. There are no decimal fractions: `G44:35:00.5` is not a Spacer value.
- No place goes above 59. When the shar-gal place fills, at JD 12,960,000 (around the year 30,771 CE), the shunutag place is written in front: `G01.00.00.00.00/00:00:00` follows `G59.59.59.59/59:59:59`. A four-place date keeps meaning the first 12,960,000 days.

### 5.3 Rules for writers

A writer:

- MUST start every value with an uppercase `G`, attached with no space.
- MUST write every place with two digits, `00` to `59`, in the digits 0 to 9.
- MUST use dots between date places, colons between time places and one slash between the date and the time, with no spaces.
- MUST truncate (section 4).
- MUST give all four date places wherever the value may be read later, elsewhere or by a machine: records, logs, links, file names and data exchange. The short forms are for people who know roughly when the value was written.
- SHOULD write the full form, four date places and three time places, when nothing calls for another.

### 5.4 Rules for readers

A reader:

- MUST refuse text the grammar does not produce, and any place above 59. That covers a place that is not exactly two digits, a decimal fraction, a second slash, a date of one place and a time of one place.
- MUST refuse a duration where an instant is expected, and an instant where a duration is expected. The sign after the `G` tells them apart.
- MAY refuse places it does not keep: a fifth date place, or places finer than the vipala. If it accepts finer places than it keeps, it MUST cut them off, never round them.
- MUST read short forms by the rule in 5.5, or refuse them.

### 5.5 Reading a short form

A short form leaves out its leading date places, so it is read from a **reference instant**. That is the moment of reading, or the date of the document the value appears in when that is known.

- **A time alone** is on the reference day.
- **A short or medium date** is the nearest date that ends in the places written, counted in whole days from the reference day. If two dates are equally near, it is the later one.
- There are no dates before `G00.00.00.00`, so an earlier date is never the answer.

In numbers: let D be the reference day number, n the number of date places written (2 or 3), T those places read as one base-60 number, and C = 60ⁿ. The day meant is

```
T + floor((D − T) / C + 1/2) × C
```

and if that is below 0, C is added.

With the reference instant `G11.23.43.11/47:19:24`:

| Written | Read as | Why |
|---|---|---|
| `G42.36` | `G11.23.42.36/00:00:00` | 35 days back is the nearest |
| `G44:35` | `G11.23.43.11/44:35:00` | a time alone is on the reference day |
| `G12.00` | `G11.24.12.00/00:00:00` | 1,729 days ahead beats 1,871 days back |
| `G54.00.00` | `G10.54.00.00/00:00:00` | 106,991 days back beats 109,009 days ahead |

### 5.6 The forgiving reader

A reader that takes typed input from a person MAY forgive three things, and only these:

- a lowercase `g`;
- spaces at the ends, after the `G` and around the slash;
- a missing `G` on an instant, where the field can only hold a Spacer value.

For a duration it MAY forgive a lowercase `g`, spaces at the ends and the minus sign U+2212. In a duration the `G` and the sign are always needed.

Nothing else is forgiven: not one-digit places, not places above 59, not other separators. A writer never produces the forgiven spellings, and a reader of records, links or exchanged data MUST NOT accept them.

## 6. Durations

A duration is a length of time, written with a sign after the `G`.

| Written | Meaning | Vipala |
|---|---|---|
| `G+02:30:00` | 2 ghati 30 pala | 9,000 |
| `G-00:00:01` | one vipala back | −1 |
| `G+03/02:30:00` | 3 days, 2 ghati and 30 pala | 657,000 |
| `G+01.00/00:00:00` | 60 days | 12,960,000 |
| `G+00:00:00` | zero | 0 |

- The sign is always written: `+` for later and `-` for earlier. Without a sign the text is a time of day. `G02:30:00` is a time and `G+02:30:00` is a duration.
- The time part is ghati:pala:vipala. It follows the rules for times: it may stop at the pala, and finer places may follow the vipala.
- Whole days go before a slash. A day count above 59 takes more places with dots, most significant first, as a date does.
- In vipala, a duration is `days × 216,000 + ghati × 3,600 + pala × 60 + vipala`, with the sign.
- **Canonical form.** A writer gives all three time places, gives the days and their slash only when there is at least one whole day, starts the days with a place that is not `00`, and writes zero as `G+00:00:00`. A reader also accepts `G+02:30`, `G+00/02:30:00` and `G-00:00:00`.
- **Arithmetic is on counts.** An instant plus a duration is the instant whose count is the sum. The duration from one instant to another is the second count minus the first. `G11.23.42.36/44:35:00` plus `G+03/02:30:00` is `G11.23.42.39/47:05:00`.
- A duration is an interval of TCB. The same interval timed on an Earth clock reads shorter by 1.55 parts in 100 million, which is 0.489 seconds a year.

## 7. Converting from UTC

No physical clock ticks TCB, so every clock converts to it. This section gives the conversion from UTC.

### 7.1 From UTC to Spacer Time

In these steps a Julian Date on any scale is `2440587.5 + (days since 1970 January 1, 00:00 on that scale)`.

1. **TAI** = UTC + (TAI − UTC), with TAI − UTC from the table in 7.2.
2. **TT** = TAI + 32.184 s.
3. **TDB** = TT + 0.001657 s × sin(g) + 0.000014 s × sin(2g), where g = 357.53° + 0.98560028° × (JD_TT − 2451545.0).
4. **TCB** = TDB + L_B × (JD_TCB − T0) × 86,400 s + 0.0000655 s, where L_B = 1.550519768 × 10⁻⁸ and T0 = 2443144.5003725.
5. **N** = floor(JD_TCB × 216,000), and the written value is N in base 60 (section 4).

JD_TCB appears on both sides of step 4. Solved for the difference, the step is

```
TCB − TDB = (L_B × (JD_TDB − T0) × 86,400 s + 0.0000655 s) / (1 − L_B)
```

Writing JD_TDB for JD_TCB on the right of step 4 instead changes the result by under a microsecond this century.

Step 4 is the IAU's definition of TDB (2006 Resolution B3) turned around. The constants L_B, T0 and 0.0000655 s (the IAU's TDB0, with its sign changed) are fixed by that resolution and MUST be used exactly. Step 3 is the short form of TDB − TT printed in *The Astronomical Almanac*.

**Worked example**, for 2026-11-11 11:58:26.60 UTC:

| Step | Value |
|---|---|
| TAI − UTC | 37 s |
| JD_TT | 2461355.9997197 |
| g | 10027.2541°, which is 307.2541° |
| TDB − TT | −0.001332 s |
| TCB − TDB | 24.397084 s |
| TCB − UTC | 37 + 32.184 − 0.001332 + 24.397084 = 93.579752 s |
| TCB reading | 2026-11-11 12:00:00.179752, so JD_TCB = 2461356.0000020806 |
| JD_TCB × 216,000 | 531,652,896,000.449 |
| N | 531,652,896,000 |
| Written | `G11.23.42.36/00:00:00` |

### 7.2 Leap seconds

TAI − UTC in seconds, from 00:00 UTC on the date shown:

| From | s | From | s | From | s | From | s |
|---|---|---|---|---|---|---|---|
| 1972-01-01 | 10 | 1979-01-01 | 18 | 1990-01-01 | 25 | 1997-07-01 | 31 |
| 1972-07-01 | 11 | 1980-01-01 | 19 | 1991-01-01 | 26 | 1999-01-01 | 32 |
| 1973-01-01 | 12 | 1981-07-01 | 20 | 1992-07-01 | 27 | 2006-01-01 | 33 |
| 1974-01-01 | 13 | 1982-07-01 | 21 | 1993-07-01 | 28 | 2009-01-01 | 34 |
| 1975-01-01 | 14 | 1983-07-01 | 22 | 1994-07-01 | 29 | 2012-07-01 | 35 |
| 1976-01-01 | 15 | 1985-07-01 | 23 | 1996-01-01 | 30 | 2015-07-01 | 36 |
| 1977-01-01 | 16 | 1988-01-01 | 24 | | | 2017-01-01 | 37 |
| 1978-01-01 | 17 | | | | | | |

- The last second of the day before each date after the first is a leap second, written 23:59:60. A reading of 23:59:60.x is the instant one second after 23:59:59.x on that day.
- A converter MUST accept seconds of 60 in those 27 leap seconds and nowhere else, and MUST write seconds of 60 for an instant inside one.
- **The last value, 37 s, is assumed to stay.** IERS Bulletin C 72 (6 July 2026) schedules no leap second for the end of 2026, and CGPM Resolution 5 (2026) makes UTC continuous from 20 May 2027. If a leap second were announced after all, a new version of this document would add the row.

### 7.3 From Spacer Time to UTC

Run the steps backward from the instant JD_TCB = N / 216,000, the start of vipala N:

1. TDB = TCB − L_B × (JD_TCB − T0) × 86,400 s − 0.0000655 s.
2. TT = TDB − 0.001657 s × sin(g) − 0.000014 s × sin(2g), with g as in 7.1. Reading g at JD_TDB in place of JD_TT changes the result by under a picosecond.
3. TAI = TT − 32.184 s.
4. UTC = TAI − (TAI − UTC), with TAI − UTC from the table for that UTC date, and seconds of 60 inside a leap second.

A vipala lasts 0.4 s and almost never starts on a round UTC time. A converter that shows one UTC time for a Spacer value SHOULD show a time inside the vipala, so that converting it back returns the same value. The reference library shows the first hundredth of a second inside it: `G11.23.42.36/00:00:00` begins at 2026-11-11 11:58:26.420248 UTC and is shown as 11:58:26.43.

### 7.4 Before 1972

The table starts in 1972. Before then UTC was not a whole number of seconds from TAI, and before the 1960s there was no UTC.

- A converter MAY refuse UTC readings before 1972-01-01.
- A converter that accepts them MUST hold TAI − UTC at 10 s and SHOULD mark the result approximate. Expect an error of seconds in the 1960s and more further back.
- Calendar dates are Gregorian throughout, run backward before 1582, with year 0000 for 1 BCE.

### 7.5 Accuracy

- A converter SHOULD include step 3, the TDB term. It is under 2 ms, so a converter that leaves it out gives a different vipala only within 2 ms of a vipala edge. Every UTC reading in the test vectors that is paired with a Spacer value sits at least 0.1 s inside its vipala, so those vectors hold either way.
- With step 3, these formulas agree with the full IAU series for TDB to within 40 microseconds between 1972 and 2100. In 12,000 instants compared with the ERFA library, the largest difference was 37 microseconds and no vipala differed.
- Spacer Time read about 93.6 s ahead of UTC in December 2026, and the gap grows by 0.489 s a year, about 1.2 vipala.
- A clock that reads a device's UTC clock and converts it is as accurate as that device clock, and no better.

## 8. Civil conventions

### 8.1 Counting

Everything counts from zero: days 0 to 59, weeks 0 to 9, days of the week 0 to 5, gesh of the year 0 to 5, watches 0 to 5.

### 8.2 The week

The week is 6 days: four working days and two weekend days.

| Day | Name | Planet | Kind |
|---|---|---|---|
| 0 | Nabu | Mercury | work |
| 1 | Ishtar | Venus | work |
| 2 | Ki | Earth | work |
| 3 | Erra | Mars | work |
| 4 | Marduk | Jupiter | weekend |
| 5 | Kayyamanu | Saturn | weekend |

- The weekday is the day number divided by 6, remainder kept. Because 60 is ten sixes, it is also the day place divided by 6, remainder kept.
- Every gesh starts on Nabu. Days 00, 06, 12, 18, 24, 30, 36, 42, 48 and 54 are always Nabu.
- The week of the gesh is the day place divided by 6, whole part kept: 0 to 9.
- Numbers are the written form and names are for speech. A date never needs a weekday stated beside it.

### 8.3 The spacer year

- A spacer year is 6 gesh: 60 weeks, 360 days. A shar is 10 spacer years.
- The spacer year of the shar is the gesh place divided by 6, whole part kept: 0 to 9. The gesh of the year is the remainder: 0 to 5.
- The six gesh of a year are numbered and have no season names.

### 8.4 The watches

A day is six watches of 10 ghati each, starting at 00 and the same everywhere.

| Watch | Ghati | Nickname |
|---|---|---|
| 0 | 00 to 10 | Afternoon |
| 1 | 10 to 20 | Evening |
| 2 | 20 to 30 | First |
| 3 | 30 to 40 | Middle |
| 4 | 40 to 50 | Morning |
| 5 | 50 to 60 | Forenoon |

- The watch number is the first digit of the ghati place: `G44:35:00` is in watch 4.
- Watches are fixed, so crews do not rotate through them.
- The names are nicknames. On a habitat that sets its lights by Spacer Time, 00 is local midday and the names are true. On such a habitat the date changes at midday.

### 8.5 The calendar page

- The calendar is perpetual: every gesh, spacer year and shar has the same layout.
- One page serves forever: a grid of 10 weeks by 6 days is every gesh.

### 8.6 Messages

A message is stamped with the time it was sent. Light delay is the reader's to add.

## 9. Notes

This section is informative.

### 9.1 Why TCB

- TCB is the IAU's coordinate time for the whole solar system. It favours no world.
- Beyond about 1.9 AU, a habitat in a near-circular orbit around the Sun keeps time closer to TCB than to Earth.
- The cost, which is intended, is that Earth clocks drift against Spacer Time. In 2026, 00 falls about 94 s before 12:00 UTC, and it keeps drifting because TCB gains 0.489 s a year on Earth clocks and because Earth's rotation is slowing.

### 9.2 Why the G

- Bare Spacer values look like other things. `11.23.42.36` is a valid IPv4 address, `23.42.36` a version number, `42.36` a decimal and `10:30:00` a clock time. A prefix makes existing parsers fail on the first character instead of misreading.
- G stands for gesh (sixty, the base), and both short forms start with a G unit: gesh.day and ghati:pala.
- S was rejected because `S42.36` reads as a south latitude.

### 9.3 Clocks against TCB

How slow clocks run against TCB, in microseconds a day:

| Clock | µs a day |
|---|---|
| Earth, sea level | 1,340 (one vipala every 299 days) |
| Moon | about 1,284 |
| Mars surface | about 852 on average, from about 756 to 967 over a Mars year |
| Habitat orbiting the Sun at 2 AU | about 640 |
| at 5.2 AU | about 246 |
| at 30 AU | about 43 |

- Earth's figure is L_B × 86,400 s. The Moon's is Earth's less the 56 that NIST finds between Moon and Earth clocks. The Mars figures follow from its orbit and surface gravity. The habitat figures ignore any local gravity well.
- Against Earth clocks, Mars is about 488 fast on average. Ashby and Patla give 488.08 from orbital constants and 477.60 from their fuller numerical comparison.

### 9.4 Time scales

Each scale hangs from the one it is defined from.

- **TCB**: Barycentric Coordinate Time, for the whole solar system. Spacer Time is TCB written in base 60.
  - **TCG**: Earth's coordinate time. Slower than TCB by 1,279 µs a day, with a yearly wobble under 2 ms.
    - **TT**: Terrestrial Time, for clocks at sea level. Slower than TCG by 60 µs a day.
      - **TAI**: atomic time. TT − 32.184 s.
        - **UTC**: civil time. TAI − 37 s.
  - **TCL**: the Moon's coordinate time, defined by the IAU in 2024.
  - **Mars**: no standard time scale yet.

Section 7 takes a shortcut from TT through TDB, which folds the two rate steps into one.

### 9.5 Earth conversions

- The 2.5 rule: one hour is 2.5 ghati, one minute is 2.5 pala and one second is 2.5 vipala.
- 10 ghati = 4 hours = one watch. 20 ghati = 8 hours, so a day splits evenly into work, leisure and sleep.
- 1 shar ≈ 9.86 Earth years. 1 shar-gal ≈ 591.4 Earth years. 1 shunutag ≈ 35,500 Earth years.
- These are exact for TCB seconds only. An hour on an Earth clock is longer by 1.55 parts in 100 million.
- The 360-day spacer year slips about 5.24 days a year against Earth's seasons.

### 9.6 Where Spacer Time works alone

- Alone: stations, ships and sealed habitats, and worlds whose days are too long or too short to live by (the Moon, Mercury, Titan, Callisto, Ceres, Vesta).
- Alongside local time: Earth, which keeps the Gregorian calendar for its seasons, and the surface of Mars, where crews also track sunlight. A Mars sol is 61.65 ghati.

### 9.7 The local midday marker

A clock face can carry a marker for local midday. On Earth it sits at

```
(west longitude / 6) ghati + (TCB − UT1) / 1440 ghati, taken mod 60
```

with east longitudes negative. The second term is 0.065 ghati in 2026. UT1 is time by Earth's rotation, and UTC can stand in for it: the two agree within a second today, and continuous UTC may drift up to an hour from UT1.

### 9.8 Light delay as a duration

From Earth the Sun is about `G+00:20:47` away and the Moon about `G+00:00:03`. Mars is always under one ghati.

### 9.9 Names

- Below the day: Indian astronomy (ghati, pala, vipala, prativipala, para, tatpara).
- Above the day: Sumerian number words (gesh, shar, shar-gal, shunutag). Shunutag is a modern shortening.
- Weekdays: Babylonian names for the planets, with the Sumerian word Ki for Earth. The planets' everyday names are avoided so that "arrives on Mars" can only mean the planet.
- The live page gives the sources.

## 10. Test vectors

[`test-vectors.json`](test-vectors.json) holds the expected results. They were computed with exact rational arithmetic that shares no code with the reference library.

| Section | Checks |
|---|---|
| `counts` | A written value against its count |
| `forms` | The full form and the five shorter ones |
| `short_forms` | The rule in 5.5, with a tie and the start of the range |
| `durations`, `durations_read_but_not_canonical`, `arithmetic` | Section 6 |
| `refused`, `durations_refused` | Text no reader accepts |
| `forgiven_by_a_lenient_reader`, `durations_forgiven_by_a_lenient_reader` | Section 5.6 |
| `beyond_the_core` | Finer places and a fifth date place, which a reader may refuse |
| `leap_second_table`, `utc_to_spacer`, `leap_seconds` | Section 7: nine readings across the table and beyond it, then the second before, during and after each of the 27 leap seconds |
| `vipala_start` | The UTC instant at which a vipala begins, to the microsecond, around the year and inside a leap second |
| `before_1972` | The convention in 7.4 |
| `calendar` | Section 8: every weekday and every watch |

The handful to know by heart:

| Given | Result |
|---|---|
| `G11.23.42.36/00:00:00` | vipala 531,652,896,000 exactly |
| That vipala begins at | 2026-11-11 11:58:26.4202 UTC, or 26.4189 without the TDB term |
| 2026-11-11 11:58:26.60 UTC | `G11.23.42.36/00:00:00` (TCB − UTC = 93.58 s) |
| 2000-01-01 12:00:00 UTC | `G11.20.59.05/00:03:08` (75.44 s; checks the leap table) |
| 2030-06-15 18:30:00 UTC | `G11.24.04.28/16:18:58` (95.34 s) |
| 2100-01-01 00:00:00 UTC | `G11.31.07.49/30:05:23` (129.37 s; checks the rate term) |

Each converted reading also carries its TCB − UTC in seconds, to six decimals. Compared to 0.00001 s, the vectors pin L_B to about eight significant digits and catch a missing or mistyped TDB term. They cannot catch a wrong last digit in a constant, so copy the constants exactly.

## 11. Open decisions in this draft

The live page does not settle these. This draft picks an answer for each so that the test vectors can be exact. Each needs a yes or a change before version 1.0.

1. **Day counts in durations.** A day count above 59 takes more places with dots: 60 days is `G+01.00/00:00:00`. The other choice is plain decimal days.
2. **Canonical durations.** Always a sign, always three time places, days only when there are any, zero as `G+00:00:00`.
3. **Ties in short forms.** When two dates are equally near, the later one is meant. Nearness is counted in whole days.
4. **The reference instant.** Short forms are read from the moment of reading, or from the document's own date when it has one.
5. **No dates before `G00.00.00.00`.** This version has no negative dates.
6. **A four-place date is always complete.** After the year 30,771 a full date has five places, and a four-place date still means the first 12,960,000 days.
7. **The forgiving reader.** Exactly three things are forgiven (5.6), and a duration always needs its G and sign.
8. **Places a reader does not keep.** It may refuse them, or cut them off. It never rounds.
9. **Before 1972.** TAI − UTC is held at 10 s as a rule, not just as the page's behaviour.
10. **The TDB term.** Converters should include it and may leave it out.
11. **Licences.** See `LICENSE.md`.

## 12. References

- IAU 1991 Resolution A4 and IAU 2000 Resolutions B1.3, B1.5 and B1.9: the definitions of TCB, TCG and TT.
- IAU 2006 Resolution B3: the definition of TDB, with L_B, T0 and TDB0.
- IAU General Assembly 2024: the resolution establishing Lunar Coordinate Time (TCL).
- IERS Conventions (2010), IERS Technical Note 36, chapter 10.
- *The Astronomical Almanac*: the short expression for TDB − TT used in step 3.
- IERS Bulletin C, for leap seconds. Bulletin C 72, 6 July 2026.
- CGPM Resolution 5 (2026), on continuous UTC: <https://www.bipm.org/en/cgpm-2026/resolution-5>
- N. Ashby and B. Patla (2025), on clock rates on Mars: <https://arxiv.org/abs/2507.21388>. NIST summary: <https://www.nist.gov/news-events/news/2025/12/what-time-it-mars-nist-physicists-have-answer>
- BCP 14 (RFC 2119, RFC 8174) for the requirement words, and RFC 5234 for ABNF.

## 13. Change log

**0.9, draft** (G11.23.43.12, 17 December 2026). The first written specification, drawn from Revision 4 of the live page. Added to what the page says:

- roles and a conformance rule;
- a grammar;
- the exact rule for reading short forms, with ties and the start of the range;
- a canonical form for durations, and dotted day counts;
- the forgiving reader;
- the rule for places a reader does not keep;
- the 10 s convention before 1972 as a rule;
- `test-vectors.json`.
