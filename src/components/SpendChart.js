import { useEffect, useRef, useState } from "react";
import { compactMoney, money } from "../lib/format";

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

const fmtDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const fmtShort = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

// Daily spend across the budget period: one bar per day, today highlighted, future days as stubs,
// and a dashed line at the daily average. Hover or tap a day for its total.
export default function SpendChart({ daily, period, average = 0, height = 160, color }) {
  const [wrapRef, width] = useWidth();
  const [hover, setHover] = useState(null);
  const n = daily.length;
  const today = period.dayIndex - 1;
  const max = Math.max(1, ...daily, average * 1.4);
  const padTop = 18;
  const padBottom = 22;
  const plotH = height - padTop - padBottom;
  const slot = width / n;
  const gap = Math.max(2, Math.min(5, slot * 0.28));
  const barW = Math.max(2, slot - gap);
  const y = (v) => padTop + plotH - (v / max) * plotH;
  const dateOf = (i) => new Date(period.start.getFullYear(), period.start.getMonth(), period.start.getDate() + i);

  const bars = daily.map((v, i) => {
    const x = i * slot + gap / 2;
    const future = i > today;
    if (future || v <= 0) {
      return (
        <rect key={i} x={x} y={padTop + plotH - 2} width={barW} height={2} rx={1}
          className={future ? "bar-stub future" : "bar-stub"} />
      );
    }
    const h = Math.max(3, (v / max) * plotH);
    const r = Math.min(4, barW / 2, h);
    const top = padTop + plotH - h;
    const right = x + barW;
    const bottom = padTop + plotH;
    // Rounded data-end, square baseline.
    const d = `M${x},${bottom} V${top + r} Q${x},${top} ${x + r},${top} H${right - r} Q${right},${top} ${right},${top + r} V${bottom} Z`;
    return <path key={i} d={d} className={`bar ${i === today ? "today" : ""} ${hover === i ? "hover" : ""}`} />;
  });

  const tip = hover !== null && width > 0 ? (
    <div
      className="chart-tip"
      style={{ left: Math.min(width - 70, Math.max(70, hover * slot + slot / 2)), top: Math.max(0, y(daily[hover]) - 50) }}
    >
      <div className="chart-tip-date">{hover === today ? "Today" : fmtDay.format(dateOf(hover))}</div>
      <div className="chart-tip-val">{hover > today ? "—" : money(daily[hover])}</div>
    </div>
  ) : null;

  return (
    <div className="spend-chart" ref={wrapRef} style={{ height, ...(color ? { "--bar": color } : {}) }}
      onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img"
          aria-label={`Daily spending this period. Average ${money(average)} per day.`}>
          <line x1={0} x2={width} y1={padTop + plotH + 0.5} y2={padTop + plotH + 0.5} className="axis" />
          <text x={0} y={10} className="tick">{compactMoney(max)}</text>
          <line x1={0} x2={width} y1={padTop + 0.5} y2={padTop + 0.5} className="grid" />
          {bars}
          {average > 0 && (
            <g>
              <line x1={0} x2={width} y1={y(average)} y2={y(average)} className="avg-line" />
            </g>
          )}
          <text x={0} y={height - 4} className="tick">{fmtShort.format(period.start)}</text>
          <text x={width} y={height - 4} className="tick" textAnchor="end">{fmtShort.format(period.end)}</text>
          {daily.map((_, i) => (
            <rect key={i} x={i * slot} y={0} width={slot} height={height - padBottom} fill="transparent"
              onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
          ))}
        </svg>
      )}
      {tip}
    </div>
  );
}
