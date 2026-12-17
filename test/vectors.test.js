// Runs the reference library against test-vectors.json. The expected values in that file were
// computed with exact rational arithmetic that shares no code with the library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as spacer from '../src/spacer-time.js';

const vectors = JSON.parse(readFileSync(new URL('../test-vectors.json', import.meta.url), 'utf8'));

// A value that stands on its own, read the canonical way: uppercase G, no spaces, every date place given.
const full = (text) => spacer.parse(text, { fullDate: true });

const utc = (text) => {
  const reading = spacer.parseUtc(text);
  assert.equal(reading.why, undefined, text + ': ' + reading.why);
  return reading;
};

// One UTC reading paired with a Spacer value: forward exactly, and back within float rounding.
const converts = (row) => {
  const reading = utc(row.utc);
  const instant = spacer.utcToTcb(reading.ms, reading.leap);
  assert.equal(spacer.format(instant), row.spacer, row.utc);
  assert.equal(spacer.read(instant).count, row.count, row.utc);
  assert.ok(Math.abs(spacer.tcbMinusUtc(instant) - row.tcb_minus_utc_s) <= 0.00001, row.utc + ': TCB - UTC is ' + spacer.tcbMinusUtc(instant));
  assert.ok(Math.abs(spacer.read(instant).ms % spacer.VIPALA_MS - row.ms_into_vipala) <= 0.06, row.utc + ': place in the vipala');
  const back = spacer.tcbToUtc(instant);
  assert.equal(back.leap, reading.leap, row.utc);
  assert.ok(Math.abs(back.ms - reading.ms) < 0.005, row.utc + ': round trip');
};

test('the vectors belong to this version of the specification', () => {
  assert.equal(vectors.spec_version, spacer.SPEC_VERSION);
});

test('leap_second_table: the table in the library is the table in the vectors', () => {
  const table = spacer.LEAP_SECONDS.map((row) => ({ from: row[0] + '-' + String(row[1]).padStart(2, '0') + '-01', tai_minus_utc_s: row[2] }));
  assert.deepEqual(table, vectors.leap_second_table);
});

test('counts: a written value is its vipala count in base 60', () => {
  for (const row of vectors.counts) {
    assert.equal(spacer.format(spacer.fromCount(row.count)), row.spacer);
    assert.equal(spacer.read(full(row.spacer)).count, row.count, row.spacer);
  }
});

test('utc_to_spacer: UTC converts to the expected value, and back', () => {
  assert.equal(vectors.utc_to_spacer.length, 9);
  vectors.utc_to_spacer.forEach(converts);
});

test('leap_seconds: the second before, the leap second and the second after, for all 27', () => {
  assert.equal(vectors.leap_seconds.length, 27);
  for (const row of vectors.leap_seconds) {
    assert.match(row.during.utc, /T23:59:60(\.\d\d)?Z$/);
    assert.equal(utc(row.during.utc).leap, true, row.leap_second);
    [row.before, row.during, row.after].forEach(converts);
    assert.equal(spacer.taiMinusUtc(utc(row.before.utc).ms), row.tai_minus_utc_s.before * 1000, row.leap_second);
    assert.equal(spacer.taiMinusUtc(utc(row.after.utc).ms), row.tai_minus_utc_s.after * 1000, row.leap_second);
  }
});

test('before_1972: TAI - UTC is held at 10 s, and the Gregorian calendar runs backward', () => {
  assert.equal(vectors.before_1972.length, 3);
  for (const row of vectors.before_1972) {
    const reading = utc(row.utc);
    assert.equal(spacer.taiMinusUtc(reading.ms), 10000, row.utc);
    const instant = spacer.utcToTcb(reading.ms, reading.leap);
    assert.equal(spacer.format(instant), row.spacer, row.utc);
    assert.equal(spacer.read(instant).count, row.count, row.utc);
    // A double holds dates this far back to a few hundredths of a millisecond, so the measurements are looser here.
    assert.ok(Math.abs(spacer.tcbMinusUtc(instant) - row.tcb_minus_utc_s) <= 0.001, row.utc + ': TCB - UTC is ' + spacer.tcbMinusUtc(instant));
    assert.ok(Math.abs(spacer.tcbToUtc(instant).ms - reading.ms) < 0.5, row.utc + ': round trip');
  }
});

test('vipala_start: the UTC instant at which a vipala begins, within 0.05 ms', () => {
  assert.equal(vectors.vipala_start.length, 7);
  for (const row of vectors.vipala_start) {
    assert.equal(spacer.read(full(row.spacer)).count, row.count);
    const got = spacer.tcbToUtc(spacer.fromCount(row.count));
    const want = utc(row.utc_start);
    assert.equal(got.leap, want.leap, row.spacer);
    assert.ok(Math.abs(got.ms - want.ms) < 0.05, row.spacer + ': off by ' + (got.ms - want.ms) + ' ms');
    assert.ok(Math.abs(got.ms - utc(row.utc_start_without_tdb_term).ms) < 2, row.spacer);
  }
});

