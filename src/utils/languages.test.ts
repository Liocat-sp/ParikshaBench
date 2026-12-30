import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_LANGUAGES,
  DEFAULT_SELECTED_LANGUAGES,
  detectLanguagesFromMap,
  pickLanguages,
  toggleSelectedLanguage,
} from './languages.ts';

test('toggleSelectedLanguage keeps English always selected and preserves canonical order', () => {
  const withoutEnAttempt = toggleSelectedLanguage(['en', 'hi', 'ta'], 'en');
  assert.deepEqual(withoutEnAttempt, ['en', 'hi', 'ta']);

  const added = toggleSelectedLanguage(DEFAULT_SELECTED_LANGUAGES, 'te');
  assert.deepEqual(added, ['en', 'hi', 'ta', 'te']);

  const addedMr = toggleSelectedLanguage(added, 'bn');
  assert.deepEqual(addedMr, ['en', 'hi', 'ta', 'te', 'bn']);

  const removedHi = toggleSelectedLanguage(addedMr, 'hi');
  assert.deepEqual(removedHi, ['en', 'ta', 'te', 'bn']);
});

test('detectLanguagesFromMap includes extra translated languages beyond EN/HI/TA', () => {
  const detected = detectLanguagesFromMap({
    en: 'Find velocity',
    hi: 'वेग ज्ञात करें',
    ta: 'Find velocity',
    te: 'వేగాన్ని కనుగొనండి',
    mr: 'Find velocity',
    bn: 'বেগ নির্ণয় করুন',
  });
  assert.deepEqual(detected, ['en', 'hi', 'ta', 'te', 'bn']);
});

test('pickLanguages projects only selected languages with English fallback', () => {
  const projected = pickLanguages(
    { en: 'Force = ma', hi: 'बल = ma', ta: '', te: 'బలం = ma' },
    ['en', 'ta', 'te'],
  );
  assert.deepEqual(projected, {
    en: 'Force = ma',
    ta: 'Force = ma',
    te: 'బలం = ma',
  });
  assert.ok(ALL_LANGUAGES.length >= 10);
});
