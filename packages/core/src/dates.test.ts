import assert from 'node:assert/strict';
import test from 'node:test';

import {
  addDaysISO,
  daysBetween,
  formatDateIt,
  formatDateRange,
  getTripStatus,
  getTripStatusInfo,
  isValidISODate,
  monthNames,
  parseISODate,
  toISODate,
  tripDurationDays,
  weekdayInitials,
} from './dates';

test('parseISODate accetta solo date reali', () => {
  assert.ok(parseISODate('2026-08-12'));
  assert.equal(parseISODate('2026-02-30'), null);
  assert.equal(parseISODate('2026-13-01'), null);
  assert.equal(parseISODate('12/08/2026'), null);
  assert.equal(parseISODate(null), null);
  assert.equal(isValidISODate('2024-02-29'), true);
  assert.equal(isValidISODate('2026-02-29'), false);
});

test('toISODate e addDaysISO lavorano in ora locale', () => {
  const d = new Date(2026, 11, 31, 23, 30);
  assert.equal(toISODate(d), '2026-12-31');
  assert.equal(addDaysISO('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysISO('2026-03-28', 2), '2026-03-30');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(daysBetween('2026-08-18', '2026-08-12'), -6);
});

test('formatDateRange in italiano', () => {
  assert.equal(formatDateRange(null, null), 'Date da definire');
  assert.equal(formatDateRange('2026-08-12', null), 'Dal 12 ago 2026');
  assert.equal(formatDateRange(null, '2026-08-18'), 'Fino al 18 ago 2026');
  assert.equal(formatDateRange('2026-08-12', '2026-08-12'), '12 ago 2026');
  assert.equal(formatDateRange('2026-08-12', '2026-08-18'), '12 – 18 ago 2026');
  assert.equal(formatDateRange('2026-12-28', '2027-01-03'), '28 dic 2026 – 3 gen 2027');
  assert.equal(formatDateRange('2026-08-30', '2026-09-02'), '30 ago – 2 set 2026');
  assert.equal(formatDateIt('2026-01-05'), '5 gen 2026');
});

test('getTripStatus copre bozza, in programma, in corso e concluso', () => {
  const today = '2026-08-12';
  assert.equal(getTripStatus({ startDate: null, endDate: null }, today), 'draft');
  assert.equal(getTripStatus({ startDate: null, endDate: '2026-08-10' }, today), 'past');
  assert.equal(getTripStatus({ startDate: '2026-08-20', endDate: '2026-08-25' }, today), 'upcoming');
  assert.equal(getTripStatus({ startDate: '2026-08-12', endDate: '2026-08-18' }, today), 'ongoing');
  assert.equal(getTripStatus({ startDate: '2026-08-10', endDate: '2026-08-12' }, today), 'ongoing');
  assert.equal(getTripStatus({ startDate: '2026-08-10', endDate: '2026-08-11' }, today), 'past');
  // Solo data di inizio: in corso il giorno stesso, poi concluso.
  assert.equal(getTripStatus({ startDate: '2026-08-12', endDate: null }, today), 'ongoing');
  assert.equal(getTripStatus({ startDate: '2026-08-11', endDate: null }, today), 'past');
});

test('getTripStatusInfo produce etichette e dettagli leggibili', () => {
  const today = '2026-08-12';
  const upcoming = getTripStatusInfo({ startDate: '2026-09-02', endDate: '2026-09-06' }, today);
  assert.equal(upcoming.status, 'upcoming');
  assert.equal(upcoming.label, 'Tra 21 giorni');
  assert.equal(upcoming.days, 21);

  assert.equal(getTripStatusInfo({ startDate: '2026-08-13', endDate: null }, today).label, 'Domani si parte');
  assert.equal(getTripStatusInfo({ startDate: '2026-08-12', endDate: '2026-08-16' }, today).label, 'Si parte oggi');

  const mid = getTripStatusInfo({ startDate: '2026-08-10', endDate: '2026-08-14' }, today);
  assert.equal(mid.status, 'ongoing');
  assert.equal(mid.label, 'In corso');
  assert.equal(mid.detail, 'Giorno 3 di 5');

  const last = getTripStatusInfo({ startDate: '2026-08-10', endDate: '2026-08-12' }, today);
  assert.equal(last.detail, 'Ultimo giorno · giorno 3 di 3');

  const past = getTripStatusInfo({ startDate: '2026-08-01', endDate: '2026-08-05' }, today);
  assert.equal(past.label, 'Concluso');
  assert.equal(past.detail, 'Concluso da 7 giorni');
  assert.equal(past.days, -7);

  const draft = getTripStatusInfo({ startDate: null, endDate: null }, today);
  assert.equal(draft.label, 'Date da definire');
  assert.equal(draft.days, null);
});

test('date, intervalli e stati del viaggio in inglese', () => {
  assert.equal(formatDateIt('2026-01-05', 'en'), '5 Jan 2026');
  assert.equal(formatDateRange('2026-08-12', '2026-08-18', 'en'), '12 – 18 Aug 2026');
  assert.equal(formatDateRange('2026-08-30', '2026-09-02', 'en'), '30 Aug – 2 Sep 2026');
  assert.equal(formatDateRange('2026-12-28', '2027-01-03', 'en'), '28 Dec 2026 – 3 Jan 2027');
  assert.equal(formatDateRange(null, null, 'en'), 'Dates to be decided');
  assert.equal(formatDateRange('2026-08-12', null, 'en'), 'From 12 Aug 2026');
  assert.equal(formatDateRange(null, '2026-08-18', 'en'), 'Until 18 Aug 2026');
  assert.equal(monthNames('en')[0], 'January');
  assert.deepEqual(weekdayInitials('en'), ['M', 'T', 'W', 'T', 'F', 'S', 'S']);

  assert.equal(getTripStatusInfo({ startDate: null, endDate: null }, '2026-08-12', 'en').label, 'Dates to be decided');
  const upcoming = getTripStatusInfo({ startDate: '2026-08-20', endDate: '2026-08-25' }, '2026-08-12', 'en');
  assert.equal(upcoming.label, 'In 8 days');
  assert.equal(upcoming.detail, 'Departure 20 Aug 2026');
  assert.equal(getTripStatusInfo({ startDate: '2026-08-13', endDate: null }, '2026-08-12', 'en').label, 'Leaving tomorrow');
  assert.equal(getTripStatusInfo({ startDate: '2026-08-12', endDate: '2026-08-16' }, '2026-08-12', 'en').label, 'Leaving today');
  const mid = getTripStatusInfo({ startDate: '2026-08-10', endDate: '2026-08-14' }, '2026-08-12', 'en');
  assert.equal(mid.label, 'Ongoing');
  assert.equal(mid.detail, 'Day 3 of 5');
  assert.equal(getTripStatusInfo({ startDate: '2026-08-10', endDate: '2026-08-12' }, '2026-08-12', 'en').detail, 'Last day · day 3 of 3');
  const past = getTripStatusInfo({ startDate: '2026-08-01', endDate: '2026-08-05' }, '2026-08-12', 'en');
  assert.equal(past.label, 'Completed');
  assert.equal(past.detail, 'Completed 7 days ago');
});

test('tripDurationDays conta i giorni inclusivi', () => {
  assert.equal(tripDurationDays({ startDate: '2026-08-12', endDate: '2026-08-18' }), 7);
  assert.equal(tripDurationDays({ startDate: '2026-08-12', endDate: '2026-08-12' }), 1);
  assert.equal(tripDurationDays({ startDate: '2026-08-18', endDate: '2026-08-12' }), null);
  assert.equal(tripDurationDays({ startDate: '2026-08-12', endDate: null }), null);
});
