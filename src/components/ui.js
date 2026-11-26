import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Icon from "./Icons";
import { moneyParts } from "../lib/format";

/* ---------- Money ---------- */

export function Money({ value, className = "", cents = true }) {
  const { sign, whole, cents: c } = moneyParts(value);
  return (
    <span className={`money ${className}`}>
      {sign}
      <span className="money-cur">$</span>
      {whole}
      {cents && <span className="money-cents">.{c}</span>}
    </span>
  );
}

/* ---------- Progress ---------- */

export function Progress({ ratio, tone = "good", marker, color, thick }) {
  const w = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <div className={`progress ${thick ? "thick" : ""}`} data-tone={tone}>
      <div className="progress-fill" style={{ width: `${w}%`, ...(color ? { "--fill": color } : {}) }} />
      {marker !== undefined && (
        <div className="progress-marker" style={{ left: `${Math.min(1, marker) * 100}%` }} title="Where you'd be at an even pace" />
      )}
    </div>
  );
}

export function PacePill({ pace }) {
  const icon = pace.tone === "over" ? "flame" : pace.tone === "warn" ? "trend" : "check";
  return (
    <span className="pace-pill" data-tone={pace.tone}>
      <Icon name={icon} size={13} strokeWidth={2.2} />
      {pace.label}
    </span>
  );
}

export function CategoryTile({ icon, color, size = 40 }) {
  return (
    <span className="cat-tile" style={{ "--c": color, width: size, height: size }}>
      <Icon name={icon} size={Math.round(size * 0.48)} strokeWidth={1.9} />
    </span>
  );
}

/* ---------- Sheet: centred dialog on desktop, bottom sheet on mobile ---------- */

const sheetStack = []; // topmost open sheet handles Escape

export function Sheet({ open, onClose, title, subtitle, children, footer, size = "md", labelledBy, headerExtra }) {
  const panelRef = useRef(null);
  const [render, setRender] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setRender(true);
      setClosing(false);
    } else if (render) {
      setClosing(true);
      const t = setTimeout(() => setRender(false), 180);
      return () => clearTimeout(t);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const token = {};
    sheetStack.push(token);
    document.body.classList.add("no-scroll");
    const prev = document.activeElement;
    const onKey = (e) => {
      if (e.key === "Escape" && sheetStack[sheetStack.length - 1] === token) {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => {
      const el = panelRef.current;
      if (el && !el.contains(document.activeElement)) {
        const auto = el.querySelector("[data-autofocus]");
        (auto || el).focus({ preventScroll: true });
      }
    }, 30);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      sheetStack.splice(sheetStack.indexOf(token), 1);
      if (!sheetStack.length) document.body.classList.remove("no-scroll");
      if (prev && prev.focus) prev.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!render) return null;
  return (
    <div className={`sheet-root ${closing ? "closing" : ""}`}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div
        ref={panelRef}
        className={`sheet sheet-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : typeof title === "string" ? title : undefined}
        tabIndex={-1}
      >
        <div className="sheet-grabber" />
        {(title || headerExtra) && (
          <div className="sheet-head">
            <div className="sheet-head-text">
              {title && <h2 id={labelledBy}>{title}</h2>}
              {subtitle && <p className="sheet-sub">{subtitle}</p>}
            </div>
            {headerExtra}
            <button className="btn icon ghost sheet-close" onClick={onClose} aria-label="Close">
              <Icon name="x" size={18} />
            </button>
          </div>
        )}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Confirm ---------- */

export function ConfirmSheet({ open, title, body, confirmLabel = "Confirm", danger, onConfirm, onClose, children, busy }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className={`btn ${danger ? "danger-solid" : "primary"}`} onClick={onConfirm} disabled={busy} data-autofocus>
            {busy ? <span className="spinner sm" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      {body && <p className="muted">{body}</p>}
      {children}
    </Sheet>
  );
}

/* ---------- Menu ---------- */

export function Menu({ trigger, children, align = "end" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="menu-wrap" ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div className={`menu menu-${align}`} role="menu" onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon, children, onClick, danger }) {
  return (
    <button className={`menu-item ${danger ? "danger" : ""}`} role="menuitem" onClick={onClick}>
      {icon && <Icon name={icon} size={17} />}
      <span>{children}</span>
    </button>
  );
}

/* ---------- Toasts (with Undo) ---------- */

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (message, { action, tone = "default", duration = action ? 7000 : 3500 } = {}) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((t) => [...t.slice(-2), { id, message, action, tone }]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast" data-tone={t.tone}>
            <span className="toast-dot" />
            <span className="toast-msg">{t.message}</span>
            {t.action && (
              <button
                className="toast-action"
                onClick={() => {
                  t.action.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.icon && <Icon name={t.action.icon} size={14} strokeWidth={2.2} />}
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ---------- Amount input ---------- */

// Accepts "12", "12.5", "1,200.50"; returns a number or NaN.
export function parseAmount(text) {
  if (typeof text === "number") return text;
  const cleaned = String(text || "").replace(/[,\s$]/g, "");
  if (!/^\d*\.?\d{0,2}$/.test(cleaned) || cleaned === "" || cleaned === ".") return NaN;
  return parseFloat(cleaned);
}

export function sanitizeAmountInput(text) {
  let t = String(text).replace(/[^\d.]/g, "");
  const dot = t.indexOf(".");
  if (dot !== -1) t = t.slice(0, dot + 1) + t.slice(dot + 1).replace(/\./g, "").slice(0, 2);
  return t.slice(0, 10);
}
