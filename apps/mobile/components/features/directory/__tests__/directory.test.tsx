import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('@/theme/useTheme', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/hooks/useDir', () => ({
  useDir: () => ({ locale: 'ar', isRTL: true, row: 'row-reverse', textAlign: 'right', alignStart: 'flex-end', writingDirection: 'rtl' }),
}));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));
// HomeServicesGrid (photo helper) imports the query hooks, which pull in the API stack.
jest.mock('@/hooks/queries', () => ({ useClinics: () => ({ data: [] }) }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: () => false }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, options?: { price?: string; count?: number }) => (options?.price ? `${key} ${options.price}` : options?.count !== undefined ? `${key} ${options.count}` : key) }),
}));
jest.mock('@/theme/components/Glass', () => ({
  Glass: ({ children, onPress, accessibilityLabel, testID }: React.PropsWithChildren<{ onPress?: () => void; accessibilityLabel?: string; testID?: string }>) => {
    const { Pressable, View } = require('react-native');
    return onPress
      ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID}>{children}</Pressable>
      : <View>{children}</View>;
  },
}));

import type { ClinicEntry } from '@/lib/clinics';
import type { PublicEmployeeItem } from '@/services/client/employees';
import { ClinicCard, filterClinics } from '../ClinicCard';
import { TherapistCard, therapistDisplay } from '../TherapistCard';

const therapist: PublicEmployeeItem = {
  id: 'employee-1', slug: 'sara', nameAr: 'سارة', nameEn: 'Sara', title: 'أخصائية إرشاد', specialty: 'Family counselling',
  specialtyAr: 'إرشاد أسري', publicBioAr: null, publicBioEn: null, publicImageUrl: null, gender: null, employmentType: 'FULL_TIME',
  serviceIds: ['s1'], isBookable: true, minServicePrice: 15000, isAvailableToday: true,
};

const clinic: ClinicEntry = {
  id: 'clinic-1', nameAr: 'عيادة الأسرة', nameEn: 'Family clinic', therapistCount: 3, serviceCount: 2,
  serviceIds: ['s1', 's2'], bookingMode: 'SERVICES', directServiceId: null, descriptionAr: 'وصف', descriptionEn: null,
};

