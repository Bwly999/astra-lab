import { meters } from "../shared/units";
import { remember } from "../storage/cache.js";
import type { Projection, Reading } from "../shared/types";
import { correction } from "./adjust";
import { drift } from "./currents";

export function forecast(reading: Reading): Projection {
  const { time, heightCm, wind } = reading;
  const height = meters(heightCm) + correction(wind) + drift(wind);
  const point = { time, height };
  remember(time, point);
  return point;
}
