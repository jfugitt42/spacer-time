// Behaviour of the reference library beyond the published vectors.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as spacer from '../src/spacer-time.js';

const LAST_COUNT = 60 ** 7 - 1;                        // G59.59.59.59/59:59:59
const full = (text) => spacer.parse(text, { fullDate: true });

test('every vipala from G00.00.00.00 to G59.59.59.59 has one written form', () => {
  for (let count = 0; count <= LAST_COUNT; count += 1399680007) {
    const text = spacer.format(spacer.fromCount(count));
    assert.match(text, /^G\d\d\.\d\d\.\d\d\.\d\d\/\d\d:\d\d:\d\d$/);
    assert.equal(spacer.read(full(text)).count, count, text);
  }
  assert.equal(spacer.format(spacer.fromCount(0)), 'G00.00.00.00/00:00:00');
  assert.equal(spacer.format(spacer.fromCount(LAST_COUNT)), 'G59.59.59.59/59:59:59');
});

test('truncate, never round', () => {
  const start = spacer.fromCount(531652896000);
  assert.equal(spacer.format(start + 399.999), 'G11.23.42.36/00:00:00');
  assert.equal(spacer.format(start + 400), 'G11.23.42.36/00:00:01');
  assert.equal(spacer.format(start - 0.001), 'G11.23.42.35/59:59:59');
});

test('the range ends where four date places run out', () => {
  assert.equal(spacer.format(spacer.RANGE.start), 'G00.00.00.00/00:00:00');
  assert.equal(spacer.format(spacer.RANGE.end - spacer.VIPALA_MS), 'G59.59.59.59/59:59:59');
  assert.equal(spacer.inRange(spacer.RANGE.end), false);
  assert.throws(() => spacer.format(spacer.RANGE.end), spacer.SpacerTimeError);
  assert.throws(() => spacer.format(spacer.RANGE.start - 1), spacer.SpacerTimeError);
  assert.throws(() => spacer.format(spacer.RANGE.start, 'longest'), spacer.SpacerTimeError);
  assert.throws(() => spacer.format(spacer.RANGE.start, 'constructor'), spacer.SpacerTimeError);
  assert.throws(() => spacer.format(NaN), spacer.SpacerTimeError);
});

test('UTC survives the trip to TCB and back', () => {
  for (let ms = Date.UTC(1972, 0, 1); ms < Date.UTC(2200, 0, 1); ms += 86400000 * 97.123) {
    const back = spacer.tcbToUtc(spacer.utcToTcb(ms));
    assert.equal(back.leap, false);
    assert.ok(Math.abs(back.ms - ms) < 0.005, new Date(ms).toISOString());
  }
});

test('TCB - UTC: 93.58 s in late 2026, growing by 0.489 s a year', () => {
  const at = (year) => spacer.tcbMinusUtc(spacer.utcToTcb(Date.UTC(year, 10, 11, 12)));
  assert.ok(Math.abs(at(2026) - 93.58) < 0.005);
  assert.ok(Math.abs((at(2126) - at(2026)) / 100 - 0.4893) < 0.0005);
});

test('each leap second is one more second of TCB, written 23:59:60', () => {
  const rows = spacer.LEAP_SECONDS;
  for (let i = 1; i < rows.length; i++) {
    const midnight = Date.UTC(rows[i][0], rows[i][1] - 1, 1);
    const before = spacer.utcToTcb(midnight - 1000 + 500);            // 23:59:59.5
    const during = spacer.utcToTcb(midnight - 1000 + 500, true);      // 23:59:60.5
    const after = spacer.utcToTcb(midnight + 500);                    // 00:00:00.5
    assert.ok(Math.abs(during - before - 1000) < 0.005 && Math.abs(after - during - 1000) < 0.005, rows[i].join('-'));
    const reading = spacer.tcbToUtc(during);
    assert.equal(reading.leap, true);
    assert.ok(Math.abs(reading.ms - (midnight - 500)) < 0.005, rows[i].join('-'));
    assert.match(spacer.formatUtc(reading), / 23:59:60\.50$/);
    assert.equal(spacer.tcbToUtc(before).leap, false);
    assert.equal(spacer.tcbToUtc(after).leap, false);
    assert.equal(spacer.taiMinusUtc(midnight) - spacer.taiMinusUtc(midnight - 1), 1000);
  }
  assert.equal(spacer.taiMinusUtc(Date.UTC(2400, 0, 1)), 37000);
});

