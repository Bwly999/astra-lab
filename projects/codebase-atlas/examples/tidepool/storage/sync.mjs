import { recall } from "./cache.js";
import { writeFile } from "node:fs/promises";

export async function snapshot(time, destination) {
  const current = recall(time);
  if (current) await writeFile(destination, JSON.stringify(current));
}