describe('TherapistCard', () => {
  it('uses the public portrait and resets a failed image when a new URL arrives', () => {
    const onPress = jest.fn();
    const renderCard = (uri: string | null) => <TherapistCard item={{ ...therapist, publicImageUrl: uri }} onPress={onPress} />;
    const first = 'https://example.org/employee-1/image?v=1';
    const updated = 'https://example.org/employee-1/image?v=2';
    const view = render(renderCard(first));
    expect(view.UNSAFE_getByType(Image).props.source).toEqual({ uri: first });
    fireEvent(view.UNSAFE_getByType(Image), 'error');
    expect(view.UNSAFE_queryByType(Image)).toBeNull();
    expect(view.getByText('س', { includeHiddenElements: true })).toBeTruthy();
    view.rerender(renderCard(updated));
    expect(view.UNSAFE_getByType(Image).props.source).toEqual({ uri: updated });
    view.rerender(renderCard(null));
    expect(view.UNSAFE_queryByType(Image)).toBeNull();
  });

  it('shows only real fields: name, specialty with title and the lowest price (no availability badge)', () => {
    const onPress = jest.fn();
    const screen = render(<TherapistCard item={therapist} onPress={onPress} />);
    expect(screen.getByText('سارة')).toBeTruthy();
    expect(screen.getByText('أخصائية إرشاد')).toBeTruthy();
    expect(screen.queryByText(/إرشاد أسري ·/)).toBeNull();
    expect(screen.queryByText('therapists.receivesToday')).toBeNull();
    expect(screen.getByText(/therapists\.fromPrice .+/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('omits availability and price when the directory has none, and never shows a zero price', () => {
    const screen = render(<TherapistCard item={{ ...therapist, isAvailableToday: false, minServicePrice: 0 }} onPress={jest.fn()} />);
    expect(screen.queryByText('therapists.receivesToday')).toBeNull();
    expect(screen.queryByText(/therapists\.fromPrice/)).toBeNull();
  });

  it('compact mode hides price and availability', () => {
    const screen = render(<TherapistCard item={therapist} compact onPress={jest.fn()} />);
    expect(screen.queryByText('therapists.receivesToday')).toBeNull();
    expect(screen.queryByText(/therapists\.fromPrice/)).toBeNull();
  });

  it('replaces a repeated name with a distinct admin specialty and omits a duplicate specialty', () => {
    const item = { ...therapist, nameAr: 'د.سارة أحمد', title: ' د. سارة  أحمد ' };
    expect(therapistDisplay(item, true, 'unknown').subtitle).toBe('إرشاد أسري');
    const duplicate = { ...item, specialtyAr: 'د. سارة أحمد' };
    expect(therapistDisplay(duplicate, true, 'unknown').subtitle).toBe('Family counselling');
    expect(therapistDisplay({ ...duplicate, specialty: null }, true, 'unknown')).toMatchObject({ subtitle: null, specialty: null });
  });

  it('falls back across locales for the display name', () => {
    expect(therapistDisplay({ ...therapist, nameAr: null, nameEn: 'Sara' }, true, 'unknown').name).toBe('Sara');
    expect(therapistDisplay({ ...therapist, nameAr: null, nameEn: null }, true, 'unknown').name).toBe('unknown');
  });
});

describe('ClinicCard and filterClinics', () => {
  it('clips the hero and caption together under one press target without an internal gutter', () => {
    const onPress = jest.fn();
    const view = render(<ClinicCard clinic={{ ...clinic, imageUrl: 'https://example.org/clinic.webp' }} onPress={onPress} />);
    const card = view.getByRole('button');
    const style = StyleSheet.flatten(card.props.style);
    expect(style.overflow).toBe('hidden');
    expect(style.borderRadius).toBeGreaterThan(0);
    expect(style.gap ?? 0).toBe(0);
    const hero = view.UNSAFE_getByType(Image);
    expect(StyleSheet.flatten(hero.parent?.props.style).borderRadius).toBe(0);
    fireEvent.press(hero);
    fireEvent.press(view.getByText('وصف'));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('renders the real practitioner and service counts', () => {
    const screen = render(<ClinicCard clinic={clinic} onPress={jest.fn()} />);
    expect(screen.getByText('عيادة الأسرة')).toBeTruthy();
    expect(screen.getByText('clinics.therapistsCount 3')).toBeTruthy();
    expect(screen.getByText('clinics.servicesCount 2')).toBeTruthy();
  });

  it('filters by Arabic or English name, ignoring case and blanks', () => {
    const other: ClinicEntry = { ...clinic, id: 'clinic-2', nameAr: 'عيادة القلق', nameEn: 'Anxiety Clinic' };
    expect(filterClinics([clinic, other], '')).toHaveLength(2);
    expect(filterClinics([clinic, other], '  ').map((entry) => entry.id)).toEqual(['clinic-1', 'clinic-2']);
    expect(filterClinics([clinic, other], 'قلق').map((entry) => entry.id)).toEqual(['clinic-2']);
    expect(filterClinics([clinic, other], 'FAMILY').map((entry) => entry.id)).toEqual(['clinic-1']);
    expect(filterClinics([clinic, other], 'none')).toEqual([]);
  });
});

it.each([
  { rtl: true, specialtyAr: 'إرشاد أسري', title: '  إرشاد   أسري  ', expected: 'إرشاد أسري' },
  { rtl: false, specialtyAr: null, title: ' family counselling ', expected: 'family counselling' },
  { rtl: true, specialtyAr: '  ', title: 'أخصائية إرشاد', expected: 'أخصائية إرشاد' },
])('uses the job title as the one-line description, falling back to the specialty: $expected', ({ rtl, specialtyAr, title, expected }) => {
  expect(therapistDisplay({ ...therapist, specialtyAr, title }, rtl, 'unknown').subtitle).toBe(expected);
});
