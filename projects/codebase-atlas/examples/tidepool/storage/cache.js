import { keyFor } from "./keys.js";

const points = new Map();

export function remember(time, point) {
  points.set(keyFor(time), point);
}

export function recall(time) {
  return points.get(keyFor(time));
}
