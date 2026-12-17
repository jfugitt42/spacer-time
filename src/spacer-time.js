/**
 * Spacer Time: a base-60 clock and calendar for the whole solar system.
 * Reference library for the Spacer Time Specification, version 0.9. No dependencies.
 *
 * Spacer Time is the Julian Date in Barycentric Coordinate Time (TCB), written in base 60:
 *   G shar-gal . shar . gesh . day / ghati : pala : vipala
 * One Spacer day is exactly 86,400 seconds of TCB, the day turns over when the Julian Date
 * reaches a whole number, and each unit is 60 of the one below it.
 *
 * In this module:
 *   - An instant is a number: milliseconds since 1970-01-01 00:00 on the TCB scale, the way a
 *     JavaScript Date counts UTC. On any scale, Julian Date = 2440587.5 + ms / 86,400,000.
 *   - A duration is a whole number of vipala (0.4 s each), negative for "back".
 *   - A UTC reading is { ms, leap }. A UTC count cannot hold a leap second (23:59:60), so a
 *     reading inside one is given as the 23:59:59 before it, with leap set.
 *
 * No clock ticks TCB, so instants are converted from UTC:
 *   TT  = UTC + 32.184 s + (TAI - UTC)
 *   TDB = TT + 0.001657 sin(g) + 0.000014 sin(2g) s, where g = 357.53 deg + 0.98560028 deg x (JD_TT - 2451545.0)
 *   TCB = TDB + L_B x (JD_TCB - T0) x 86400 s + 0.0000655 s
 */

export const SPEC_VERSION = '0.9';

export const DAY_MS = 86400000;
export const VIPALA_MS = 400;                          // 0.4 seconds
export const VIPALA_PER_DAY = 216000;

/** Weekday names by number: the day number divided by 6, remainder kept. Days 4 and 5 are the weekend. */
export const WEEKDAYS = Object.freeze(['Nabu', 'Ishtar', 'Ki', 'Erra', 'Marduk', 'Kayyamanu']);
/** Nicknames of the six watches. The watch number is the first ghati digit. */
export const WATCHES = Object.freeze(['Afternoon', 'Evening', 'First', 'Middle', 'Morning', 'Forenoon']);
/** The seven places of a full value, in written order. */
export const PLACES = Object.freeze(['shar-gal', 'shar', 'gesh', 'day', 'ghati', 'pala', 'vipala']);

/**
 * TAI - UTC in seconds, from 00:00 UTC on the first of the month shown. The last value is kept for
 * every later date: UTC is continuous from 20 May 2027 (CGPM Resolution 5 of 2026). Before 1972
 * this module holds 10 s, and results there are approximate.
 */
export const LEAP_SECONDS = Object.freeze([
  [1972, 1, 10], [1972, 7, 11], [1973, 1, 12], [1974, 1, 13], [1975, 1, 14], [1976, 1, 15], [1977, 1, 16],
  [1978, 1, 17], [1979, 1, 18], [1980, 1, 19], [1981, 7, 20], [1982, 7, 21], [1983, 7, 22], [1985, 7, 23],
  [1988, 1, 24], [1990, 1, 25], [1991, 1, 26], [1992, 7, 27], [1993, 7, 28], [1994, 7, 29], [1996, 1, 30],
  [1997, 7, 31], [1999, 1, 32], [2006, 1, 33], [2009, 1, 34], [2012, 7, 35], [2015, 7, 36], [2017, 1, 37]
].map((row) => Object.freeze(row)));

const NOON_MS = DAY_MS / 2;
const JD_AT_UNIX_NOON = 2440588;                       // the Julian day number that began at 12:00 on 1 January 1970
const JD0_MS = NOON_MS - JD_AT_UNIX_NOON * DAY_MS;     // JD 0, the nominal origin of the numbering
const LIMIT_MS = JD0_MS + 12960000 * DAY_MS;           // 60^4 days: the four date places run out, around the year 30,800

