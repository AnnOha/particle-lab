import test from 'node:test';
import assert from 'node:assert/strict';
import { BOHR, PROTON, QUARK_LIMIT, niceLength, widthText, metresText, timesText } from '../public/scale.js';

test('sizes match the measured values', () => {
  assert.ok(Math.abs(PROTON - 0.84075e-15) < 1e-19);
  assert.ok(Math.abs(BOHR - 5.29177e-11) < 1e-15);
  assert.ok(Math.round(PROTON / QUARK_LIMIT) > 1900 && PROTON / QUARK_LIMIT < 2000); // "about 2,000 times smaller"
});

test('scale bars are 1, 2 or 5 times a power of ten and never too long', () => {
  for (let e = -19; e < -8; e += 0.037) {
    const metres = 10 ** e, nice = niceLength(metres);
    assert.ok(nice <= metres * 1.0001 && nice > metres / 2.6, `${metres} -> ${nice}`);
    assert.match(nice.toExponential(0), /^[125]e-/);
    const shown = Number(metresText(nice).replace(/[^0-9.]/g, ''));
    assert.ok(Math.abs(shown / nice - 1) < 1e-6, `${nice}: ${metresText(nice)}`);
  }
});

test('sizes and zoom steps read well', () => {
  assert.equal(widthText(1e-15), '1 femtometre');
  assert.equal(widthText(5e-10), '500 picometres');
  assert.equal(widthText(2e-19), '0.2 attometres');
  assert.equal(metresText(2e-15), '= 0.000 000 000 000 002 metres');
  assert.equal(timesText(1), 'Start');
  assert.equal(timesText(1342), '1,300 times closer');
  assert.equal(timesText(1.37e9), '1.4 billion times closer');
});
