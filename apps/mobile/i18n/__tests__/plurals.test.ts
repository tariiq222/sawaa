import i18n from '@/i18n';

describe('Arabic plural rules', () => {
  it('uses the polyfilled Intl.PluralRules with Arabic categories', () => {
    expect(new Intl.PluralRules('ar').select(2)).toBe('two');
    expect(new Intl.PluralRules('ar').select(11)).toBe('many');
    expect(Intl.PluralRules.supportedLocalesOf(['ar', 'en'])).toEqual(['ar', 'en']);
  });

  it.each([
    [0, 'لا يوجد مختصون'],
    [1, 'مختص واحد'],
    [2, 'مختصان'],
    [5, '5 مختصين'],
    [11, '11 مختصًا'],
    [100, '100 مختص'],
  ])('renders clinics.therapistsCount for count %i', (count, expected) => {
    expect(i18n.t('clinics.therapistsCount', { count, lng: 'ar' })).toBe(expected);
  });

  it.each([
    [0, 'لا توجد خدمات'], [1, 'خدمة واحدة'], [2, 'خدمتان'],
    [5, '5 خدمات'], [11, '11 خدمة'], [100, '100 خدمة'],
  ])('renders clinics.servicesCount for count %i', (count, expected) => {
    expect(i18n.t('clinics.servicesCount', { count, lng: 'ar' })).toBe(expected);
  });
});

it.each([
  [1, 'جلسة واحدة'], [2, 'جلستان'], [5, '5 جلسات'], [11, '11 جلسة'],
])('uses the correct session unit in package summaries for %i', (count, expected) => {
  expect(i18n.t('packages.sessionCount', { count, lng: 'ar' })).toBe(expected);
});