const L_B = 1.550519768e-8;
const T0_MS = Date.UTC(1977, 0, 1) + 32184;            // T0 = JD 2443144.5003725
const TDB0_MS = 0.0655;
const TT_MINUS_TAI_MS = 32184;
const J2000_MS = Date.UTC(2000, 0, 1, 12);             // JD 2451545.0

const LEAPS = LEAP_SECONDS.map((row) => [Date.UTC(row[0], row[1] - 1, 1), row[2] * 1000]);
const BEFORE_TABLE_MS = 10000;

/** The first instant this module can write, G00.00.00.00/00:00:00, and the first it cannot. */
export const RANGE = Object.freeze({ start: JD0_MS, end: LIMIT_MS, tableStart: LEAPS[0][0] });

/** Thrown when a value cannot be read. `sure` is true when the text is complete and wrong, not half typed. */
export class SpacerTimeError extends Error {
  constructor(why, sure = true) {
    super(why);
    this.name = 'SpacerTimeError';
    this.sure = sure;
  }
}

const pad = (n) => (n < 10 ? '0' : '') + n;
const wrong = (why) => ({ why: why, sure: true });

// ---- Time scales. ----

/** TAI - UTC in milliseconds for a UTC count. */
export function taiMinusUtc(utcMs) {
  for (let i = LEAPS.length - 1; i >= 0; i--) {
    if (utcMs >= LEAPS[i][0]) { return LEAPS[i][1]; }
  }
  return BEFORE_TABLE_MS;
}

const utcToTai = (utcMs, leap) => utcMs + taiMinusUtc(utcMs) + (leap ? 1000 : 0);

function taiToUtc(taiMs) {
  for (let i = LEAPS.length - 1; i >= 0; i--) {
    if (taiMs - LEAPS[i][1] >= LEAPS[i][0]) { return { ms: taiMs - LEAPS[i][1], leap: false }; }
    // The second before a table entry takes effect is a leap second.
    if (i > 0 && taiMs - LEAPS[i - 1][1] >= LEAPS[i][0]) { return { ms: taiMs - LEAPS[i - 1][1] - 1000, leap: true }; }
  }
  return { ms: taiMs - BEFORE_TABLE_MS, leap: false };
}

// TDB - TT in milliseconds: a yearly wobble from Earth's eccentric orbit, under 2 ms.
function tdbMinusTt(ms) {
  const g = (357.53 + 0.98560028 * (ms - J2000_MS) / DAY_MS) * Math.PI / 180;
  return 1.657 * Math.sin(g) + 0.014 * Math.sin(2 * g);
}

function taiToTcb(taiMs) {
  const ttMs = taiMs + TT_MINUS_TAI_MS;
  const tdbMs = ttMs + tdbMinusTt(ttMs);
  // JD_TCB sits on both sides of the definition, so solve it for TCB - TDB.
  return tdbMs + (L_B * (tdbMs - T0_MS) + TDB0_MS) / (1 - L_B);
}

function tcbToTai(tcbMs) {
  const tdbMs = tcbMs - (L_B * (tcbMs - T0_MS) + TDB0_MS);
  // Reading the wobble at TDB instead of TT changes it by under a picosecond.
  return tdbMs - tdbMinusTt(tdbMs) - TT_MINUS_TAI_MS;
}

/** A UTC count of milliseconds to an instant. Set `leap` for a reading inside a leap second. */
export function utcToTcb(utcMs, leap = false) {
  return taiToTcb(utcToTai(utcMs, leap));
}

/** An instant to a UTC reading, { ms, leap }. */
export function tcbToUtc(tcbMs) {
  return taiToUtc(tcbToTai(tcbMs));
}

/** TCB - UTC at an instant, in seconds. About 93.6 in December 2026, growing by 0.489 a year. */
export function tcbMinusUtc(tcbMs) {
  const utc = tcbToUtc(tcbMs);
  return (tcbMs - utc.ms - (utc.leap ? 1000 : 0)) / 1000;
}

