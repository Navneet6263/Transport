/** Stored form: letters and digits only, upper case ("DD03U9493"). */
export function normaliseVehicle(value: string): string {
  return value.replace(/[\s/.-]+/g, '').toUpperCase();
}

/**
 * Display form the client asked for: "DD/03/U/9493" (state / RTO / series / number).
 * Numbers that don't follow the usual pattern (e.g. BH series) are returned unchanged.
 */
export function formatVehicle(value: string): string {
  const v = normaliseVehicle(value);
  const m = /^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/.exec(v);
  return m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join('/') : v;
}
