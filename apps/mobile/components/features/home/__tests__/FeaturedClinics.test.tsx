import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockClinics = { data: [{ id: 'clinic-42', nameAr: 'عيادة القلق', nameEn: 'Anxiety Clinic', therapistCount: 2, serviceCount: 1, serviceIds: ['service-1'], bookingMode: 'SERVICES' as const, directServiceId: null }], isLoading: false };

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, row: 'row', textAlign: 'left' }) }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => require('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/components/ui/LocalizedHorizontalScroll', () => ({ LocalizedHorizontalScroll: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => true }));

import { FeaturedClinics } from '../FeaturedClinics';

describe('FeaturedClinics', () => {
  it('opens the combined clinic detail with the actual clinic id', () => {
    const screen = render(<FeaturedClinics clinics={mockClinics.data} signedIn={false} width={170} />);
    fireEvent.press(screen.getByRole('button', { name: 'Anxiety Clinic, clinics.therapistsCount' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/public-clinic/[id]', params: { id: 'clinic-42' } });
  });

  it('shows only the therapist count when the clinic has no description', () => {
    const screen = render(<FeaturedClinics clinics={mockClinics.data} signedIn={false} width={170} />);
    expect(screen.getByText('clinics.therapistsCount')).toBeTruthy();
    expect(screen.queryByText(/clinics.servicesCount/)).toBeNull();
  });

  it('shows every clinic, not only the first six', () => {
    const base = mockClinics.data[0];
    const original = mockClinics.data;
    mockClinics.data = Array.from({ length: 8 }, (_, i) => ({ ...base, id: `clinic-${i}`, nameEn: `Clinic ${i}` }));
    try {
      const screen = render(<FeaturedClinics clinics={mockClinics.data} signedIn={false} width={170} />);
      expect(screen.getAllByRole('button')).toHaveLength(8);
    } finally { mockClinics.data = original; }
  });
});
