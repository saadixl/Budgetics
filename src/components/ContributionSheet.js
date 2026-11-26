import { useEffect, useRef, useState } from "react";
import { addContribution, deleteContribution, restoreContribution, updateContribution } from "../services/plans";
import { dateInputValue, timestampFromDateInput } from "../lib/period";
import { money } from "../lib/format";
import { durationLabel } from "../lib/plans";
import Icon from "./Icons";
import { Sheet, parseAmount, sanitizeAmountInput, useToast } from "./ui";

// Add money to a plan (or take some out), or edit an existing deposit when `entry` is given.
export default function ContributionSheet({ open, uid, plan: incomingPlan, entry: incomingEntry, now, onClose }) {
  const toast = useToast();
  const lastPlan = useRef(incomingPlan);
  const lastEntry = useRef(incomingEntry);
  if (incomingPlan) lastPlan.current = incomingPlan;
  if (open) lastEntry.current = incomingEntry;
  const plan = incomingPlan || lastPlan.current;
  const entry = open ? incomingEntry : lastEntry.current;
  const editing = !!entry;

  const [amount, setAmount] = useState("");
  const [withdraw, setWithdraw] = useState(false);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(dateInputValue(Date.now()));
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setTouched(false);
    if (incomingEntry) {
      setAmount(String(Math.abs(incomingEntry.amount)));
      setWithdraw(incomingEntry.amount < 0);
      setNote(incomingEntry.note || "");
      setDate(dateInputValue(incomingEntry.timestamp));
    } else {
      setAmount("");
      setWithdraw(false);
      setNote("");
      setDate(dateInputValue(Date.now()));
    }
  }, [open, incomingEntry]);

  if (!plan) return null;
  const value = parseAmount(amount);
  const valid = Number.isFinite(value) && value > 0;
  const signed = valid ? (withdraw ? -value : value) : 0;
  const delta = signed - (editing ? entry.amount : 0);
  const afterSaved = plan.saved + delta;
  const afterLeft = Math.max(0, plan.target - afterSaved);
  const afterNeeded = plan.monthsLeft > 0 ? afterLeft / Math.max(1, plan.monthsLeft) : afterLeft;
  const today = dateInputValue(Date.now());

  const submit = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (!valid || busy) return;
    setBusy(true);
    const timestamp =
      editing && date === dateInputValue(entry.timestamp) ? entry.timestamp : date === today ? Date.now() : timestampFromDateInput(date);
    try {
      if (editing) {
        await updateContribution(uid, plan.id, entry, { amount: signed, note, timestamp });
        toast("Deposit updated");
      } else {
        const key = await addContribution(uid, plan.id, { amount: signed, note, timestamp });
        const reached = afterSaved >= plan.target && plan.saved < plan.target;
        toast(reached ? `Goal reached for ${plan.title}!` : `${withdraw ? "Took" : "Added"} ${money(value)} ${withdraw ? "from" : "to"} ${plan.title}`, {
          action: {
            label: "Undo",
            icon: "undo",
            onClick: () => deleteContribution(uid, plan.id, { id: key, amount: signed }),
          },
        });
      }
      onClose();
    } catch {
      setBusy(false);
      toast("Couldn't save. Check your connection and try again.", { tone: "danger" });
    }
  };

  const remove = async () => {
    onClose();
    await deleteContribution(uid, plan.id, entry);
    const { id, ...rest } = entry;
    toast(`Removed ${money(Math.abs(entry.amount))} from ${plan.title}`, {
      action: { label: "Undo", icon: "undo", onClick: () => restoreContribution(uid, plan.id, { id, ...rest }) },
    });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? "Edit deposit" : withdraw ? `Take money out` : `Add to ${plan.title}`}
      size="md"
      footer={
        <>
          {editing && (
            <button type="button" className="btn ghost danger" onClick={remove}>
              <Icon name="trash" size={16} /> Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="contribution-form" className="btn primary" disabled={busy || (touched && !valid)}>
            {busy ? <span className="spinner sm" /> : <Icon name="check" size={16} strokeWidth={2.4} />}
            {editing ? "Save" : withdraw ? "Take out" : "Add money"}
          </button>
        </>
      }
    >
      <form id="contribution-form" className="expense-form" onSubmit={submit} noValidate>
        <div className="segmented center">
          <button type="button" className={!withdraw ? "active" : ""} aria-pressed={!withdraw} onClick={() => setWithdraw(false)}>
            <Icon name="plus" size={14} strokeWidth={2.4} /> Deposit
          </button>
          <button type="button" className={withdraw ? "active" : ""} aria-pressed={withdraw} onClick={() => setWithdraw(true)}>
            <Icon name="minus" size={14} strokeWidth={2.4} /> Withdraw
          </button>
        </div>
        <label className={`amount-field ${touched && !valid ? "invalid" : ""}`}>
          <span className="amount-cur">{withdraw ? "−$" : "$"}</span>
          <input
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
        <div className="after-line">
          {valid ? (
            afterLeft <= 0 ? (
              <>This <strong>reaches your goal</strong> of {money(plan.target)}</>
            ) : (
              <>
                <strong>{money(afterLeft)}</strong> left after this
                {!plan.done && plan.monthsLeft > 0 && <> · {money(afterNeeded)}/month for {durationLabel(plan.deadline - now)}</>}
              </>
            )
          ) : (
            <>{money(plan.left)} left · you need {money(plan.neededPerMonth)} a month</>
          )}
        </div>

        {!editing && !withdraw && plan.neededPerMonth > 0 && (
          <div className="suggestions center">
            {[plan.neededPerMonth, plan.avgPerMonth].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v, i) => (
              <button type="button" key={i} className="chip sm" onClick={() => setAmount(String(Math.ceil(v)))}>
                {i === 0 ? "Monthly need" : "Your average"} · {money(Math.ceil(v), { decimals: false })}
              </button>
            ))}
            {plan.left > 0 && (
              <button type="button" className="chip sm" onClick={() => setAmount(String(Math.round(plan.left * 100) / 100))}>
                Finish it · {money(plan.left)}
              </button>
            )}
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="contribution-note">Note</label>
          <input id="contribution-note" className="input" placeholder={withdraw ? "Why? (optional)" : "e.g. November salary (optional)"}
            value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="contribution-date">Date</label>
          <input id="contribution-date" type="date" className="input date-input" value={date} max={today}
            onChange={(e) => e.target.value && setDate(e.target.value)} />
        </div>
      </form>
    </Sheet>
  );
}