test('formatUtc cuts off, allowing only for rounding noise', () => {
  const ms = Date.UTC(2026, 10, 11, 11, 58, 26, 600);
  assert.equal(spacer.formatUtc({ ms: ms, leap: false }), '2026-11-11 11:58:26.60');
  assert.equal(spacer.formatUtc({ ms: ms - 0.0005, leap: false }), '2026-11-11 11:58:26.60');   // rounding noise
  assert.equal(spacer.formatUtc({ ms: ms - 0.01, leap: false }), '2026-11-11 11:58:26.59');     // a real difference
  assert.equal(spacer.formatUtc({ ms: ms + 9.9, leap: false }), '2026-11-11 11:58:26.60');
  assert.equal(spacer.formatUtc({ ms: ms + 9.9, leap: false }, 3), '2026-11-11 11:58:26.609');
  assert.equal(spacer.formatUtc({ ms: ms + 999, leap: false }, 0), '2026-11-11 11:58:27');
  assert.equal(spacer.formatUtc({ ms: Date.UTC(2016, 11, 31, 23, 59, 59, 250), leap: true }), '2016-12-31 23:59:60.25');
  assert.equal(spacer.formatUtc({ ms: Date.UTC(1969, 6, 20, 20, 17, 40) + 0.5, leap: false }, 3), '1969-07-20 20:17:40.000');
  assert.equal(spacer.formatUtc({ ms: -0.5, leap: false }, 3), '1969-12-31 23:59:59.999');
  assert.equal(spacer.formatUtc(spacer.parseUtc('-4713-11-24 13:00:00.97')), '-4713-11-24 13:00:00.97');
  assert.equal(spacer.formatUtc(spacer.parseUtc('0001-01-01 00:00:00.07')), '0001-01-01 00:00:00.07');
  // A UTC time converted to Spacer Time and back prints as it went in, from 1972 to the year 6000.
  for (let i = 0; i < 4000; i++) {
    const at = Date.UTC(1972, 0, 1) + i * 86400000 * 367.3 + i * 7;
    const back = spacer.tcbToUtc(spacer.utcToTcb(at));
    assert.equal(spacer.formatUtc(back, 3), spacer.formatUtc({ ms: at, leap: false }, 3), new Date(at).toISOString());
  }
});

test('parseUtc says what is wrong', () => {
  assert.deepEqual(spacer.parseUtc('2016-12-31 23:59:60.5'), { ms: Date.UTC(2016, 11, 31, 23, 59, 59, 500), leap: true });
  assert.deepEqual(spacer.parseUtc('2026-11-11T11:58:26.6Z'), { ms: Date.UTC(2026, 10, 11, 11, 58, 26, 600), leap: false });
  assert.deepEqual(spacer.parseUtc('2026-11-11'), { ms: Date.UTC(2026, 10, 11), leap: false });
  assert.equal(spacer.parseUtc('2015-12-31 23:59:60').why, 'No leap second occurred at that time.');
  assert.equal(spacer.parseUtc('2100-02-29').why, 'February 2100 has 28 days.');
  assert.equal(spacer.parseUtc('2026-13-01').why, 'Months run from 01 to 12.');
  assert.equal(spacer.parseUtc('2026-11-11 24:00').why, 'Hours run from 00 to 23.');
  assert.ok(spacer.parseUtc('yesterday').why);
});