test('short_forms: leading places are read from "now"', () => {
  for (const row of vectors.short_forms) {
    assert.equal(spacer.format(spacer.parse(row.text, { now: full(row.now) })), row.reads_as, row.text + ' at ' + row.now);
    assert.throws(() => spacer.parse(row.text, { now: full(row.now), fullDate: true }), spacer.SpacerTimeError, row.text);
  }
});

test('durations: read and written', () => {
  for (const row of vectors.durations) {
    assert.equal(spacer.parseDuration(row.text), row.vipala, row.text);
    assert.equal(spacer.formatDuration(row.vipala), row.text);
  }
  for (const row of vectors.durations_read_but_not_canonical) {
    assert.ok(Object.is(spacer.parseDuration(row.text), row.vipala), row.text);
    assert.equal(spacer.formatDuration(row.vipala), row.canonical);
  }
});

test('arithmetic: an instant plus a duration, and the duration between two instants', () => {
  for (const row of vectors.arithmetic) {
    if (row.plus !== undefined) {
      assert.equal(spacer.format(spacer.add(full(row.from), spacer.parseDuration(row.plus))), row.gives, row.from + ' ' + row.plus);
    } else {
      assert.equal(spacer.formatDuration(spacer.between(full(row.from), full(row.to))), row.between, row.from + ' to ' + row.to);
    }
  }
});

test('calendar: weekday, week, spacer year and watch follow from the places', () => {
  const weekdays = new Set();
  const watches = new Set();
  for (const row of vectors.calendar) {
    const r = spacer.read(full(row.spacer));
    assert.equal(r.days, row.julian_day_number, row.spacer);
    assert.equal(r.weekday, row.weekday, row.spacer);
    assert.equal(spacer.WEEKDAYS[r.weekday], row.weekday_name, row.spacer);
    assert.equal(r.weekday >= 4, row.weekend, row.spacer);
    assert.equal(r.week, row.week_of_gesh, row.spacer);
    assert.equal(r.year, row.spacer_year_of_shar, row.spacer);
    assert.equal(r.geshOfYear, row.gesh_of_year, row.spacer);
    assert.equal(r.watch, row.watch, row.spacer);
    assert.equal(spacer.WATCHES[r.watch], row.watch_name, row.spacer);
    weekdays.add(row.weekday_name);
    watches.add(row.watch_name);
  }
  assert.equal(weekdays.size, 6);
  assert.equal(watches.size, 6);
});

test('forms: the full form and the five shorter ones', () => {
  const names = { full: 'full', date: 'date', medium_date: 'medium-date', short_date: 'short-date', time: 'time', short_time: 'short-time' };
  for (const row of vectors.forms) {
    const instant = full(row.full);
    for (const key of Object.keys(names)) {
      assert.equal(spacer.format(instant, names[key]), row[key], row.full + ' as ' + key);
    }
  }
});

test('refused: text that is not a Spacer instant, however forgiving the reader', () => {
  const now = full('G11.23.43.11/47:19:24');
  assert.equal(vectors.refused.length, 21);
  for (const row of vectors.refused) {
    assert.throws(() => spacer.parse(row.text, { now: now }), spacer.SpacerTimeError, JSON.stringify(row.text) + ' (' + row.because + ')');
    assert.throws(() => spacer.parse(row.text, { now: now, lenient: true }), spacer.SpacerTimeError, JSON.stringify(row.text) + ' (' + row.because + ')');
  }
});

test('durations_refused: text that is not a duration, however forgiving the reader', () => {
  assert.equal(vectors.durations_refused.length, 10);
  for (const row of vectors.durations_refused) {
    assert.throws(() => spacer.parseDuration(row.text), spacer.SpacerTimeError, JSON.stringify(row.text) + ' (' + row.because + ')');
    assert.throws(() => spacer.parseDuration(row.text, { lenient: true }), spacer.SpacerTimeError, JSON.stringify(row.text) + ' (' + row.because + ')');
  }
});

test('beyond_the_core: finer places and a fifth date place are refused by this library, with a reason', () => {
  assert.equal(vectors.beyond_the_core.length, 4);
  for (const row of vectors.beyond_the_core) {
    const read = () => (row.text[1] === '+' ? spacer.parseDuration(row.text) : spacer.parse(row.text));
    assert.throws(read, spacer.SpacerTimeError, row.text);
  }
  assert.throws(() => spacer.parse('G11.23.42.36/44:35:00:12'), /Time is read to the vipala here/);
  assert.throws(() => spacer.parse('G01.00.00.00.00/00:00:00'), /Only four date places are read here/);
});

test('forgiven_by_a_lenient_reader: refused by default, read when lenient', () => {
  for (const row of vectors.forgiven_by_a_lenient_reader) {
    assert.throws(() => spacer.parse(row.text), spacer.SpacerTimeError, JSON.stringify(row.text));
    assert.equal(spacer.format(spacer.parse(row.text, { lenient: true })), row.canonical, JSON.stringify(row.text));
  }
  for (const row of vectors.durations_forgiven_by_a_lenient_reader) {
    assert.throws(() => spacer.parseDuration(row.text), spacer.SpacerTimeError, JSON.stringify(row.text));
    assert.equal(spacer.formatDuration(spacer.parseDuration(row.text, { lenient: true })), row.canonical, JSON.stringify(row.text));
  }
});
