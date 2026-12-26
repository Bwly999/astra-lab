import { meters } from "../shared/units";

export function correction(wind: number): number {
  return meters(Math.max(-12, Math.min(12, wind * 0.6)));
}
