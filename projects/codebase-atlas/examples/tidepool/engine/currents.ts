import { waveGain } from "./swell";

export function clamp(value: number): number {
  return Math.min(1, Math.max(-1, value));
}

export function drift(wind: number): number {
  return clamp(wind / 25) * waveGain(wind);
}
