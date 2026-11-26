import { useState } from "react";
import { categoryIcon } from "../lib/categories";
import { dayLabel, timeLabel } from "../lib/period";
import { money } from "../lib/format";
import Icon from "./Icons";
import { CategoryTile } from "./ui";

// Expenses grouped by day (newest first). Tapping a row opens it for editing.
export default function Activity({ entries, categories, now, limit, onSelect, emptyAction, hideCategory, emptyText }) {
  const [expanded, setExpanded] = useState(false);
  const byKey = Object.fromEntries(categories.map((c) => [c.key, c]));
  const shown = expanded || !limit ? entries : entries.slice(0, limit);

  if (!entries.length) {
    return (
      <div className="empty">
        <div className="empty-icon"><Icon name="receipt" size={22} /></div>
        <h3>No expenses yet</h3>
        <p>{emptyText || "Expenses you add show up here, grouped by day."}</p>
        {emptyAction && (
          <button className="btn primary sm" onClick={emptyAction}>
            <Icon name="plus" size={15} strokeWidth={2.4} /> Add expense
          </button>
        )}
      </div>
    );
  }

  const groups = [];
  shown.forEach((e) => {
    const label = dayLabel(e.timestamp, now);
    let g = groups[groups.length - 1];
    if (!g || g.label !== label) {
      g = { label, items: [], total: 0 };
      groups.push(g);
    }
    g.items.push(e);
    g.total += e.amount;
  });

  return (
    <div className="activity">
      {groups.map((g) => (
        <div className="day-group" key={g.label}>
          <div className="day-head">
            <span>{g.label}</span>
            <span>{money(g.total)}</span>
          </div>
          <div className="group card">
            {g.items.map((e) => {
              const c = byKey[e.budget];
              return (
                <button key={e.id} className="tx-row" onClick={() => onSelect(e)}>
                  <CategoryTile icon={categoryIcon(c?.title)} color={c?.color || "var(--cat-other)"} size={36} />
                  <span className="tx-main">
                    <span className="tx-name">{e.description}</span>
                    <span className="tx-meta">
                      {!hideCategory && c && <>{c.title} · </>}
                      {timeLabel(e.timestamp)}
                    </span>
                  </span>
                  <span className="tx-amount">−{money(e.amount)}</span>
                  <Icon name="chevronRight" size={16} className="tx-chev" />
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {limit && entries.length > limit && (
        <button className="btn ghost sm show-more" onClick={() => setExpanded((x) => !x)}>
          {expanded ? "Show less" : `Show all ${entries.length}`}
          <Icon name="chevronDown" size={15} style={{ transform: expanded ? "rotate(180deg)" : "none" }} />
        </button>
      )}
    </div>
  );
}
