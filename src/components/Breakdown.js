import { money } from "../lib/format";

// Share of this period's spending by budget: a segmented bar plus a legend that doubles as a list.
export default function Breakdown({ data, onSelect }) {
  const spent = data.totals.spent;
  const rows = data.categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent);
  if (!rows.length || spent <= 0) {
    return (
      <div className="card empty-small">
        <p className="muted">Nothing spent yet this period. Your spending mix shows up here.</p>
      </div>
    );
  }
  return (
    <div className="card breakdown">
      <div className="seg-bar" role="img" aria-label="Spending by budget">
        {rows.map((c) => (
          <span key={c.key} style={{ flexGrow: c.spent, background: c.color }} title={`${c.title}: ${money(c.spent)}`} />
        ))}
      </div>
      <ul className="legend">
        {rows.map((c) => (
          <li key={c.key}>
            <button onClick={() => onSelect(c.key)}>
              <span className="legend-dot" style={{ background: c.color }} />
              <span className="legend-name">{c.title}</span>
              <span className="legend-pct">{Math.round((c.spent / spent) * 100)}%</span>
              <span className="legend-val">{money(c.spent)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
