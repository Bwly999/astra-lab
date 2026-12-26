import * as clock from "../shared/clock.js";

export const keyFor = time => "harbor:" + clock.minute(time);
