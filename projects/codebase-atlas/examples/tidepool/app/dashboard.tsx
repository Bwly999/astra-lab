import { forecast } from "../engine/forecast.js";
import { Chart } from "./chart.js";
import type { Reading } from "../shared/types.js";

export function Dashboard({ readings }: { readings: Reading[] }) {
  const series = readings.map(value => forecast(value));
  return <main>
    <h1>Harbor outlook</h1>
    <Chart series={series} />
  </main>;
}