// ---- Instants. ----

/** The current instant, from the device clock. Its accuracy is the device clock's. */
export function now() {
  return utcToTcb(Date.now(), false);
}

/** A JavaScript Date, or a UTC count of milliseconds, to an instant. */
export function fromDate(date) {
  return utcToTcb(date instanceof Date ? date.getTime() : Number(date), false);
}

/**
 * An instant to a JavaScript Date, to the nearest millisecond. A Date cannot hold a leap second:
 * inside one, this returns the 23:59:59 before it. Use tcbToUtc() when that matters.
 */
export function toDate(tcbMs) {
  return new Date(Math.round(tcbToUtc(tcbMs).ms));
}

/** The instant at which a vipala count begins. The count is the machine number: vipala since JD 0 (TCB). */
export function fromCount(count) {
  return JD0_MS + count * VIPALA_MS;
}

/** True when an instant can be written with four date places: G00.00.00.00 to G59.59.59.59. */
export function inRange(tcbMs) {
  return tcbMs >= JD0_MS && tcbMs < LIMIT_MS;
}

/**
 * Break an instant into its places. Truncate, never round: each place shows the unit in progress.
 * Returns the Julian day number, the vipala count, the date and time places, and the calendar
 * fields that follow from them.
 */
export function read(tcbMs) {
  const sinceNoon = tcbMs - NOON_MS;               // the Julian Date reaches a whole number at 12:00
  const whole = Math.floor(sinceNoon / DAY_MS);
  const ms = sinceNoon - whole * DAY_MS;           // milliseconds into the Spacer day
  const days = whole + JD_AT_UNIX_NOON;            // the Julian day number
  const v = Math.floor(ms / VIPALA_MS);            // whole vipala into the day
  const date = [Math.floor(days / 216000), Math.floor(days / 3600) % 60, Math.floor(days / 60) % 60, days % 60];
  const time = [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60];
  return {
    days: days,
    ms: ms,
    count: days * VIPALA_PER_DAY + v,              // vipala since JD 0 (TCB)
    date: date,                                    // shar-gal, shar, gesh, day
    time: time,                                    // ghati, pala, vipala
    weekday: date[3] % 6,                          // 0 to 5; 4 and 5 are the weekend
    week: Math.floor(date[3] / 6),                 // week of the gesh, 0 to 9
    year: Math.floor(date[2] / 6),                 // spacer year of the shar, 0 to 9
    geshOfYear: date[2] % 6,                       // 0 to 5
    watch: Math.floor(time[0] / 10)                // 0 to 5
  };
}

const FORMS = {
  'full': (r) => r.date.map(pad).join('.') + '/' + r.time.map(pad).join(':'),
  'date': (r) => r.date.map(pad).join('.'),
  'medium-date': (r) => r.date.slice(1).map(pad).join('.'),
  'short-date': (r) => r.date.slice(2).map(pad).join('.'),
  'time': (r) => r.time.map(pad).join(':'),
  'short-time': (r) => r.time.slice(0, 2).map(pad).join(':')
};

/**
 * Write an instant. The default is the canonical full form, G11.23.42.36/44:35:00.
 * Other forms: 'date' (G11.23.42.36), 'medium-date' (G23.42.36), 'short-date' (G42.36),
 * 'time' (G44:35:00) and 'short-time' (G44:35). Only the full form and 'date' stand on their own;
 * the short forms need a reader who knows roughly when they were written.
 */
export function format(tcbMs, form = 'full') {
  if (!Object.prototype.hasOwnProperty.call(FORMS, form)) { throw new SpacerTimeError('Unknown form: ' + form + '.'); }
  if (!inRange(tcbMs)) { throw new SpacerTimeError(OUT_OF_RANGE); }
  return 'G' + FORMS[form](read(tcbMs));
}

