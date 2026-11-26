import { useEffect, useState } from "react";
import { startNewPeriod } from "../services/api";
import { money } from "../lib/format";
import { getPeriod, periodLabel } from "../lib/period";
import { ConfirmSheet, useToast } from "./ui";

// Replaces the old separate "Archive month" and "Reset month" menu items with one guided step.
export default function NewPeriodSheet({ open, uid, data, onClose }) {
  const toast = useToast();
  const [archive, setArchive] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setArchive(true);
      setBusy(false);
    }
  }, [open]);

  const next = getPeriod(new Date(data.period.end.getTime() + 1));
  const confirm = async () => {
    setBusy(true);
    try {
      await startNewPeriod(uid, data.categories, { archive });
      toast(archive ? "New period started. The last one was archived." : "New period started");
      onClose();
    } catch {
      setBusy(false);
      toast("Couldn't start a new period. Try again.", { tone: "danger" });
    }
  };

  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title="Start a new period?"
      confirmLabel="Start new period"
      danger={!archive}
      busy={busy}
      onConfirm={confirm}
    >
      <p className="muted">
        Every budget goes back to {money(0)} spent and its history is cleared, ready for {periodLabel(next)}. Budget
        amounts stay as they are.
      </p>
      <div className="period-recap">
        <div>
          <span>This period</span>
          <strong>{periodLabel(data.period)}</strong>
        </div>
        <div>
          <span>Spent</span>
          <strong>{money(data.totals.spent)}</strong>
        </div>
        <div>
          <span>Expenses</span>
          <strong>{data.entries.length}</strong>
        </div>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={archive} onChange={(e) => setArchive(e.target.checked)} />
        <span>
          <strong>Save a copy to the archive first</strong>
          <span className="muted small">Recommended. Without it, this period's history is gone for good.</span>
        </span>
      </label>
    </ConfirmSheet>
  );
}
