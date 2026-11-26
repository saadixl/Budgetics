import { signOut } from "../services/auth";
import { periodLabel } from "../lib/period";
import Icon, { BrandMark } from "./Icons";
import { Menu, MenuItem } from "./ui";

export default function Topbar({ user, period, tab, onTab, onAdd, addLabel, onEditBudgets, onNewPeriod }) {
  const initials = (user.displayName || user.email || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <BrandMark size={30} />
          <span className="brand-name">Budgetics</span>
        </div>
        <nav className="segmented tabs" aria-label="Sections">
          <button className={tab === "budgets" ? "active" : ""} aria-current={tab === "budgets" ? "page" : undefined} onClick={() => onTab("budgets")}>
            <Icon name="wallet" size={15} /> Budgets
          </button>
          <button className={tab === "plans" ? "active" : ""} aria-current={tab === "plans" ? "page" : undefined} onClick={() => onTab("plans")}>
            <Icon name="target" size={15} /> Plans
          </button>
        </nav>
        <div className="topbar-end">
          {onAdd && (
            <button className="btn primary sm topbar-add" onClick={onAdd} title={`${addLabel} (N)`}>
              <Icon name="plus" size={16} strokeWidth={2.4} /> {addLabel}
              <kbd>N</kbd>
            </button>
          )}
          <Menu
            trigger={({ open, toggle }) => (
              <button className="avatar-btn" onClick={toggle} aria-expanded={open} aria-label="Account menu">
                {user.photoURL ? (
                  <img className="avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" />
                ) : (
                  <span className="avatar">{initials}</span>
                )}
              </button>
            )}
          >
            <div className="menu-head">
              <div className="menu-name">{user.displayName || "Signed in"}</div>
              {user.email && <div className="menu-email">{user.email}</div>}
            </div>
            {period && (
              <div className="menu-period">
                <Icon name="calendar" size={14} /> Budget period {periodLabel(period)}
              </div>
            )}
            <MenuItem icon="sliders" onClick={onEditBudgets}>Edit budgets</MenuItem>
            {onNewPeriod && <MenuItem icon="refresh" onClick={onNewPeriod}>Start new period</MenuItem>}
            <div className="menu-sep" />
            <MenuItem icon="logout" onClick={() => signOut()}>Sign out</MenuItem>
          </Menu>
        </div>
      </div>
    </header>
  );
}
