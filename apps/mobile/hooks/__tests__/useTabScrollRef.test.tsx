import React, { useLayoutEffect } from 'react';
import { act, render } from '@testing-library/react-native';
import { NavigationContext, NavigationRouteContext } from '@react-navigation/native';
import { tabScreenLayout, useTabScrollRef } from '../useTabScrollRef';

function List({ scrollToOffset }: { scrollToOffset: () => void }) {
  const register = useTabScrollRef();
  useLayoutEffect(() => {
    register?.({ scrollToOffset });
    return () => { register?.(null); };
  }, [register, scrollToOffset]);
  return null;
}

it('resets only a focused, unprevented tab and releases the listener on unmount', () => {
  jest.useFakeTimers();
  try {
    let press: (event: { defaultPrevented: boolean }) => void = () => {};
    let focused = false;
    const unsubscribe = jest.fn();
    const scroll = jest.fn();
    const nav = {
      getState: () => ({ type: 'tab' }),
      getParent: () => undefined,
      isFocused: () => focused,
      addListener: (name: string, cb: typeof press) => {
        if (name === 'tabPress') press = cb;
        return unsubscribe;
      },
    } as unknown as React.ContextType<typeof NavigationContext>;
    const view = render(
      <NavigationContext.Provider value={nav}>
        <NavigationRouteContext.Provider value={{ key: 'today', name: 'today' }}>
          {tabScreenLayout({ children: <List scrollToOffset={scroll} /> })}
        </NavigationRouteContext.Provider>
      </NavigationContext.Provider>,
    );
    const tap = (defaultPrevented: boolean) => act(() => {
      press({ defaultPrevented });
      jest.advanceTimersByTime(32);
    });
    tap(false);
    focused = true;
    tap(true);
    expect(scroll).not.toHaveBeenCalled();
    tap(false);
    expect(scroll).toHaveBeenCalledWith({ offset: 0, animated: true });
    view.unmount();
    expect(unsubscribe).toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});
