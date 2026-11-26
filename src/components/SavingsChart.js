import { useEffect, useRef, useState } from "react";
import { compactMoney, money } from "../lib/format";
import { formatMonthYear } from "../lib/plans";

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

const fmtDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Saved-so-far over time (step line) against the even pace needed to hit the target by the deadline.
export default function SavingsChart({ plan, height = 180, now = Date.now() }) {
  const [wrapRef, width] = useWidth();
  const [hover, setHover] = useState(null);
  const padTop = 14;
  const padBottom = 24;
  const padLeft = 0;
  const plotH = height - padTop - padBottom;

  const t0 = plan.start;
  const t1 = Math.max(plan.deadline, now, t0 + 1);
  const maxY = Math.max(plan.target, plan.saved, 1) * 1.06;
  const x = (t) => padLeft + ((t - t0) / (t1 - t0)) * (width - padLeft);
  const y = (v) => padTop + plotH - (Math.max(0, v) / maxY) * plotH;

  // Running balance after each contribution, oldest first.
  const asc = [...plan.contributions].sort((a, b) => a.timestamp - b.timestamp);
  let run = 0;
  const points = [{ t: t0, v: 0 }];
  asc.forEach((c) => {
    run += c.amount;
    points.push({ t: Math.max(t0, c.timestamp), v: run, c });
  });
  const lastT = Math.min(now, t1);

  let d = "";
  if (width > 0) {
    d = `M${x(points[0].t)},${y(points[0].v)}`;
    for (let i = 1; i < points.length; i++) {
      d += ` H${x(points[i].t)} V${y(points[i].v)}`;
    }
    d += ` H${x(lastT)}`;
  }
  const area = width > 0 ? `${d} V${y(0)} H${x(t0)} Z` : "";

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - rect.left) / rect.width) * (t1 - t0);
    if (t > lastT) return setHover({ t, future: true });
    let v = 0;
    for (const p of points) if (p.t <= t) v = p.v;
    setHover({ t, v });
  };

  const paceAt = (t) => (Math.min(t, plan.deadline) - t0) / Math.max(1, plan.deadline - t0) * plan.target;

  return (
    <div className="savings-chart" ref={wrapRef} style={{ "--series": plan.color, minHeight: height }}>
      {width > 0 && (
        <svg width={width} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)}
          role="img" aria-label={`Saved ${money(plan.saved)} of ${money(plan.target)} over time, against the pace needed.`}>
          <line x1={0} x2={width} y1={y(0) + 0.5} y2={y(0) + 0.5} className="axis" />
          <line x1={0} x2={width} y1={y(plan.target)} y2={y(plan.target)} className="goal-line" />
          <text x={width} y={y(plan.target) - 5} className="tick" textAnchor="end">Goal {compactMoney(plan.target)}</text>
          <line x1={x(t0)} y1={y(0)} x2={x(plan.deadline)} y2={y(plan.target)} className="pace-line" />
          <path d={area} className="saved-area" />
          <path d={d} className="saved-line" />
          {points.length > 1 && <circle cx={x(lastT)} cy={y(run)} r={4.5} className="saved-dot" />}
          {now < t1 && <line x1={x(now)} x2={x(now)} y1={padTop} y2={y(0)} className="now-line" />}
          <text x={0} y={height - 6} className="tick">{formatMonthYear(t0)}</text>
          <text x={width} y={height - 6} className="tick" textAnchor="end">{formatMonthYear(t1)}</text>
          {hover && <line x1={x(hover.t)} x2={x(hover.t)} y1={padTop} y2={y(0)} className="crosshair" />}
        </svg>
      )}
      {hover && width > 0 && (
        <div className="chart-tip" style={{ left: Math.min(width - 80, Math.max(80, x(hover.t))), top: 0 }}>
          <div className="chart-tip-date">{fmtDate.format(new Date(hover.t))}</div>
          {!hover.future && <div className="chart-tip-val">{money(hover.v)} saved</div>}
          <div className="chart-tip-date">Pace {money(paceAt(hover.t))}</div>
        </div>
      )}
      <div className="chart-legend">
        <span><i className="swatch-line" /> Saved</span>
        <span><i className="swatch-dash" /> Pace to goal</span>
      </div>
    </div>
  );
}
