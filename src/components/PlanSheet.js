import { useRef } from "react";
import { categoryIcon } from "../lib/categories";
import { money } from "../lib/format";
import { dayLabel, timeLabel } from "../lib/period";
import { durationLabel, formatMonthYear } from "../lib/plans";
import Icon from "./Icons";
import SavingsChart from "./SavingsChart";
import { CategoryTile, Menu, MenuItem, Money, Progress, Sheet } from "./ui";

export default function PlanSheet({ open, plan: incoming, now, onClose, onContribute, onEdit, onDelete, onSelectEntry }) {
  const last = useRef(incoming);
  if (incoming) last.current = incoming;
  const p = incoming || last.current;
  if (!p) return null;

  const projection = p.done
    ? "Goal reached. Well done."
    : p.projectedDate
      ? p.projectedDate <= p.deadline
        ? `At your average you'll get there around ${formatMonthYear(p.projectedDate)}, ${durationLabel(p.deadline - p.projectedDate)} early.`
        : `At your average you'll get there around ${formatMonthYear(p.projectedDate)}, ${durationLabel(p.projectedDate - p.deadline)} late.`
      : "Add money to see when you'll reach your goal.";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      labelledBy="plan-sheet-title"
      title={
        <span className="cat-sheet-title">
          <CategoryTile icon={categoryIcon(p.title)} color={p.color} size={34} />
          <span id="plan-sheet-title">{p.title}</span>
        </span>
      }
      headerExtra={
        <Menu
          trigger={({ open: o, toggle }) => (
            <button className="btn icon ghost" onClick={toggle} aria-expanded={o} aria-label="Plan options">
              <Icon name="more" size={18} />
            </button>
          )}
        >
          <MenuItem icon="pencil" onClick={onEdit}>Edit plan</MenuItem>
          <MenuItem icon="trash" danger onClick={onDelete}>Delete plan</MenuItem>
        </Menu>
      }
      footer={
        <button className="btn primary block" onClick={onContribute}>
          <Icon name="plus" size={17} strokeWidth={2.4} /> Add money
        </button>
      }
    >
      <div className="cat-sheet-hero">
        <div className="hero-label">Saved</div>
        <div className="hero-figure md"><Money value={p.saved} /></div>
        <div className="hero-sub">
          <span>
            of <strong>{money(p.target)}</strong> · {Math.round(p.ratio * 100)}% · by {formatMonthYear(p.deadline)}
          </span>
          <span className="pace-pill" data-tone={p.status.tone}>{p.status.label}</span>
        </div>
        <Progress ratio={p.ratio} tone={p.status.tone === "over" ? "over" : p.status.tone === "warn" ? "warn" : "good"}
          marker={p.done ? undefined : p.timeRatio} thick />
        <div className="hero-progress-legend">
          <span>{money(p.left)} left</span>
          <span>{p.done ? "Complete" : `${durationLabel(p.deadline - now)} to go`}</span>
        </div>
      </div>

      <div className="stats stats-2">
        <div className="stat accent">
          <div className="stat-label">Needed each month</div>
          <div className="stat-value">{p.done ? "—" : money(p.neededPerMonth)}</div>
        </div>
        <div className="stat" data-tone={p.status.tone === "warn" ? "warn" : undefined}>
          <div className="stat-label">Your monthly average</div>
          <div className="stat-value">{money(p.avgPerMonth)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Left to save</div>
          <div className="stat-value">{money(p.left)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Projected finish</div>
          <div className="stat-value">{p.done ? "Done" : p.projectedDate ? formatMonthYear(p.projectedDate) : "—"}</div>
        </div>
      </div>
      <p className="projection">{projection}</p>

      <div className="card inset-card">
        <div className="hero-chart-head">
          <span className="card-title">Progress over time</span>
          <span className="card-meta">started {formatMonthYear(p.start)}</span>
        </div>
        <SavingsChart plan={p} now={now} height={170} />
      </div>

      <div className="section-head tight">
        <h2>Deposits</h2>
        <span className="section-meta">{p.contributions.length || ""}</span>
      </div>
      {p.contributions.length === 0 ? (
        <div className="empty">
          <div className="empty-icon"><Icon name="piggy" size={22} /></div>
          <h3>No deposits yet</h3>
          <p>Each time you put money towards {p.title.toLowerCase()}, add it here.</p>
        </div>
      ) : (
        <div className="group card">
          {p.contributions.map((c) => (
            <button key={c.id} className="tx-row" onClick={() => onSelectEntry(c)}>
              <span className="cat-tile" style={{ "--c": c.amount < 0 ? "var(--over)" : p.color, width: 36, height: 36 }}>
                <Icon name={c.amount < 0 ? "minus" : c.initial ? "flag" : "plus"} size={17} strokeWidth={2.1} />
              </span>
              <span className="tx-main">
                <span className="tx-name">{c.note || (c.amount < 0 ? "Withdrawal" : "Deposit")}</span>
                <span className="tx-meta">{dayLabel(c.timestamp)} · {timeLabel(c.timestamp)}</span>
              </span>
              <span className={`tx-amount ${c.amount >= 0 ? "pos" : ""}`}>
                {c.amount >= 0 ? "+" : "−"}{money(Math.abs(c.amount))}
              </span>
              <Icon name="chevronRight" size={16} className="tx-chev" />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
