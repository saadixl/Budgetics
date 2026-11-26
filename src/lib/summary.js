import { getPeriod, inPeriod, dayOfPeriod } from "./period";
import { categoryColor } from "./categories";

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

function paceOf({ budget, spent, dailyAvg, period }) {
  const left = budget - spent;
  if (budget <= 0 && spent <= 0) return { tone: "idle", label: "No budget" };
  if (left < 0) return { tone: "over", label: "Over budget" };
  if (dailyAvg <= 0) return { tone: "good", label: "On track" };
  const lastsDays = Math.floor(left / dailyAvg);
  if (lastsDays + 1 >= period.daysLeft) return { tone: "good", label: "On track", lastsDays };
  return { tone: "warn", label: lastsDays <= 0 ? "Runs out today" : `Runs out in ${lastsDays}d`, lastsDays };
}

function dailySeries(entries, period) {
  const days = new Array(period.totalDays).fill(0);
  entries.forEach((e) => {
    if (!inPeriod(e.timestamp, period)) return;
    const i = dayOfPeriod(e.timestamp, period);
    if (i >= 0 && i < days.length) days[i] += e.amount;
  });
  return days;
}

export function summarize(templates, instances, now = new Date()) {
  const period = getPeriod(now);
  const categories = templates.map((tpl, index) => {
    const inst = instances[tpl.key] || {};
    const budget = inst.budget !== undefined ? num(inst.budget) : tpl.budget;
    const history = inst.history || {};
    const adjust = num(inst.adjust);
    const spent = Object.values(history).reduce((s, e) => s + num(e.amount), 0) + adjust;
    const entries = Object.keys(history)
      .map((id) => ({
        id,
        budget: tpl.key,
        amount: num(history[id].amount),
        description: history[id].description || "Expense",
        timestamp: history[id].timestamp || 0,
      }))
      .sort((a, b) => b.timestamp - a.timestamp);
    const periodSpend = entries.filter((e) => inPeriod(e.timestamp, period)).reduce((s, e) => s + e.amount, 0);
    const dailyAvg = periodSpend / period.dayIndex;
    const left = budget - spent;
    return {
      ...tpl,
      index,
      color: categoryColor(index),
      budget,
      templateBudget: tpl.budget,
      adjust,
      spent,
      left,
      ratio: budget > 0 ? spent / budget : spent > 0 ? 1 : 0,
      entries,
      dailyAvg,
      safePerDay: Math.max(0, left) / period.daysLeft,
      pace: paceOf({ budget, spent, dailyAvg, period }),
      daily: dailySeries(entries, period),
    };
  });

  const budget = categories.reduce((s, c) => s + c.budget, 0);
  const spent = categories.reduce((s, c) => s + c.spent, 0);
  const entries = categories.flatMap((c) => c.entries).sort((a, b) => b.timestamp - a.timestamp);
  const periodSpend = entries.filter((e) => inPeriod(e.timestamp, period)).reduce((s, e) => s + e.amount, 0);
  const dailyAvg = periodSpend / period.dayIndex;
  const left = budget - spent;

  return {
    period,
    categories,
    entries,
    totals: {
      budget,
      spent,
      left,
      ratio: budget > 0 ? spent / budget : 0,
      dailyAvg,
      safePerDay: Math.max(0, left) / period.daysLeft,
      pace: paceOf({ budget, spent, dailyAvg, period }),
      daily: dailySeries(entries, period),
      overCount: categories.filter((c) => c.left < 0).length,
    },
  };
}
