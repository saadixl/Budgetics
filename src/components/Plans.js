import { categoryIcon } from "../lib/categories";
import { money } from "../lib/format";
import { durationLabel, formatMonthYear } from "../lib/plans";
import Icon from "./Icons";
import { CategoryTile, Money, Progress } from "./ui";

// Cents only matter for small amounts; $81,450 reads better than $81,450.00 in a tight cell.
const short$ = (v) => money(v, { decimals: Math.abs(v) < 1000 });

export const PLAN_IDEAS = [
  { title: "House down payment", target: 100000, years: 5 },
  { title: "Emergency fund", target: 15000, years: 1 },
  { title: "New car", target: 30000, years: 3 },
  { title: "Hajj", target: 12000, years: 2 },
  { title: "Wedding", target: 25000, years: 2 },
];

export default function Plans({ data, now, onOpen, onCreate, onContribute }) {
  const { plans, totals } = data;

  if (!plans.length) {
    return (
      <div className="page">
        <div className="card plans-empty">
          <div className="onboarding-icon"><Icon name="target" size={26} /></div>
          <h1>Plan for something big</h1>
          <p className="muted">
            Set a goal and a date. Add money as you save, and Budgetics shows what's left, how much you need to put
            aside each month, and whether your pace gets you there in time.
          </p>
          <div className="idea-chips">
            {PLAN_IDEAS.map((idea) => (
              <button key={idea.title} className="idea-chip" onClick={() => onCreate(idea)}>
                <CategoryTile icon={categoryIcon(idea.title)} color="var(--accent)" size={26} />
                {idea.title}
              </button>
            ))}
          </div>
          <button className="btn primary lg" onClick={() => onCreate()}>
            <Icon name="plus" size={17} strokeWidth={2.4} /> Create a plan
          </button>
        </div>
      </div>
    );
  }

  const behind = plans.filter((p) => p.status.tone === "warn" || p.status.tone === "over");
  const short = behind.reduce((s, p) => s + Math.max(0, p.neededPerMonth - p.avgPerMonth), 0);
  return (
    <div className="page">
      <section className="card plans-hero">
        <div>
          <p className="eyebrow">All plans</p>
          <div className="hero-label">Saved so far</div>
          <div className="hero-figure"><Money value={totals.saved} /></div>
          <div className="hero-sub">
            <span>of <strong>{money(totals.target)}</strong> across {plans.length} plan{plans.length === 1 ? "" : "s"}</span>
          </div>
          <div className="hero-progress">
            <Progress ratio={totals.target ? totals.saved / totals.target : 0} thick />
          </div>
        </div>
        <div className="plans-hero-side">
          <div className="stat accent">
            <div className="stat-label">Needed each month</div>
            <div className="stat-value">{money(totals.neededPerMonth)}</div>
          </div>
          <div className="stat" data-tone={behind.length ? "warn" : undefined}>
            <div className="stat-label">Your monthly average</div>
            <div className="stat-value">{money(totals.avgPerMonth)}</div>
          </div>
          <p className="plans-hero-note">
            {totals.activeCount === 0
              ? "Every plan has reached its goal."
              : behind.length === 0
                ? "Every active plan is on pace at your current average."
                : behind.length === 1
                  ? `${behind[0].title} is behind. About ${money(short, { decimals: false })} more a month puts it back on schedule.`
                  : `${behind.length} plans are behind. About ${money(short, { decimals: false })} more a month puts them back on schedule.`}
          </p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Plans</h2>
          <span className="section-meta">{totals.activeCount} active</span>
          <span className="spacer" />
          <button className="btn sm ghost" onClick={() => onCreate()}>
            <Icon name="plus" size={15} strokeWidth={2.2} /> New plan
          </button>
        </div>
        <div className="plan-grid">
          {plans.map((p) => (
            <PlanCard key={p.id} plan={p} now={now} onOpen={() => onOpen(p.id)} onContribute={() => onContribute(p.id)} />
          ))}
        </div>
      </section>
    </div>
  );
}

function PlanCard({ plan: p, now, onOpen, onContribute }) {
  return (
    <div className="plan-card card" data-tone={p.status.tone}>
      <button className="cat-card-hit" onClick={onOpen} aria-label={`Open ${p.title}`} />
      <div className="cat-card-top">
        <CategoryTile icon={categoryIcon(p.title)} color={p.color} size={42} />
        <div className="cat-card-name">
          <div className="cat-card-title">{p.title}</div>
          <div className="plan-when">
            by {formatMonthYear(p.deadline)} · {p.done ? "done" : durationLabel(p.deadline - now)}
          </div>
        </div>
        <span className="pace-pill" data-tone={p.status.tone}>{p.status.label}</span>
      </div>

      <div className="plan-figure">
        <Money value={p.saved} />
        <span className="plan-of">of {money(p.target, { decimals: p.target % 1 !== 0 })}</span>
        <span className="plan-pct">{Math.round(p.ratio * 100)}%</span>
      </div>
      <Progress ratio={p.ratio} tone={p.status.tone === "over" ? "over" : p.status.tone === "warn" ? "warn" : "good"}
        marker={p.done ? undefined : p.timeRatio} thick />

      <div className="plan-metrics">
        <div>
          <span>Needed/mo</span>
          <strong>{p.done ? "—" : short$(p.neededPerMonth)}</strong>
        </div>
        <div>
          <span>Average/mo</span>
          <strong data-tone={!p.done && p.status.tone === "warn" ? "warn" : undefined}>{short$(p.avgPerMonth)}</strong>
        </div>
        <div>
          <span>Left</span>
          <strong>{short$(p.left)}</strong>
        </div>
      </div>

      {!p.done && (
        <button className="btn sm plan-add" onClick={onContribute}>
          <Icon name="plus" size={15} strokeWidth={2.4} /> Add money
        </button>
      )}
    </div>
  );
}
