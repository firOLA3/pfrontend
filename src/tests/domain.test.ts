import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  DEFAULT_USER_WEIGHT_KG,
  MAX_BACKGROUND_RECONCILE_SECONDS,
  calculateCaloriesForSeconds,
  clampBackgroundElapsedSeconds,
  resolveUserWeightKg,
} from '../utils/workoutMetrics.util';
import { sha256Hex } from '../utils/sha256';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../constants/translations';

test('workoutMetrics: resolves user weight with 70kg default fallback', () => {
  assert.equal(resolveUserWeightKg(undefined), DEFAULT_USER_WEIGHT_KG);
  assert.equal(resolveUserWeightKg(0), DEFAULT_USER_WEIGHT_KG);
  assert.equal(resolveUserWeightKg(-10), DEFAULT_USER_WEIGHT_KG);
  assert.equal(resolveUserWeightKg(82.5), 82.5);
});

test('workoutMetrics: calculates MET calorie expenditure accurately', () => {
  // 8 MET * 75 kg * (1800 / 3600) hr = 300 kcal
  assert.equal(calculateCaloriesForSeconds(8, 75, 1800), 300);
  assert.equal(calculateCaloriesForSeconds(6, 70, 0), 0);
  assert.equal(calculateCaloriesForSeconds(-5, 70, 600), 0);
});

test('workoutMetrics: clamps background workout elapsed time safely between 0 and 2 hours', () => {
  const base = 1_700_000_000_000;
  assert.equal(clampBackgroundElapsedSeconds(base, base + 45_500), 45);
  assert.equal(clampBackgroundElapsedSeconds(base, base - 5000), 0);
  assert.equal(
    clampBackgroundElapsedSeconds(base, base + 5 * 60 * 60 * 1000),
    MAX_BACKGROUND_RECONCILE_SECONDS
  );
});

test('sha256Hex: matches Node built-in SHA-256 digests for contact matching', () => {
  const emails = ['alice@pulsefit.app', 'bob.trainer@example.com', ''];
  for (const email of emails) {
    const expected = crypto.createHash('sha256').update(email).digest('hex');
    assert.equal(sha256Hex(email), expected);
  }
});

test('translations: all 6 supported locales share identical complete translation keys', () => {
  const baseKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.equal(SUPPORTED_LANGUAGES.length, 6);

  for (const lang of SUPPORTED_LANGUAGES) {
    const table = TRANSLATIONS[lang.code];
    assert.ok(table, `Missing translation table for ${lang.code}`);
    assert.deepEqual(Object.keys(table).sort(), baseKeys);
    for (const key of baseKeys) {
      assert.ok(
        table[key as keyof typeof table].trim().length > 0,
        `Empty translation string for ${lang.code}.${key}`
      );
    }
  }
});
