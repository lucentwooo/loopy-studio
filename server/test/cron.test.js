import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRun, parseCron, describeCron, cronFromFrequency, isValidCron } from '../lib/cron.js';

const iso = (d) => d.toISOString();

test('every 15 minutes', () => {
  assert.equal(iso(nextRun('*/15 * * * *', 'UTC', new Date('2026-12-20T10:07:30Z'))), '2026-12-20T10:15:00.000Z');
  assert.equal(iso(nextRun('*/15 * * * *', 'UTC', new Date('2026-12-20T10:15:00Z'))), '2026-12-20T10:30:00.000Z');
});

test('weekly Wednesday 9am in a time zone', () => {
  // 2026-12-20 is a Sunday. Next Wednesday is Dec 23; 09:00 in Bangkok (UTC+7) is 02:00Z.
  assert.equal(iso(nextRun('0 9 * * 3', 'Asia/Bangkok', new Date('2026-12-20T05:00:00Z'))), '2026-12-23T02:00:00.000Z');
  // New York in winter is UTC-5.
  assert.equal(iso(nextRun('0 9 * * 3', 'America/New_York', new Date('2026-12-20T05:00:00Z'))), '2026-12-23T14:00:00.000Z');
});

test('weekdays skip the weekend', () => {
  // Saturday 2026-12-19 10:00 UTC -> Monday 2026-12-21 08:30 UTC
  assert.equal(iso(nextRun('30 8 * * 1-5', 'UTC', new Date('2026-12-19T10:00:00Z'))), '2026-12-21T08:30:00.000Z');
});

test('monthly on the 31st skips short months', () => {
  assert.equal(iso(nextRun('0 0 31 * *', 'UTC', new Date('2027-01-31T12:00:00Z'))), '2027-03-31T00:00:00.000Z');
});

test('DST: 2:30am on spring-forward day in New York is skipped to the next day', () => {
  // 2027-03-14 clocks jump 02:00 -> 03:00 in New York.
  const d = nextRun('30 2 * * *', 'America/New_York', new Date('2027-03-14T05:00:00Z'));
  assert.equal(iso(d), '2027-03-15T06:30:00.000Z');
});

test('dom and dow both restricted match either', () => {
  // 1st of the month OR Monday. From Sunday 2026-12-27 -> Monday 2026-12-28
  assert.equal(iso(nextRun('0 12 1 * 1', 'UTC', new Date('2026-12-27T13:00:00Z'))), '2026-12-28T12:00:00.000Z');
});

test('names and sunday as 7', () => {
  const c = parseCron('0 9 * jan-mar sun,7');
  assert.deepEqual([...c.dow], [0]);
  assert.deepEqual([...c.month], [1, 2, 3]);
});

test('invalid expressions', () => {
  assert.equal(isValidCron('61 * * * *'), false);
  assert.equal(isValidCron('* * *'), false);
  assert.equal(isValidCron('0 9 * * 1-5'), true);
});

test('frequency builder and description', () => {
  assert.equal(cronFromFrequency({ freq: 'weekly', hour: 9, minute: 0, weekday: 3 }), '0 9 * * 3');
  assert.equal(describeCron('0 9 * * 3'), 'Every Wednesday at 9am');
  assert.equal(describeCron('30 14 * * 1-5'), 'Every weekday at 2:30pm');
  assert.equal(describeCron('0 * * * *'), 'Every hour');
  assert.equal(describeCron('0 8 2 * *'), 'Monthly on the 2nd at 8am');
  assert.equal(describeCron('0 8 11 * *'), 'Monthly on the 11th at 8am');
});
