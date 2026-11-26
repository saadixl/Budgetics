import { categoryColor } from "./categories";

export const MONTH_MS = 30.4375 * 24 * 60 * 60 * 1000;
const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export function monthsBetween(a, b) {
  return (b - a) / MONTH_MS;
}

// "4 years 11 months", "3 months", "12 days", "Due today"
export function durationLabel(ms) {
  if (ms <= 0) return "Due now";
  const days = Math.round(ms / (24 * 60 * 60 * 1000));
  if (days < 45) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.round(ms / MONTH_MS);
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts = [];
  if (y) parts.push(`${y} year${y === 1 ? "" : "s"}`);
  if (m) parts.push(`${m} month${m === 1 ? "" : "s"}`);
  return parts.join(" ");
}

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });
export const formatMonthYear = (ts) => monthYear.format(new Date(ts));

export function summarizePlan(plan, index, now = Date.now()) {
  const contributions = Object.keys(plan.contributions || {})
    .map((id) => ({ id, ...plan.contributions[id], amount: num(plan.contributions[id].amount) }))
    .sort((a, b) => b.timestamp - a.timestamp);
  const target = num(plan.target);
  const saved = num(plan.saved);
  const initial = contributions.filter((c) => c.initial).reduce((s, c) => s + c.amount, 0);
  const left = Math.max(0, target - saved);
  const start = plan.createdAt || now;
  const deadline = plan.deadline || now;
  const done = saved >= target && target > 0;
  const overdue = !done && now > deadline;

  const monthsLeft = Math.max(0, monthsBetween(now, deadline));
  // A plan younger than a month counts as one month, so the first deposit isn't "per 3 days".
  const monthsElapsed = Math.max(1, monthsBetween(start, now));
  const neededPerMonth = done ? 0 : monthsLeft > 0 ? left / Math.max(1, monthsLeft) : left;
  const avgPerMonth = Math.max(0, (saved - initial) / monthsElapsed);
  const monthsToFinish = avgPerMonth > 0 ? left / avgPerMonth : Infinity;
  const projectedDate = done ? now : Number.isFinite(monthsToFinish) ? now + monthsToFinish * MONTH_MS : null;

  let status;
  if (done) status = { tone: "good", label: "Goal reached" };
  else if (overdue) status = { tone: "over", label: "Past target date" };
  else if (contributions.filter((c) => !c.initial).length === 0) status = { tone: "idle", label: "Not started" };
  else if (avgPerMonth >= neededPerMonth * 0.98) status = { tone: "good", label: "On track" };
  else status = { tone: "warn", label: "Behind pace" };

  const totalSpan = Math.max(1, deadline - start);
  return {
    ...plan,
    index,
    color: categoryColor(index),
    target,
    saved,
    initial,
    left,
    ratio: target > 0 ? saved / target : 0,
    timeRatio: Math.min(1, Math.max(0, (now - start) / totalSpan)),
    start,
    deadline,
    done,
    overdue,
    monthsLeft,
    neededPerMonth,
    avgPerMonth,
    projectedDate,
    status,
    contributions,
  };
}

export function summarizePlans(plans, now = Date.now()) {
  const list = [...plans]
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .map((p, i) => summarizePlan(p, i, now));
  const active = list.filter((p) => !p.done);
  return {
    plans: list,
    totals: {
      saved: list.reduce((s, p) => s + p.saved, 0),
      target: list.reduce((s, p) => s + p.target, 0),
      neededPerMonth: active.reduce((s, p) => s + p.neededPerMonth, 0),
      avgPerMonth: active.reduce((s, p) => s + p.avgPerMonth, 0),
      activeCount: active.length,
    },
  };
}
