const AppError = require("./appError");

const TIMEZONE = "Asia/Ho_Chi_Minh";
const PRESETS = new Set([
  "today",
  "yesterday",
  "last7",
  "thisWeek",
  "thisMonth",
  "lastMonth",
  "thisYear",
  "custom",
]);

function spaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function isDateOnly(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function addDays(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${nextMonth}-${nextDay}`;
}

function startOfWeek(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  const diff = weekday === 0 ? -6 : 1 - weekday;
  return addDays(iso, diff);
}

function startOfMonth(iso) {
  return `${iso.slice(0, 7)}-01`;
}

function endOfMonth(iso) {
  const [year, month] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${iso.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}

function resolvePreset(query = {}, now = new Date()) {
  const preset = PRESETS.has(query.preset) ? query.preset : "thisMonth";
  const today = spaToday(now);

  if (preset === "today") return { preset, from: today, to: today };
  if (preset === "yesterday") {
    const day = addDays(today, -1);
    return { preset, from: day, to: day };
  }
  if (preset === "last7") return { preset, from: addDays(today, -6), to: today };
  if (preset === "thisWeek") {
    const from = startOfWeek(today);
    return { preset, from, to: addDays(from, 6) };
  }
  if (preset === "lastMonth") {
    const lastDay = addDays(startOfMonth(today), -1);
    return { preset, from: startOfMonth(lastDay), to: lastDay };
  }
  if (preset === "thisYear") {
    const year = today.slice(0, 4);
    return { preset, from: `${year}-01-01`, to: `${year}-12-31` };
  }
  if (preset === "custom") {
    const from = String(query.from || "");
    const to = String(query.to || "");
    if (!isDateOnly(from) || !isDateOnly(to) || from > to) {
      throw new AppError("Khoảng thời gian không hợp lệ", 400);
    }
    return { preset, from, to };
  }

  return { preset: "thisMonth", from: startOfMonth(today), to: endOfMonth(today) };
}

function rangeBounds(range) {
  return {
    ...range,
    start: new Date(`${range.from}T00:00:00.000+07:00`),
    end: new Date(`${range.to}T23:59:59.999+07:00`),
    bookingFrom: new Date(`${range.from}T00:00:00.000Z`),
    bookingTo: new Date(`${range.to}T00:00:00.000Z`),
  };
}

function spaDateKey(value) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function eachDate(from, to) {
  const days = [];
  let cursor = from;
  while (cursor <= to) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

module.exports = {
  PRESETS,
  spaToday,
  isDateOnly,
  addDays,
  startOfWeek,
  resolvePreset,
  rangeBounds,
  spaDateKey,
  eachDate,
};
