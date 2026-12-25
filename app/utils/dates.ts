import { parseDate } from "@internationalized/date";

export function getTodayCalendarDateIsoString() {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToCalendarDateIsoString(isoDate: string, days: number) {
  return parseDate(isoDate).add({ days }).toString();
}

export function getCalendarDateModelValueFromIsoString(isoDate: string) {
  return isoDate === "" ? null : parseDate(isoDate);
}

export function getDateObjectFromCalendarDateIsoString(isoDate: string | null | undefined) {
  if (isoDate == null || isoDate === "") {
    return null;
  }

  return new Date(`${isoDate}T00:00:00`);
}

export function getUtcMillisecondsFromCalendarDateIsoString(isoDate: string) {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(ms)) return Number.NaN;

  // Date.parse can turn 29 February 2025 into 1 March 2025.
  return getCalendarDateIsoStringFromUtcMilliseconds(ms) === isoDate ? ms : Number.NaN;
}

export function getCalendarDateIsoStringFromUtcMilliseconds(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function getCalendarDateIsoStringFromInputValue(value: unknown) {
  if (value == null || typeof value !== "object" || typeof value.toString !== "function") {
    return "";
  }

  const isoDate = value.toString();
  return /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : "";
}
