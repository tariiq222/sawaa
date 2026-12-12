import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { getGlassRecipe, getSawaaRoles } from '@/theme/sawaa/tokens';
import type { ClientPackageFamily } from '@/services/client/packages';
import { PackageOverview } from '../PackageOverview';

jest.mock('@/theme/sawaa', () => jest.requireActual('@/theme/sawaa/tokens'));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: 'light' }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useA11y', () => ({ ...jest.requireActual('@/hooks/useA11y'), useReducedTransparency: () => true }));

const option = (id: string, nameAr: string) => ({
  id, nameAr, nameEn: nameAr, sessionCount: 4, price: { finalPrice: 10000 }, displayGroups: [], groups: [],
});
const family = {
  id: 'family', nameAr: 'باقة', nameEn: 'Package', descriptionAr: null, descriptionEn: null, imageUrl: null,
  options: [option('opt-a', 'A'), option('opt-b', 'B')],
} as unknown as ClientPackageFamily;

it('paints the selected option with the selection fill, not the opaque inset fill, under reduce transparency', () => {
  const onSelect = jest.fn();
  const view = render(<PackageOverview family={family} selectedOptionId="opt-a" onSelectOption={onSelect} />);
  const selection = getSawaaRoles('light').selection;
  const [selected, idle] = view.getAllByRole('radio');
  expect(selected.props.accessibilityState).toEqual({ selected: true });
  const selectedStyle = StyleSheet.flatten(selected.props.style);
  expect(selectedStyle.backgroundColor).toBe(selection.fill);
  expect(selectedStyle.backgroundColor).not.toBe(getGlassRecipe('inset', 'light').opaque);
  expect(StyleSheet.flatten(idle.props.style).backgroundColor).toBe(getGlassRecipe('inset', 'light').opaque);
  expect(view.getByText('A')).toHaveStyle({ color: selection.foreground });
  fireEvent.press(idle);
  expect(onSelect).toHaveBeenCalledWith('opt-b');
});