test('utcInside gives a UTC time that converts back to the same vipala', () => {
  for (const count of [0, 529533720188, 531652896000, 531653056500, 2000000000000, LAST_COUNT]) {
    const instant = spacer.fromCount(count);
    const reading = spacer.utcInside(instant);
    const back = spacer.utcToTcb(reading.ms, reading.leap);
    assert.equal(spacer.read(back).count, count);
    assert.ok(back - instant < 10.001, 'within a hundredth of a second of the start');
  }
  assert.equal(spacer.formatUtc(spacer.utcInside(full('G11.23.42.36/00:00:00'))), '2026-11-11 11:58:26.43');
});

test('JavaScript dates go in and come out', () => {
  const date = new Date(Date.UTC(2026, 10, 11, 11, 58, 26, 600));
  const instant = spacer.fromDate(date);
  assert.equal(spacer.format(instant), 'G11.23.42.36/00:00:00');
  assert.equal(spacer.fromDate(date.getTime()), instant);
  assert.equal(spacer.toDate(instant).getTime(), date.getTime());
  assert.match(spacer.format(spacer.now()), /^G11\.\d\d\.\d\d\.\d\d\/\d\d:\d\d:\d\d$/);
});

test('durations add and subtract in whole vipala', () => {
  const from = full('G11.23.42.36/44:35:00');
  for (const vipala of [0, 1, -1, 59, 3600, 215999, 216000, -216001, 12960000, 777600000]) {
    assert.equal(spacer.between(from, spacer.add(from, vipala)), vipala);
    assert.equal(spacer.parseDuration(spacer.formatDuration(vipala)), vipala);
  }
  assert.equal(spacer.parseDuration('g\u221200:00:01 ', { lenient: true }), -1);   // a typeset minus sign
  assert.ok(Object.is(spacer.parseDuration('G-00:00:00'), 0));                    // never negative zero
  assert.equal(spacer.formatDuration(0), 'G+00:00:00');
  assert.throws(() => spacer.formatDuration(0.5), spacer.SpacerTimeError);
});

test('parse reports half-typed text differently from wrong text', () => {
  const now = full('G11.23.43.11/47:19:24');
  const why = (text, options) => {
    try { spacer.parse(text, Object.assign({ now: now }, options)); } catch (error) { return error; }
    return null;
  };
  assert.equal(why('G11.23.42.36/44:3').sure, false);
  assert.equal(why('G11.23.42.36/44:61:00').sure, true);
  assert.equal(why('G11.23.42.36/44:61:00').message, 'Pala must be between 00 and 59.');
  assert.equal(why('G42.36', { fullDate: true }).message, 'A full date is needed here, as in G11.23.42.36/44:35:00.');
  assert.equal(why('G+02:30:00').message, 'That is a duration. A date, a time or both is needed here.');
  assert.equal(why('g42.36').message, 'A Spacer value starts with an uppercase G and has no spaces, as in G11.23.42.36/44:35:00.');
  assert.equal(why('g42.36', { lenient: true }), null);
  assert.equal(why('G11.23.42.36'), null);
  assert.equal(why('G11.23.42.36', { fullDate: true }), null);
  assert.equal(spacer.format(spacer.parse('G11.23.42.36', { now: now })), 'G11.23.42.36/00:00:00');
  assert.equal(spacer.format(spacer.parse('G11.23.42.36/44:35', { fullDate: true })), 'G11.23.42.36/44:35:00');
});

test('short forms never land outside the dates that can be written', () => {
  const early = full('G00.00.00.05/00:00:00');
  assert.equal(spacer.format(spacer.parse('G59.59', { now: early })), 'G00.00.59.59/00:00:00');
  assert.equal(spacer.format(spacer.parse('G00.02', { now: early })), 'G00.00.00.02/00:00:00');
  const late = full('G59.59.59.50/00:00:00');
  assert.equal(spacer.format(spacer.parse('G59.59', { now: late })), 'G59.59.59.59/00:00:00');
  assert.throws(() => spacer.parse('G00.05', { now: late }), /outside G00\.00\.00\.00 to G59\.59\.59\.59/);
});
