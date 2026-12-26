export function minute(iso) {
  return Math.floor(Date.parse(iso) / 60000);
}
