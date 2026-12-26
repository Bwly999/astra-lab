import { forecast } from "../engine/forecast";
import { formatHeight } from "./format";
import type { Reading } from "../shared/types";

export const highWater = (reading: Reading) => {
  const point = forecast(reading);
  return point.height > 2 ? formatHeight(point.height) : null;
};
