/** Called with the new value and a key naming the gesture, so one drag undoes as one step. */
export type OnChange = (value: number, gesture: string) => void;

let gestures = 0;
export const newGesture = () => `gesture${++gestures}`;
