/**
 * Rough IANA timezone for a North American masjid from its longitude and
 * postal-code country, so "busiest times" read in local time.
 * Good enough for weekday/hour charts; not for anything legal or billing.
 */
export function guessTimezone(lat: number, lng: number, postalCode: string): string {
  const canadian = /^[A-Za-z]/.test(postalCode.trim());
  if (lng > -67.5) return canadian ? "America/Halifax" : "America/New_York";
  if (lng > -87.5 || (lng > -90 && lat > 41)) return canadian ? "America/Toronto" : "America/New_York";
  if (lng > -102) return canadian ? "America/Winnipeg" : "America/Chicago";
  if (lng > -114) return canadian ? "America/Edmonton" : "America/Denver";
  return canadian ? "America/Vancouver" : "America/Los_Angeles";
}
