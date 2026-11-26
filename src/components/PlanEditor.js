import { useEffect, useState } from "react";
import { createPlan, updatePlan } from "../services/plans";
import { categoryIcon } from "../lib/categories";
import { dateInputValue } from "../lib/period";
import { money } from "../lib/format";
import { MONTH_MS, durationLabel } from "../lib/plans";
import Icon from "./Icons";
import { CategoryTile, Sheet, parseAmount, sanitizeAmountInput, useToast } from "./ui";

const YEARS = [1, 2, 3, 5, 10];
const yearsFromNow = (y) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + y);
  return dateInputValue(d.getTime());
};
const endOfDay = (value) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59).getTime();
};

// Create a plan (optionally from an idea), or edit one when `plan` is given.
export default function PlanEditor({ open, uid, plan, idea, onClose, onCreated }) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [date, setDate] = useState(yearsFromNow(5));
  const [initial, setInitial] = useState("");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const editing = !!plan;

  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setTried(false);
    if (plan) {
      setTitle(plan.title);
      setTarget(String(plan.target));
      setDate(dateInputValue(plan.deadline));
    } else {
      setTitle(idea?.title || "");
      setTarget(idea ? String(idea.target) : "");
      setDate(yearsFromNow(idea?.years || 5));
      setInitial("");
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const targetVal = parseAmount(target);
  const initialVal = initial ? parseAmount(initial) : 0;
  const deadline = date ? endOfDay(date) : 0;
  const errors = {
    title: !title.trim() ? "Give it a name" : null,
    target: !(targetVal > 0) ? "Enter a goal amount" : null,
    date: !deadline || deadline <= Date.now() ? "Pick a date in the future" : null,
    initial: !Number.isFinite(initialVal) || initialVal < 0 ? "Enter a valid amount" : null,
  };
  const valid = !Object.values(errors).some(Boolean);

  const saved = editing ? plan.saved : initialVal || 0;
  const months = deadline > Date.now() ? (deadline - Date.now()) / MONTH_MS : 0;
  const perMonth = valid ? Math.max(0, targetVal - saved) / Math.max(1, months) : 0;

  const save = async (e) => {
    e?.preventDefault();
    setTried(true);
    if (!valid || busy) return;
    setBusy(true);
    try {
      if (editing) {
        await updatePlan(uid, plan, { title, target: targetVal, deadline });
        toast("Plan updated");
        onClose();
      } else {
        const id = await createPlan(uid, { title, target: targetVal, deadline, initial: initialVal });
        toast(`${title.trim()} plan created`);
        onCreated(id);
      }
    } catch {
      setBusy(false);
      toast("Couldn't save the plan. Try again.", { tone: "danger" });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="md"
      title={editing ? "Edit plan" : "New plan"}
      subtitle={editing ? null : "What are you saving for, how much, and by when?"}
      footer={
        <>
          <span className="spacer" />
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" type="submit" form="plan-form" disabled={busy || (tried && !valid)}>
            {busy && <span className="spinner sm" />}
            {editing ? "Save" : "Create plan"}
          </button>
        </>
      }
    >
      <form id="plan-form" className="plan-form" onSubmit={save} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="plan-title">Goal</label>
          <div className="title-row">
            <CategoryTile icon={categoryIcon(title)} color="var(--accent)" size={44} />
            <input id="plan-title" className="input lg" value={title} maxLength={48} placeholder="e.g. House down payment"
              onChange={(e) => setTitle(e.target.value)} data-autofocus={!idea || editing ? true : undefined} autoComplete="off" />
          </div>
          {tried && errors.title && <span className="field-error">{errors.title}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="plan-target">Amount needed</label>
          <div className="input lg money-input">
            <span>$</span>
            <input id="plan-target" aria-label="Amount needed" inputMode="decimal" placeholder="100,000" value={target}
              onChange={(e) => setTarget(sanitizeAmountInput(e.target.value))} data-autofocus={idea && !editing ? true : undefined} />
          </div>
          {tried && errors.target && <span className="field-error">{errors.target}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="plan-date">Target date</label>
          <div className="year-chips">
            {YEARS.map((y) => (
              <button type="button" key={y} className={`chip sm ${date === yearsFromNow(y) ? "on" : ""}`} onClick={() => setDate(yearsFromNow(y))}>
                {y} year{y === 1 ? "" : "s"}
              </button>
            ))}
          </div>
          <input id="plan-date" type="date" className="input date-input" value={date} min={dateInputValue(Date.now() + 86400000)}
            onChange={(e) => setDate(e.target.value)} />
          {tried && errors.date && <span className="field-error">{errors.date}</span>}
        </div>

        {!editing && (
          <div className="field">
            <label className="field-label" htmlFor="plan-initial">Already saved (optional)</label>
            <div className="input money-input">
              <span>$</span>
              <input id="plan-initial" aria-label="Already saved" inputMode="decimal" placeholder="0" value={initial}
                onChange={(e) => setInitial(sanitizeAmountInput(e.target.value))} />
            </div>
            <span className="field-hint">Counts towards the goal but not towards your monthly average.</span>
          </div>
        )}

        <div className={`plan-preview ${valid ? "" : "is-empty"}`}>
          <Icon name="calendar" size={18} />
          {valid ? (
            <span>
              Put aside <strong>{money(perMonth)}</strong> a month for {durationLabel(deadline - Date.now())} to reach{" "}
              {money(targetVal)}.
            </span>
          ) : (
            <span>Fill in the goal to see how much you need each month.</span>
          )}
        </div>
      </form>
    </Sheet>
  );
}
