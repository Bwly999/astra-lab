import { CM_PER_METER } from "./constants";

export function meters(centimeters: number): number {
  return Math.round(centimeters * 10) / (10 * CM_PER_METER);
}