const PLACE_NAMES = ['Shar-gal', 'Shar', 'Gesh', 'Day', 'Ghati', 'Pala', 'Vipala'];
const SPACER_SHAPE = 'A Spacer value looks like G11.23.42.36/44:35:00.';
const CANONICAL_START = 'A Spacer value starts with an uppercase G and has no spaces, as in G11.23.42.36/44:35:00.';
const OUT_OF_RANGE = 'That date is outside G00.00.00.00 to G59.59.59.59, which run from -4713-11-24 to 30771-03-05.';

/**
 * Read what a person typed as a Spacer value: the full form, a date alone, or a short form.
 * A date is shortened from the left and ends at the day (G42.36). A time is shortened from the
 * right and starts at ghati (G44:35). This is the forgiving reader, made for input boxes: a missing
 * or lowercase g, and spaces at the ends, after the G and around the slash, are let through.
 * Returns { date, time } holding the places given, or { why, sure } saying what is wrong. This does
 * not throw: `sure` is absent for text that may still be half typed.
 */
export function parseParts(text) {
  const body = String(text).trim().replace(/^[Gg]\s*/, '').replace(/\s*\/\s*/, '/');
  if (/^[+\-\u2212]/.test(body)) { return wrong('That is a duration. A date, a time or both is needed here.'); }
  const halves = body.split('/');
  const lone = halves.length === 1;
  const dateText = lone && body.indexOf(':') >= 0 ? '' : halves[0];
  const timeText = lone ? (dateText ? '' : body) : halves[1];
  if (halves.length > 2 || !/^(\d+(\.\d+)*)?$/.test(dateText) || !/^(\d+(:\d+)*)?$/.test(timeText) ||
      (lone ? !body : !dateText || !timeText)) {
    return { why: SPACER_SHAPE };
  }
  const date = dateText ? dateText.split('.') : [];
  const time = timeText ? timeText.split(':') : [];
  if (date.concat(time).some((place) => place.length !== 2)) { return { why: 'Write every place with two digits, 00 to 59.' }; }
  if (date.length === 1) { return { why: 'A date needs at least gesh and day, as in G42.36.' }; }
  if (time.length === 1) { return { why: 'A time needs at least ghati and pala, as in G44:35.' }; }
  if (date.length > 4) { return wrong('Only four date places are read here. The notation allows more.'); }
  if (time.length > 3) { return wrong('Time is read to the vipala here. Leave off the finer places.'); }
  const names = PLACE_NAMES.slice(4 - date.length, 4 + time.length);
  const values = date.concat(time).map(Number);
  const bad = values.findIndex((value) => value > 59);
  if (bad >= 0) { return wrong(names[bad] + ' must be between 00 and 59.'); }
  return { date: dateText ? values.slice(0, date.length) : null, time: timeText ? values.slice(date.length) : null };
}

/** True when the parts name a fixed instant on their own: all four date places are given. */
export function hasFullDate(parts) {
  return parts.date !== null && parts.date.length === 4;
}

/**
 * The instant that parts from parseParts() name. A short form leaves out its leading places, and
 * they are read from `nowTcbMs`: the nearest date that ends in the places given (the later one on
 * a tie), or that instant's own date for a time alone. A date with no time is its first vipala.
 */
export function resolve(parts, nowTcbMs) {
  let days = 0;
  if (parts.date && hasFullDate(parts)) {
    days = parts.date.reduce((sum, place) => sum * 60 + place, 0);
  } else {
    const today = read(nowTcbMs).days;
    days = today;
    if (parts.date) {
      const tail = parts.date.reduce((sum, place) => sum * 60 + place, 0);
      const cycle = Math.pow(60, parts.date.length);   // G42.36 comes round every 3,600 days
      days = tail + Math.round((today - tail) / cycle) * cycle;
      if (days < 0) { days += cycle; }                 // there are no dates before G00.00.00.00
    }
  }
  const t = parts.time || [];
  return fromCount(days * VIPALA_PER_DAY + ((t[0] || 0) * 60 + (t[1] || 0)) * 60 + (t[2] || 0));
}

