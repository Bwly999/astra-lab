import { formatHeight } from "./format";
import type { Projection } from "../shared/types";

export function Chart({ series }: { series: Projection[] }) {
  return <ol>
    {series.map(point => <li key={point.time}>{formatHeight(point.height)}</li>)}
  </ol>;
}
