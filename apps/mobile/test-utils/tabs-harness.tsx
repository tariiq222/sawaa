import React from 'react';

type TabsMockProps = {
  children?: React.ReactNode;
  tabBar?: (props: Record<string, unknown>) => React.ReactNode;
  screenOptions?: Record<string, unknown>;
};

/** What the last rendered `Tabs` received, for layout tests. */
export const tabsHarness = {
  screenOptions: undefined as Record<string, unknown> | undefined,
  screenNames: [] as string[],
  navigation: { emit: jest.fn(), navigate: jest.fn() },
  focusedIndex: 0,
  reset() {
    this.screenOptions = undefined;
    this.screenNames = [];
    this.focusedIndex = 0;
    this.navigation.emit.mockReset().mockReturnValue({ defaultPrevented: false });
    this.navigation.navigate.mockReset();
  },
};

/**
 * Stand-in for expo-router: `Tabs` collects its `Tabs.Screen` children and renders
 * the `tabBar` render prop with a React Navigation-shaped state, like the real
 * navigator does. Use as `jest.mock('expo-router', () => require('@/test-utils/tabs-harness').expoRouterMock())`.
 */
export function expoRouterMock() {
  const Screen = () => null;
  const Tabs = ({ children, tabBar, screenOptions }: TabsMockProps) => {
    const screens = React.Children.toArray(children) as React.ReactElement<{
      name: string;
      options?: Record<string, unknown>;
    }>[];
    tabsHarness.screenOptions = screenOptions;
    tabsHarness.screenNames = screens.map((screen) => screen.props.name);
    const routes = screens.map((screen) => ({ key: `${screen.props.name}-key`, name: screen.props.name }));
    const descriptors = Object.fromEntries(
      screens.map((screen) => [`${screen.props.name}-key`, { options: { ...screenOptions, ...screen.props.options } }]),
    );
    return <>{tabBar?.({
      state: { index: tabsHarness.focusedIndex, routes },
      descriptors,
      navigation: tabsHarness.navigation,
      insets: { top: 0, bottom: 0, left: 0, right: 0 },
    })}</>;
  };
  Tabs.Screen = Screen;
  return { Tabs };
}
