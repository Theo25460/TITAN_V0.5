/* Le doigt sur la carte (components/DrawMap.tsx), rejoué par les essais : un toucher, un glissement, deux doigts. */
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
type Finger = [x: number, y: number];
/** One event of a gesture whose fingers all started at the same place: the first finger is the one that took the map. */
const event = (start: Finger, fingers: Finger[], t: number) => ({
  nativeEvent: { touches: fingers.map(([pageX, pageY]) => ({ pageX, pageY })), changedTouches: [{}], locationX: start[0], locationY: start[1] },
  touchHistory: { touchBank: fingers.map(([x, y]) => ({ touchActive: true, startPageX: start[0], startPageY: start[1], startTimeStamp: 0, currentPageX: x, currentPageY: y, currentTimeStamp: t, previousPageX: start[0], previousPageY: start[1], previousTimeStamp: 0 })), numberActiveTouches: fingers.length, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t },
});
/** A gesture where a second finger may come and go: each step says where the fingers are. The number of fingers grows: the phone says so first. */
export const fingers = (start: Finger, steps: Finger[][]) => {
  act(() => { surface().props.onResponderGrant(event(start, [start], 0)); });
  let down = 1;
  steps.forEach((now, i) => {
    const e = event(start, now, (i + 1) * 16), p = surface().props;
    act(() => (now.length > down ? p.onResponderStart : now.length < down ? p.onResponderEnd : p.onResponderMove)(e));
    down = now.length;
  });
  act(() => { surface().props.onResponderRelease(event(start, [], (steps.length + 1) * 16)); });
};
