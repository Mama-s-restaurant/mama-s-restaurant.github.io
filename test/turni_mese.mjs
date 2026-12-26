// Conti del riepilogo mensile: node test/turni_mese.mjs
import assert from 'assert';
import { monthSummary, monthWeeks, monthDays } from '../src/lib/turni.js';
const w = (person_id, dow, t_from, t_to) => ({ person_id, dow, kind: 'work', venue: 'rest', t_from, t_to, note: '' });
const k = (person_id, dow, kind, note = '') => ({ person_id, dow, kind, note });
const P = [{ id: 1, name: 'Uno', contract_hours: 40 }, { id: 2, name: 'Due', contract_hours: 20 }, { id: 3, name: 'Tre', contract_hours: null }, { id: 4, name: 'Quattro', contract_hours: 40 }];
assert.deepEqual(monthWeeks('2027-04'), ['2027-03-29', '2027-04-05', '2027-04-12', '2027-04-19', '2027-04-26']);
assert.deepEqual(monthWeeks('2027-03')[0], '2027-03-01'); assert.equal(monthDays('2027-02').length, 28);
// 48 h su 40: 40 da contratto e 8 extra; settimana 29/3–4/4 a cavallo: mar+mer (16 h) a marzo, gio–dom (32 h) ad aprile
const six = [k(1, 1, 'rest'), ...[2, 3, 4, 5, 6, 7].map(d => w(1, d, '10:00', '18:00'))];
const wk = { '2027-03-29': [...six, k(2, 4, 'absent', 'Ferie'), k(2, 5, 'absent', 'Malattia'), k(2, 6, 'oncall'), w(2, 7, '10:00', '14:00'), w(2, 7, '17:00', '21:00'), w(3, 5, '10:00', '14:00')] };
const mar = monthSummary('2027-03', P, wk), apr = monthSummary('2027-04', P, wk);
assert.equal(mar.length, 1); assert.equal(mar[0].rest, 1); assert.equal(mar[0].worked, 2); assert.equal(apr[0].worked, 4);
assert.equal(mar[0].hours + apr[0].hours, 40); assert.equal(mar[0].extra + apr[0].extra, 8);
const due = apr.find(r => r.id === 2);
assert.deepEqual([due.hours, due.extra, due.worked, due.ferie, due.other, due.rest], [8, 0, 1, 1, 1, 0]);
assert.equal(due.codes['2027-04-01'], 'F'); assert.equal(due.codes['2027-04-03'], 'C'); assert.equal(apr.find(r => r.id === 3).contract, null);
assert.ok(!apr.some(r => r.id === 4)); console.log('ok riepilogo mensile');
