import { clamp } from "./currents";

export function waveGain(wind: number): number {
  return Math.abs(clamp(wind / 12)) * 0.14;
}