/**
 * Read a written Spacer value and return its instant. Throws SpacerTimeError when it cannot be read.
 * Options:
 *   now       the instant that short forms are read from (default: the current instant)
 *   fullDate  true refuses short dates and bare times, for links and records, which must mean the
 *             same thing whenever they are read
 *   lenient   true forgives what people type: a missing or lowercase g, and spaces at the ends,
 *             after the G and around the slash. Without it the value must be written the canonical way
 */
export function parse(text, options = {}) {
  const parts = parseParts(text);
  if (parts.why !== undefined) { throw new SpacerTimeError(parts.why, Boolean(parts.sure)); }
  if (!options.lenient && !/^G[\d.:/]+$/.test(String(text))) { throw new SpacerTimeError(CANONICAL_START); }
  if (options.fullDate && !hasFullDate(parts)) { throw new SpacerTimeError('A full date is needed here, as in G11.23.42.36/44:35:00.'); }
  const instant = resolve(parts, options.now === undefined ? now() : options.now);
  if (!inRange(instant)) { throw new SpacerTimeError(OUT_OF_RANGE); }
  return instant;
}

// ---- UTC as text. ----

const UTC_FORM = /^\s*([+-]?\d{1,6})-(\d{1,2})-(\d{1,2})(?:[T\s]\s*(\d{1,2}):(\d\d)(?::(\d\d)(?:[.,](\d{1,6}))?)?)?\s*(?:Z|UTC)?\s*$/i;
const UTC_SHAPE = 'A date looks like 2026-11-11 11:58:26.42, in UTC.';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * Read a Gregorian date and time in UTC, such as 2026-11-11 11:58:26.42 or 2026-11-11T11:58:26Z.
 * The time may be left off. Years before 1582 use the Gregorian calendar run backward, and year 0000
 * is 1 BCE. Returns a UTC reading { ms, leap }, or { why, sure }. Seconds may be 60 only in a leap
 * second that happened.
 */
export function parseUtc(text) {
  const m = UTC_FORM.exec(String(text));
  if (!m) { return { why: UTC_SHAPE }; }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4] || 0);
  const minute = Number(m[5] || 0);
  const second = Number(m[6] || 0);
  const leapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const length = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (month < 1 || month > 12) { return wrong('Months run from 01 to 12.'); }
  if (day < 1) { return wrong('Days start at 01.'); }
  if (day > length) { return wrong(MONTHS[month - 1] + ' ' + year + ' has ' + length + ' days.'); }
  if (hour > 23) { return wrong('Hours run from 00 to 23.'); }
  if (minute > 59) { return wrong('Minutes run from 00 to 59.'); }
  if (second > 60) { return wrong('Seconds run from 00 to 59.'); }
  const leap = second === 60;
  const date = new Date(Date.UTC(2000, 0, 1, hour, minute, leap ? 59 : second));
  date.setUTCFullYear(year, month - 1, day);
  if (leap && !LEAPS.some((row, i) => i > 0 && row[0] === date.getTime() + 1000)) { return wrong('No leap second occurred at that time.'); }
  const ms = date.getTime() + Number(((m[7] || '') + '000000').slice(0, 6)) / 1000;
  return Number.isFinite(ms) ? { ms: ms, leap: leap } : wrong(OUT_OF_RANGE);
}

/**
 * Write a UTC reading as YYYY-MM-DD HH:MM:SS.ff, with seconds 60 inside a leap second. `digits` is
 * the number of decimals, 0 to 3. The reading is cut off, not rounded, with one allowance: a double
 * keeps about 16 digits, so a reading that has been to TCB and back can return a hair under the
 * millisecond it started as. Within that rounding noise (3 microseconds this century) it is taken
 * as the whole millisecond.
 */
