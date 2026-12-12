import React from 'react';
import { Animated, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SoftPressable } from '../SoftPressable';

let mockReduce = false;
jest.mock('@/hooks/useA11y', () => ({ useReduceMotion: () => mockReduce }));

afterEach(() => { jest.restoreAllMocks(); mockReduce = false; });

it.each([true, false])('respects reduced motion (%s) without dropping the action', reduce => {
  mockReduce = reduce;
  const timing = jest.spyOn(Animated, 'timing');
  const action = jest.fn();
  const view = render(<SoftPressable accessibilityRole="button" onPress={action}><Text>Open</Text></SoftPressable>);
  const button = view.getByRole('button');
  fireEvent(button, 'pressIn');
  fireEvent(button, 'pressOut');
  fireEvent.press(button);
  expect(action).toHaveBeenCalledTimes(1);
  if (reduce) expect(timing).not.toHaveBeenCalled();
  else expect(timing.mock.calls.map(([, config]) => config.toValue)).toEqual([0.965, 1]);
});
