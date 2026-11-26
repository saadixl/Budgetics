// Budgets run on a pay cycle: the 28th of one month to the 27th of the next.
export const PERIOD_START_DAY = 28;
const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function getPeriod(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const start = now.getDate() >= PERIOD_START_DAY
    ? new Date(y, m, PERIOD_START_DAY)
    : new Date(y, m - 1, PERIOD_START_DAY);
  const nextStart = new Date(start.getFullYear(), start.getMonth() + 1, PERIOD_START_DAY);
  const end = new Date(nextStart.getTime() - 1);
  const totalDays = Math.round((nextStart - start) / DAY);
  const dayIndex = Math.min(totalDays, Math.floor((startOfDay(now) - start) / DAY) + 1); // 1-based, today included
  return {
    start,
    end,
    totalDays,
    dayIndex,
    daysLeft: totalDays - dayIndex + 1, // today included
    elapsedRatio: dayIndex / totalDays,
  };
}

export function inPeriod(timestamp, period) {
  return timestamp >= period.start.getTime() && timestamp <= period.end.getTime();
}

export function dayOfPeriod(timestamp, period) {
  return Math.floor((startOfDay(new Date(timestamp)) - period.start) / DAY);
}

const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
export function periodLabel(period) {
  return `${short.format(period.start)} – ${short.format(period.end)}`;
}

export function dayLabel(timestamp, now = new Date()) {
  const d = startOfDay(new Date(timestamp));
  const today = startOfDay(now);
  const diff = Math.round((today - d) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  const opts = { weekday: "short", day: "numeric", month: "short" };
  if (d.getFullYear() !== today.getFullYear()) opts.year = "numeric";
  return new Intl.DateTimeFormat("en-GB", opts).format(d);
}

export function timeLabel(timestamp) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
}

export function dateInputValue(timestamp) {
  const d = new Date(timestamp);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Keeps the current time of day on the chosen calendar date.
export function timestampFromDateInput(value) {
  const [y, m, d] = value.split("-").map(Number);
  const now = new Date();
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).getTime();
}
