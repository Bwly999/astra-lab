import { createGame, step, OFFLINE_MAX, LAST } from '../src/engine.js';

// Every saved fixture is reached through real simulation calls.
const timeline = [createGame(57813)];
let finish;
function fill() {
  const state = structuredClone(timeline[0]);
  while (!state.won && state.time < OFFLINE_MAX) {
    const last = state.era;
    step(state);
    if (state.era !== last) timeline.push(structuredClone(state));
  }
  if (!state.won || timeline.length !== LAST + 1) throw Error('The baseline did not reach every era');
  finish = state;
}
export function atEra(n) {
  if (!finish) fill();
  if (!timeline[n]) throw RangeError(n);
  return structuredClone(timeline[n]);
}
export function atEnd() {
  if (!finish) fill();
  return structuredClone(finish);
}
export function seeded(seed = 314159) {
  let x = seed >>> 0;
  return n => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return Math.floor((x / 4294967296) * n);
  };
}
