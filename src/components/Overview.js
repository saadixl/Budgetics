import { money, plural } from "../lib/format";
import { periodLabel } from "../lib/period";
import { Money, PacePill, Progress } from "./ui";
import SpendChart from "./SpendChart";

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function Overview({ data, firstName }) {
  const { totals, period } = data;
  const over = totals.left < 0;
  const projected = totals.spent + totals.dailyAvg * Math.max(0, period.daysLeft - 1);

  return (
    <section className="hero card">
      <div className="hero-main">
        <p className="eyebrow">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
          <span className="eyebrow-sep">·</span>
          {periodLabel(period)}
        </p>
        <div className="hero-label">{over ? "Over budget by" : "Left to spend"}</div>
        <div className={`hero-figure ${over ? "is-over" : ""}`}>
          <Money value={Math.abs(totals.left)} />
        </div>
        <div className="hero-sub">
          <span>
            of <strong>{money(totals.budget)}</strong> budgeted
          </span>
          <PacePill pace={totals.pace} />
        </div>

        <div className="hero-progress">
          <Progress ratio={totals.ratio} tone={totals.pace.tone} marker={period.elapsedRatio} thick />
          <div className="hero-progress-legend">
            <span>
              <strong>{money(totals.spent)}</strong> spent · {Math.round(totals.ratio * 100)}%
            </span>
            <span>
              Day {period.dayIndex} of {period.totalDays}
            </span>
          </div>
        </div>

        <div className="stats">
          <Stat label="Safe per day" value={money(totals.safePerDay)} accent />
          <Stat label="Daily average" value={money(totals.dailyAvg)} />
          <Stat label="Days left" value={plural(period.daysLeft, "day")} />
          <Stat
            label="Projected spend"
            value={money(projected)}
            tone={projected > totals.budget ? "warn" : undefined}
          />
        </div>
      </div>

      <div className="hero-chart">
        <div className="hero-chart-head">
          <span className="card-title">Daily spending</span>
          <span className="card-meta">avg {money(totals.dailyAvg)}</span>
        </div>
        <SpendChart daily={totals.daily} period={period} average={totals.dailyAvg} height={168} />
      </div>
    </section>
  );
}

function Stat({ label, value, accent, tone }) {
  return (
    <div className={`stat ${accent ? "accent" : ""}`} data-tone={tone}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  );
}
