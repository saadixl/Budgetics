import { useEffect, useRef, useState } from "react";
import { SUGGESTED_BUDGETS, saveBudgets } from "../services/api";
import { categoryColor, categoryIcon } from "../lib/categories";
import { money } from "../lib/format";
import Icon from "./Icons";
import { CategoryTile, Sheet, parseAmount, sanitizeAmountInput, useToast } from "./ui";

let tempId = 0;
const newRow = (title = "", budget = "") => ({ id: `new-${++tempId}`, key: null, title, budget: String(budget), spent: 0 });
const QUICK_ADD = ["Rent", "Groceries", "Eating out", "Commute", "Bills", "Health", "Shopping", "Subscriptions", "Coffee", "Gifts", "Travel", "Fitness"];

// Edit budget names, amounts and order. Nothing is written until Save, so Cancel really cancels.
export default function BudgetEditor({ open, uid, categories, onClose }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [focusId, setFocusId] = useState(null);
  const listRef = useRef(null);
  const firstRun = categories.length === 0;

  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setTried(false);
    setRemoved([]);
    setRows(
      firstRun
        ? SUGGESTED_BUDGETS.map((s) => newRow(s.title, s.budget))
        : categories.map((c) => ({ id: c.key, key: c.key, title: c.title, budget: String(c.budget), spent: c.spent })),
    );
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus the name of a row that was just added.
  useEffect(() => {
    if (!focusId) return;
    const el = listRef.current?.querySelector(`[data-row="${focusId}"] .row-name`);
    if (el) {
      el.focus();
      el.select();
    }
    setFocusId(null);
  }, [focusId, rows]);

  const update = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (row) => {
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    if (row.key) setRemoved((k) => [...k, row]);
  };
  const restore = (row) => {
    setRemoved((k) => k.filter((r) => r.id !== row.id));
    setRows((rs) => [...rs, row]);
  };
  const addRow = (title = "") => {
    const row = newRow(title, "");
    setRows((rs) => [...rs, row]);
    setFocusId(row.id);
  };
  const moveTo = (id, index) =>
    setRows((rs) => {
      const from = rs.findIndex((r) => r.id === id);
      if (from === -1 || index === from || index < 0 || index >= rs.length) return rs;
      const next = [...rs];
      const [row] = next.splice(from, 1);
      next.splice(index, 0, row);
      return next;
    });

  // Pointer drag on the handle: the row follows the pointer's position among the others.
  const startDrag = (e, id) => {
    e.preventDefault();
    setDragId(id);
    const onMove = (ev) => {
      const els = [...listRef.current.querySelectorAll("[data-row]")];
      let index = els.length - 1;
      for (let i = 0; i < els.length; i++) {
        const r = els[i].getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) {
          index = i;
          break;
        }
      }
      moveTo(id, index);
    };
    const onUp = () => {
      setDragId(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const titles = rows.map((r) => r.title.trim().toLowerCase());
  const problems = rows.map((r, i) => {
    if (!r.title.trim()) return "Name this budget";
    if (titles.indexOf(r.title.trim().toLowerCase()) !== i) return "Another budget already has this name";
    const v = parseAmount(r.budget);
    if (!Number.isFinite(v) || v < 0) return "Enter an amount";
    return null;
  });
  const valid = rows.length > 0 && problems.every((p) => !p);
  const amounts = rows.map((r) => parseAmount(r.budget) || 0);
  const total = amounts.reduce((s, v) => s + v, 0);
  const totalSpent = rows.reduce((s, r) => s + (r.spent || 0), 0);
  const quick = QUICK_ADD.filter((t) => !titles.includes(t.toLowerCase())).slice(0, 5);

  const save = async () => {
    setTried(true);
    if (!valid) return;
    setBusy(true);
    try {
      await saveBudgets(
        uid,
        rows.map((r) => ({ key: r.key, title: r.title, budget: parseAmount(r.budget) })),
        removed.map((r) => r.key),
        categories,
      );
      toast(firstRun ? "Budgets created. You're all set." : "Budgets saved");
      onClose();
    } catch {
      setBusy(false);
      toast("Couldn't save budgets. Try again.", { tone: "danger" });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="md"
      title={firstRun ? "Create your budgets" : "Edit budgets"}
      subtitle={firstRun ? "Start from these suggestions; rename, change or remove any of them." : "Drag to reorder. Renaming keeps a budget's history."}
      footer={
        <>
          <span className="spacer" />
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy || (tried && !valid)}>
            {busy && <span className="spinner sm" />}
            {firstRun ? "Create budgets" : "Save changes"}
          </button>
        </>
      }
    >
      <div className="alloc">
        <div className="alloc-head">
          <div>
            <div className="alloc-label">Monthly total</div>
            <div className="alloc-total">{money(total)}</div>
          </div>
          {!firstRun && (
            <div className="alloc-spent">
              <span>Spent this period</span>
              <strong>{money(totalSpent)}</strong>
            </div>
          )}
        </div>
        <div className="seg-bar" aria-hidden="true">
          {rows.map((r, i) => (amounts[i] > 0 ? <span key={r.id} style={{ flexGrow: amounts[i], background: categoryColor(i) }} /> : null))}
        </div>
      </div>

      <div className="editor-list" ref={listRef}>
        {rows.map((r, i) => {
          const amount = amounts[i];
          const share = total > 0 ? Math.round((amount / total) * 100) : 0;
          const spentRatio = amount > 0 ? r.spent / amount : 0;
          return (
            <div
              key={r.id}
              data-row={r.id}
              className={`editor-row ${dragId === r.id ? "dragging" : ""} ${tried && problems[i] ? "invalid" : ""}`}
            >
              <button
                className="drag-handle"
                onPointerDown={(e) => startDrag(e, r.id)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                    moveTo(r.id, i + (e.key === "ArrowUp" ? -1 : 1));
                  }
                }}
                aria-label={`Reorder ${r.title || "budget"} (drag, or use arrow keys)`}
              >
                <Icon name="grip" size={18} />
              </button>
              <CategoryTile icon={categoryIcon(r.title)} color={categoryColor(i)} size={40} />
              <div className="row-main">
                <input
                  className="row-name"
                  value={r.title}
                  placeholder="Budget name"
                  aria-label="Budget name"
                  maxLength={32}
                  onChange={(e) => update(r.id, { title: e.target.value })}
                />
                <div className="row-meta">
                  {tried && problems[i] ? (
                    <span className="row-error">{problems[i]}</span>
                  ) : r.key && !firstRun ? (
                    <span data-tone={spentRatio > 1 ? "over" : undefined}>
                      {money(r.spent)} spent{amount > 0 ? ` · ${Math.round(spentRatio * 100)}%` : ""}
                    </span>
                  ) : (
                    <span>New</span>
                  )}
                  {share > 0 && <span className="row-share">{share}% of total</span>}
                </div>
              </div>
              <label className="row-amount">
                <span>$</span>
                <input
                  inputMode="decimal"
                  value={r.budget}
                  placeholder="0"
                  aria-label={`${r.title || "Budget"} amount`}
                  onChange={(e) => update(r.id, { budget: sanitizeAmountInput(e.target.value) })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (i === rows.length - 1) addRow();
                      else listRef.current.querySelectorAll(".row-name")[i + 1]?.focus();
                    }
                  }}
                />
              </label>
              <button className="row-remove" onClick={() => remove(r)} aria-label={`Remove ${r.title || "budget"}`} title="Remove">
                <Icon name="trash" size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="add-area">
        <button className="add-row" onClick={() => addRow()}>
          <Icon name="plus" size={16} strokeWidth={2.2} /> Add a budget
        </button>
        {quick.length > 0 && (
          <div className="quick-add">
            {quick.map((t) => (
              <button key={t} className="chip sm dashed" onClick={() => addRow(t)}>
                <Icon name="plus" size={13} strokeWidth={2.4} /> {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {removed.length > 0 && (
        <div className="removed-note">
          <Icon name="trash" size={15} />
          <div>
            <strong>Removing on save:</strong>{" "}
            {removed.map((r, i) => (
              <span key={r.id}>
                {i > 0 && ", "}
                {r.title}
                {r.spent > 0 && ` (${money(r.spent)} spent and its history)`}{" "}
                <button className="link" onClick={() => restore(r)}>Keep</button>
              </span>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
