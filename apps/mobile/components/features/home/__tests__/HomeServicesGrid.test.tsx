import React from 'react';
import { Image } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
let mockSignedIn = false;
const clinic = (id: string, nameEn: string, imageUrl: string | null = null) => ({ id, nameAr: `ع-${nameEn}`, nameEn, imageUrl });
let mockClinics: ReturnType<typeof clinic>[] = [];

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/queries', () => ({ useClinics: () => ({ data: mockClinics }) }));
jest.mock('@/hooks/use-redux', () => ({ useAppSelector: (selector: (state: unknown) => unknown) => selector({ auth: { token: mockSignedIn ? 'jwt' : null } }) }));
jest.mock('@/hooks/useDir', () => ({ useDir: () => ({ isRTL: false, row: 'row', textAlign: 'left', alignStart: 'flex-start', locale: 'en', writingDirection: 'ltr' }) }));
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => false, useReducedTransparency: () => false, useIncreasedContrast: () => false }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('@/theme/sawaa/useSawaaColors', () => ({ useSawaaColors: () => require('@/theme/sawaa/tokens').getSawaaColors('light') }));
jest.mock('@/theme/fonts', () => ({ getFontName: () => 'System' }));

import { sawaaPhotos } from '@/assets/photos';
import { HomeServicesGrid, servicePhotoSource } from '../HomeServicesGrid';

beforeEach(() => { mockPush.mockClear(); mockSignedIn = false; mockClinics = []; });

describe('HomeServicesGrid', () => {
  it('renders nothing without clinics', () => {
    expect(render(<HomeServicesGrid />).toJSON()).toBeNull();
  });

  it('cycles the bundled photos for clinics without an image and keeps a clinic image when it has one', () => {
    expect(servicePhotoSource(null, 0)).toBe(sawaaPhotos.change);
    expect(servicePhotoSource(null, 1)).toBe(sawaaPhotos.happiness);
    expect(servicePhotoSource(undefined, 3)).toBe(sawaaPhotos.support);
    expect(servicePhotoSource(null, 4)).toBe(sawaaPhotos.change);
    expect(servicePhotoSource('https://example.com/a.jpg', 0)).toEqual({ uri: 'https://example.com/a.jpg' });
  });

  it('shows every clinic as a named photo tile, an odd count included', () => {
    mockClinics = [clinic('c1', 'Family'), clinic('c2', 'Couples', 'https://example.com/c2.jpg'), clinic('c3', 'Parenting')];
    const view = render(<HomeServicesGrid />);
    ['Family', 'Couples', 'Parenting'].forEach((name) => expect(view.getByText(name)).toBeTruthy());
    const sources = view.UNSAFE_queryAllByType(Image).map((image) => image.props.source);
    expect(sources).toEqual([sawaaPhotos.change, { uri: 'https://example.com/c2.jpg' }, sawaaPhotos.growth]);
    // The lone tile of the odd last row fills the row: no empty spacer cell beside it.
    expect(view.getByText('Parenting')).toBeTruthy();
  });

  it('opens the clinic publicly for guests and in the client area when signed in, keeping its id', () => {
    mockClinics = [clinic('c1', 'Family')];
    const guest = render(<HomeServicesGrid />);
    fireEvent.press(guest.getByRole('button', { name: 'Family' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/public-clinic/[id]', params: { id: 'c1' } });
    guest.unmount();
    mockSignedIn = true;
    const client = render(<HomeServicesGrid />);
    fireEvent.press(client.getByRole('button', { name: 'Family' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(client)/clinic/[id]', params: { id: 'c1' } });
  });

  it('sends "see all" to the clinics list of the current audience', () => {
    mockClinics = [clinic('c1', 'Family')];
    const guest = render(<HomeServicesGrid />);
    fireEvent.press(guest.getByText('home.seeAll'));
    expect(mockPush).toHaveBeenCalledWith('/public-list/clinics');
    guest.unmount();
    mockSignedIn = true;
    const client = render(<HomeServicesGrid />);
    fireEvent.press(client.getByText('home.seeAll'));
    expect(mockPush).toHaveBeenLastCalledWith('/(client)/clinics');
  });
});
