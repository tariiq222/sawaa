import React from 'react';
import { Image } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, row: 'row', textAlign: 'left', alignStart: 'flex-start', locale: 'en', writingDirection: 'ltr' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => false, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => require('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));

import { sawaaPhotos } from '@/assets/photos';
import { clinicPhoto } from '@/assets/photos/clinicPhoto';
import { directoryPhoto } from '@/assets/photos/directoryPhoto';
import { HomeServicesGrid } from '../HomeServicesGrid';

import type { DirectoryResult } from '@/lib/home-directory';

const item: DirectoryResult = {
  id: '1', kind: 'clinic', nameAr: 'عيادة السعادة', title: 'Family', detail: '', searchText: 'family',
  route: { pathname: '/(client)/clinic/[id]', params: { id: '1' } },
  guestRoute: { pathname: '/public-clinic/[id]', params: { id: '1' } },
};
beforeEach(() => { mockPush.mockClear(); });

describe('HomeServicesGrid', () => {
  it('matches the illustration to the clinic, regardless of order, with a neutral fallback', () => {
    expect(clinicPhoto({ nameAr: 'عيادة التوافق والتكيف' })).toBe(sawaaPhotos.adaptation);
    expect(clinicPhoto({ nameAr: 'القياس والتقويم' })).toBe(sawaaPhotos.measurement);
    expect(clinicPhoto({ nameAr: 'عيادة جديدة' })).toBeNull();
    expect(clinicPhoto({ nameAr: 'عيادة السعادة', imageUrl: 'https://example.com/a.jpg' }))
      .toEqual({ uri: 'https://example.com/a.jpg' });
  });

  it('keeps the package fallback distinct from the home photo and prefers an uploaded image', () => {
    expect(directoryPhoto({ ...item, kind: 'package' })).toBe(sawaaPhotos.hero);
    expect(directoryPhoto({ ...item, kind: 'package', imageUrl: 'https://example.com/pkg.webp' }))
      .toEqual({ uri: 'https://example.com/pkg.webp' });
    expect(directoryPhoto({ ...item, nameAr: 'عيادة جديدة' })).toBe(sawaaPhotos.hero);
  });

  it('shows the right illustration for every row and keeps a failed remote tile usable', () => {
    const items = [item, { ...item, id: '2', title: 'Couples', imageUrl: 'https://example.com/2.webp' },
      { ...item, id: '3', title: 'Growth', nameAr: 'عيادة النمو والتطوير' }];
    const view = render(<HomeServicesGrid items={items} signedIn={false} />);
    const images = view.UNSAFE_getAllByType(Image);
    expect(images.map(image => image.props.source)).toEqual([
      sawaaPhotos.happiness, { uri: 'https://example.com/2.webp' }, sawaaPhotos.growth,
    ]);
    fireEvent(images[1], 'error');
    expect(view.getByRole('button', { name: 'Couples' })).toBeTruthy();
    expect(view.getByText('Growth')).toBeTruthy();
  });

  it.each([true, false])('opens the right audience route (client %s)', signedIn => {
    const view = render(<HomeServicesGrid items={[item]} signedIn={signedIn} />);
    fireEvent.press(view.getByRole('button', { name: 'Family' }));
    expect(mockPush).toHaveBeenCalledWith(signedIn ? item.route : item.guestRoute);
  });

  it('does not replace a missing public portrait with a stock photo', () => {
    const view = render(<HomeServicesGrid items={[{ ...item, kind: 'therapist', title: 'Noor Ali' }]} signedIn />);
    expect(view.UNSAFE_queryByType(Image)).toBeNull();
    expect(view.getByText('N A', { includeHiddenElements: true })).toBeTruthy();
  });
});