export function formatUtc(utc, digits = 2) {
  const nearest = Math.round(utc.ms);
  const noise = Math.max(0.001, 8 * Number.EPSILON * Math.abs(utc.ms));
  const date = new Date(Math.abs(utc.ms - nearest) < noise ? nearest : Math.floor(utc.ms));
  const year = date.getUTCFullYear();
  const decimals = Math.max(0, Math.min(3, Math.floor(digits)));
  return (year < 0 ? '-' : '') + String(Math.abs(year)).padStart(4, '0') +
    '-' + pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate()) +
    ' ' + pad(date.getUTCHours()) + ':' + pad(date.getUTCMinutes()) + ':' + pad(date.getUTCSeconds() + (utc.leap ? 1 : 0)) +
    (decimals ? '.' + String(date.getUTCMilliseconds()).padStart(3, '0').slice(0, decimals) : '');
}

/**
 * The first hundredth of a second of UTC inside the vipala that begins at tcbMs, as a UTC reading.
 * Converting that reading back returns the same Spacer value. TAI and UTC differ by whole seconds.
 */
export function utcInside(tcbMs) {
  let taiMs = Math.ceil(tcbToTai(tcbMs) / 10) * 10;
  if (taiToTcb(taiMs) < tcbMs) { taiMs += 10; }
  return taiToUtc(taiMs);
}

// ---- Durations: whole vipala, written G+02:30:00, or G+03/02:30:00 with days before the slash. ----

const DURATION_FORM = /^G([+-])(?:(\d\d(?:\.\d\d)*)\/)?(\d\d):(\d\d)(?::(\d\d))?$/;

/**
 * Read a written duration and return it in vipala. G+02:30:00 is 2 ghati 30 pala (9,000 vipala),
 * G-00:00:01 is one vipala back, and G+03/02:30:00 is 3 days, 2 ghati and 30 pala. Day counts above
 * 59 add places with dots, as dates do: G+01.00/00:00:00 is 60 days. The G and the sign are always
 * needed: without the sign the text is a time of day. With `lenient: true` a lowercase g, a typeset
 * minus sign and spaces at the ends are let through.
 */
export function parseDuration(text, options = {}) {
  let body = String(text);
  if (options.lenient) { body = body.trim().replace(/^g/, 'G').replace('\u2212', '-'); }
  const m = DURATION_FORM.exec(body);
  if (!m) { throw new SpacerTimeError('A duration looks like G+02:30:00, or G+03/02:30:00 with days before the slash.'); }
  const days = m[2] ? m[2].split('.').map(Number) : [];
  const time = [m[3], m[4], m[5] || '0'].map(Number);
  if (days.concat(time).some((place) => place > 59)) { throw new SpacerTimeError('Every place in a duration must be between 00 and 59.'); }
  const vipala = days.reduce((sum, place) => sum * 60 + place, 0) * VIPALA_PER_DAY + (time[0] * 60 + time[1]) * 60 + time[2];
  return m[1] === '-' && vipala !== 0 ? -vipala : vipala;
}

/** Write a duration given in whole vipala. Days appear before a slash only when there are any. */
export function formatDuration(vipala) {
  if (!Number.isInteger(vipala)) { throw new SpacerTimeError('A duration is a whole number of vipala.'); }
  const size = Math.abs(vipala);
  const v = size % VIPALA_PER_DAY;
  const places = [];
  for (let days = Math.floor(size / VIPALA_PER_DAY); days > 0; days = Math.floor(days / 60)) { places.unshift(pad(days % 60)); }
  return 'G' + (vipala < 0 ? '-' : '+') + (places.length ? places.join('.') + '/' : '') +
    [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60].map(pad).join(':');
}

/** An instant moved by a duration in vipala. */
export function add(tcbMs, vipala) {
  return tcbMs + vipala * VIPALA_MS;
}

/** The duration from one instant to another in whole vipala: the difference of their vipala counts. */
export function between(fromTcbMs, toTcbMs) {
  return read(toTcbMs).count - read(fromTcbMs).count;
}
