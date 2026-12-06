const SPA_TIMEZONE = "Asia/Ho_Chi_Minh";

export function spaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SPA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) return "";
  return `${year}-${month}-${day}`;
}

export function isPastSpaDate(value: string, today = spaToday()) {
  return Boolean(value) && value.slice(0, 10) < today;
}

function parseCalendarDate(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function formatCalendarDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addSpaDays(iso: string, days: number) {
  const date = parseCalendarDate(iso);
  date.setDate(date.getDate() + days);
  return formatCalendarDate(date);
}

export function startOfSpaWeek(iso: string) {
  const date = parseCalendarDate(iso);
  const weekday = date.getDay();
  const diff = weekday === 0 ? -6 : 1 - weekday;
  date.setDate(date.getDate() + diff);
  return formatCalendarDate(date);
}

export function spaWeekDates(weekStart: string) {
  return Array.from({ length: 7 }, (_, index) => addSpaDays(weekStart, index));
}
