import { useEffect, useMemo, useRef, useState } from "react";
import { addExpense, deleteExpense, updateExpense } from "../services/api";
import { categoryIcon } from "../lib/categories";
import { dateInputValue, timestampFromDateInput } from "../lib/period";
import { money } from "../lib/format";
import Icon from "./Icons";
import { CategoryTile, Sheet, parseAmount, sanitizeAmountInput, useToast } from "./ui";

const LAST_KEY = "budgetics:lastBudget";
const DAY = 24 * 60 * 60 * 1000;

function suggestionsFor(category) {
  if (!category) return [];
  const counts = new Map();
  category.entries.forEach((e) => {
    const d = (e.description || "").trim();
    if (!d || d === "Expense" || d === "Unknown expense") return;
    counts.set(d, (counts.get(d) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([d]) => d);
}

export default function ExpenseSheet({ open, state: incoming, uid, categories, onClose, onDelete }) {
  const toast = useToast();
  const amountRef = useRef(null);
  const lastState = useRef(incoming);
  if (incoming) lastState.current = incoming; // keep content stable while the sheet animates out
  const state = incoming || lastState.current;
  const editing = state?.mode === "edit";
  const entry = editing ? state.entry : null;

  const [amount, setAmount] = useState("");
  const [budget, setBudget] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(dateInputValue(Date.now()));
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open || !incoming) return;
    setBusy(false);
    setTouched(false);
    if (state.mode === "edit") {
      setAmount(String(state.entry.amount));
      setBudget(state.entry.budget);
      setNote(state.entry.description === "Unknown expense" ? "" : state.entry.description);
      setDate(dateInputValue(state.entry.timestamp));
    } else {
      let last = "";
      try { last = localStorage.getItem(LAST_KEY) || ""; } catch {}
      const preferred = state.budget || last;
      setBudget(categories.some((c) => c.key === preferred) ? preferred : categories[0]?.key || "");
      setAmount("");
      setNote("");
      setDate(dateInputValue(Date.now()));
    }
  }, [open, incoming]); // eslint-disable-line react-hooks/exhaustive-deps

  const category = categories.find((c) => c.key === budget);
  const value = parseAmount(amount);
  const valid = Number.isFinite(value) && value > 0 && !!category;
  const suggestions = useMemo(() => suggestionsFor(category), [category]);

  // Live preview of what's left in the chosen budget after this expense.
  let after = null;
  if (category && Number.isFinite(value)) {
    const already = editing && entry.budget === category.key ? entry.amount : 0;
    after = category.left + already - value;
  }

  const today = dateInputValue(Date.now());
  const yesterday = dateInputValue(Date.now() - DAY);

  const submit = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (!valid || busy) return;
    setBusy(true);
    const description = note.trim() || "Expense";
    const timestamp =
      editing && date === dateInputValue(entry.timestamp) ? entry.timestamp : date === today ? Date.now() : timestampFromDateInput(date);
    try {
      if (editing) {
        await updateExpense(uid, { budget: entry.budget, key: entry.id, entry }, { budget, amount: value, description, timestamp });
        toast(entry.budget !== budget ? `Moved to ${category.title}` : "Expense updated");
      } else {
        const { key } = await addExpense(uid, { budget, amount: value, description, timestamp });
        try { localStorage.setItem(LAST_KEY, budget); } catch {}
        toast(`Added ${money(value)} to ${category.title}`, {
          action: { label: "Undo", icon: "undo", onClick: () => deleteExpense(uid, { budget, key, amount: value }) },
        });
      }
      onClose();
    } catch (err) {
      setBusy(false);
      toast("Couldn't save. Check your connection and try again.", { tone: "danger" });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? "Edit expense" : "Add expense"}
      size="md"
      footer={
        <>
          {editing && (
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => {
                onClose();
                onDelete(entry);
              }}
            >
              <Icon name="trash" size={16} /> Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="expense-form" className="btn primary" disabled={busy || (touched && !valid)}>
            {busy ? <span className="spinner sm" /> : <Icon name="check" size={16} strokeWidth={2.4} />}
            {editing ? "Save" : "Add expense"}
          </button>
        </>
      }
    >
      <form id="expense-form" className="expense-form" onSubmit={submit} noValidate>
        <label className={`amount-field ${touched && !(value > 0) ? "invalid" : ""}`} onClick={() => amountRef.current?.focus()}>
          <span className="amount-cur">$</span>
          <input
            ref={amountRef}
            data-autofocus
            className="amount-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            aria-label="Amount"
            value={amount}
            onChange={(e) => setAmount(sanitizeAmountInput(e.target.value))}
            style={{ width: `${Math.max(4, (amount || "0.00").length) + 0.5}ch` }}
          />
        </label>
        <div className={`after-line ${after !== null && after < 0 ? "is-over" : ""}`}>
          {category && after !== null ? (
            after < 0 ? (
              <>This puts {category.title} <strong>{money(-after)}</strong> over budget</>
            ) : (
              <><strong>{money(after)}</strong> left in {category.title} after this</>
            )
          ) : category ? (
            category.left < 0 ? (
              <>{category.title} is {money(-category.left)} over budget</>
            ) : (
              <>{money(category.left)} left in {category.title}</>
            )
          ) : (
            "Choose a budget"
          )}
        </div>

        <div className="field">
          <span className="field-label">Budget</span>
          <div className="cat-picker" role="radiogroup" aria-label="Budget">
            {categories.map((c) => (
              <button
                type="button"
                key={c.key}
                role="radio"
                aria-checked={budget === c.key}
                className={`cat-chip ${budget === c.key ? "on" : ""}`}
                style={{ "--c": c.color }}
                onClick={() => setBudget(c.key)}
              >
                <CategoryTile icon={categoryIcon(c.title)} color={c.color} size={26} />
                <span>{c.title}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="expense-note">Note</label>
          <input
            id="expense-note"
            className="input"
            placeholder="What was it for? (optional)"
            value={note}
            maxLength={80}
            onChange={(e) => setNote(e.target.value)}
            autoComplete="off"
          />
          {suggestions.length > 0 && (
            <div className="suggestions">
              {suggestions.map((s) => (
                <button type="button" key={s} className={`chip sm ${note === s ? "on" : ""}`} onClick={() => setNote(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <span className="field-label">Date</span>
          <div className="date-row">
            <div className="segmented">
              <button type="button" aria-pressed={date === today} className={date === today ? "active" : ""} onClick={() => setDate(today)}>
                Today
              </button>
              <button type="button" aria-pressed={date === yesterday} className={date === yesterday ? "active" : ""} onClick={() => setDate(yesterday)}>
                Yesterday
              </button>
            </div>
            <input
              type="date"
              className="input date-input"
              value={date}
              max={today}
              aria-label="Pick a date"
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </div>
        </div>
      </form>
    </Sheet>
  );
}
