/* Le doigt sur la carte (components/DrawMap.tsx), rejoué par les essais : un toucher, un glissement. */
import { act, screen } from "@testing-library/react-native";

const gesture = (x: number, y: number, dx = 0, dy = 0, t = 0) => ({
  nativeEvent: { touches: [{}], changedTouches: [{}], locationX: x, locationY: y },
  touchHistory: { touchBank: [{ touchActive: true, startPageX: x, startPageY: y, startTimeStamp: 0, currentPageX: x + dx, currentPageY: y + dy, currentTimeStamp: t, previousPageX: x, previousPageY: y, previousTimeStamp: 0 }], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t },
});
export const surface = () => screen.getByTestId("draw-map-surface");
/** True when the map takes the touch: the 24 dp of each side belong to the back gesture. */
export const touch = (x: number, y: number) => {
  if (!surface().props.onStartShouldSetResponder(gesture(x, y))) return false;
  act(() => { surface().props.onResponderGrant(gesture(x, y)); surface().props.onResponderRelease(gesture(x, y)); });
  return true;
};
export const drag = (x: number, y: number, steps: [number, number][]) => act(() => {
  surface().props.onResponderGrant(gesture(x, y));
  steps.forEach(([dx, dy], i) => surface().props.onResponderMove(gesture(x, y, dx, dy, (i + 1) * 16)));
  surface().props.onResponderRelease(gesture(x, y));
});
