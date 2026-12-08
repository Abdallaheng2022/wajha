import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, detectScript } from './index.ts';

test('arabic hamza, taa marbuta, alef maqsura', () => {
  assert.equal(normalize('أكلة'), normalize('اكله'));
  assert.equal(normalize('إسنيورت'), 'اسنيورت');
  assert.equal(normalize('مستشفى'), 'مستشفي');
});

test('arabic diacritics and tatweel removed', () => {
  assert.equal(normalize('شَاوِرْمَا'), 'شاورما');
  assert.equal(normalize('كنـــافة'), 'كنافه');
});

test('turkish letters folded', () => {
  assert.equal(normalize('Şavurma'), 'savurma');
  assert.equal(normalize('KÜNEFE'), 'kunefe');
  assert.equal(normalize('Bağcılar'), 'bagcilar');
  assert.equal(normalize('İstanbul'), 'istanbul');
});

test('arabic digits and punctuation', () => {
  assert.equal(normalize('فرع ١٢!'), 'فرع 12');
});

test('script detection', () => {
  assert.equal(detectScript('فلافل'), 'ar');
  assert.equal(detectScript('künefe'), 'tr');
  assert.equal(detectScript('falafel'), 'en');
});
