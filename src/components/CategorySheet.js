import { useEffect, useRef, useState } from "react";
import { setBudgetAmount, setSpent } from "../services/api";
import { categoryIcon } from "../lib/categories";
import { money } from "../lib/format";
import Icon from "./Icons";
import Activity from "./Activity";
import SpendChart from "./SpendChart";
import { CategoryTile, Money, PacePill, Progress, Sheet, parseAmount, sanitizeAmountInput, useToast } from "./ui";

export default function CategorySheet({ open, category: incoming, categories, period, now, uid, onClose, onAdd, onSelectEntry }) {
  const last = useRef(incoming);
  if (incoming) last.current = incoming;
  const c = incoming || last.current;
  const toast = useToast();
  if (!c) return null;
  const over = c.left < 0;

  const saveBudget = async (v) => {
    await setBudgetAmount(uid, c, v);
    toast(`${c.title} budget set to ${money(v)}`);
  };
  const saveSpent = async (v) => {
    await setSpent(uid, c, v);
    toast(`${c.title} spent adjusted to ${money(v)}`);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      labelledBy="category-sheet-title"
      title={
        <span className="cat-sheet-title">
          <CategoryTile icon={categoryIcon(c.title)} color={c.color} size={34} />
          <span id="category-sheet-title">{c.title}</span>
        </span>
      }
      footer={
        <button className="btn primary block" onClick={onAdd}>
          <Icon name="plus" size={17} strokeWidth={2.4} /> Add to {c.title}
        </button>
      }
    >
      <div className="cat-sheet-hero">
        <div className="hero-label">{over ? "Over budget by" : "Left to spend"}</div>
        <div className={`hero-figure md ${over ? "is-over" : ""}`}>
          <Money value={Math.abs(c.left)} />
        </div>
        <div className="hero-sub">
          <span>
            {money(c.spent)} of <strong>{money(c.budget)}</strong> · {Math.round(c.ratio * 100)}%
          </span>
          <PacePill pace={c.pace} />
        </div>
        <Progress ratio={c.ratio} tone={c.pace.tone} marker={period.elapsedRatio} thick />
      </div>

      <div className="stats stats-2">
        <EditableStat label="Budget" value={c.budget} onSave={saveBudget} hint="Also updates future periods" />
        <EditableStat label="Spent" value={c.spent} onSave={saveSpent} hint="Corrects the total without adding an expense" />
        <div className="stat accent">
          <div className="stat-label">Safe per day</div>
          <div className="stat-value">{money(c.safePerDay)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Daily average</div>
          <div className="stat-value">{money(c.dailyAvg)}</div>
        </div>
      </div>

      <div className="card inset-card">
        <div className="hero-chart-head">
          <span className="card-title">Daily spending</span>
          <span className="card-meta">avg {money(c.dailyAvg)}</span>
        </div>
        <SpendChart daily={c.daily} period={period} average={c.dailyAvg} height={140} color={c.color} />
      </div>

      <div className="section-head tight">
        <h2>History</h2>
        <span className="section-meta">{c.entries.length ? `${c.entries.length} expenses` : ""}</span>
      </div>
      <Activity
        entries={c.entries}
        categories={categories}
        now={now}
        limit={20}
        hideCategory
        onSelect={onSelectEntry}
        emptyText={`Nothing spent on ${c.title.toLowerCase()} yet this period.`}
      />
    </Sheet>
  );
}

function EditableStat({ label, value, onSave, hint }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing) {
      setText(String(Math.round(value * 100) / 100));
      setTimeout(() => inputRef.current?.select(), 10);
    }
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = async (e) => {
    e.preventDefault();
    const v = parseAmount(text);
    if (!Number.isFinite(v) || v < 0) return;
    if (v === value) return setEditing(false);
    setBusy(true);
    try {
      await onSave(v);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <form className="stat editing" onSubmit={commit}>
        <div className="stat-label">{label}</div>
        <div className="stat-edit">
          <span className="money-cur">$</span>
          <input
            ref={inputRef}
            className="stat-input"
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(sanitizeAmountInput(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setEditing(false);
              }
            }}
            aria-label={label}
          />
          <button type="submit" className="btn icon sm primary" disabled={busy} aria-label={`Save ${label}`}>
            <Icon name="check" size={15} strokeWidth={2.4} />
          </button>
          <button type="button" className="btn icon sm ghost" onClick={() => setEditing(false)} aria-label="Cancel">
            <Icon name="x" size={15} />
          </button>
        </div>
        {hint && <div className="stat-hint">{hint}</div>}
      </form>
    );
  }
  return (
    <button className="stat editable" onClick={() => setEditing(true)} title={`Edit ${label.toLowerCase()}`}>
      <div className="stat-label">
        {label} <Icon name="pencil" size={12} />
      </div>
      <div className="stat-value">{money(value)}</div>
    </button>
  );
}
