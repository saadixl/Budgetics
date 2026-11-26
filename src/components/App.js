import { useCallback, useEffect, useMemo, useState } from "react";
import { watchAuth } from "../services/auth";
import { deleteExpense, restoreExpense, subscribeInstances, subscribeTemplates } from "../services/api";
import { summarize } from "../lib/summary";
import { money } from "../lib/format";
import Icon, { BrandMark } from "./Icons";
import { ToastProvider, useToast } from "./ui";
import Login from "./Login";
import Topbar from "./Topbar";
import Overview from "./Overview";
import CategoryCard from "./CategoryCard";
import Activity from "./Activity";
import Breakdown from "./Breakdown";
import ExpenseSheet from "./ExpenseSheet";
import CategorySheet from "./CategorySheet";
import BudgetEditor from "./BudgetEditor";
import NewPeriodSheet from "./NewPeriodSheet";
import Plans from "./Plans";
import PlanSheet from "./PlanSheet";
import PlanEditor from "./PlanEditor";
import ContributionSheet from "./ContributionSheet";
import { ConfirmSheet } from "./ui";
import { deletePlan, restorePlan, subscribePlans } from "../services/plans";
import { summarizePlans } from "../lib/plans";

// The open tab lives in the URL hash (#plans) so a refresh or the back button keeps your place.
function useTab() {
  const read = () => (window.location.hash === "#plans" ? "plans" : "budgets");
  const [tab, setTab] = useState(read);
  useEffect(() => {
    const onHash = () => setTab(read());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = useCallback((t) => {
    if (t === read()) return;
    window.location.hash = t === "plans" ? "plans" : "";
    if (t === "budgets") window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setTab(t);
    window.scrollTo({ top: 0 });
  }, []);
  return [tab, go];
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const t = setInterval(tick, 60 * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

export default function App() {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  );
}

function Root() {
  const [user, setUser] = useState(undefined); // undefined while Firebase restores the session
  useEffect(() => watchAuth((u) => setUser(u || null)), []);

  if (user === undefined) return <Splash />;
  if (!user) return <Login />;
  return <Dashboard key={user.uid} user={user} />;
}

function Splash() {
  return (
    <div className="splash">
      <BrandMark size={52} />
    </div>
  );
}

function Dashboard({ user }) {
  const uid = user.uid;
  const toast = useToast();
  const now = useNow();
  const [templates, setTemplates] = useState(null);
  const [instances, setInstances] = useState(null);

  const [expense, setExpense] = useState(null); // { mode: 'add', budget } | { mode: 'edit', entry }
  const [categoryKey, setCategoryKey] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [tab, setTab] = useTab();
  const [plansRaw, setPlansRaw] = useState(null);
  const [planId, setPlanId] = useState(null);
  const [contribution, setContribution] = useState(null); // { planId, entry? }
  const [planEditor, setPlanEditor] = useState(null); // { plan?, idea? }
  const [planToDelete, setPlanToDelete] = useState(null);
  useEffect(() => subscribePlans(uid, setPlansRaw), [uid]);
  const plansData = useMemo(() => (plansRaw ? summarizePlans(plansRaw, now.getTime()) : null), [plansRaw, now]);
  const planById = (id) => plansData?.plans.find((p) => p.id === id) || null;
  const openPlan = planById(planId);
  const newPlan = useCallback((idea) => setPlanEditor({ idea }), []);

  useEffect(() => subscribeTemplates(uid, setTemplates), [uid]);
  useEffect(() => subscribeInstances(uid, setInstances), [uid]);

  const data = useMemo(
    () => (templates && instances ? summarize(templates, instances, now) : null),
    [templates, instances, now],
  );
  const hasBudgets = data && data.categories.length > 0;

  const openAdd = useCallback((budget) => setExpense({ mode: "add", budget }), []);
  const openEdit = useCallback((entry) => setExpense({ mode: "edit", entry }), []);

  // "N" or "A" adds an expense from anywhere (when not typing).
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
      if (document.querySelector(".sheet-root")) return;
      if (e.key !== "n" && e.key !== "a") return;
      if (tab === "plans") {
        e.preventDefault();
        newPlan();
      } else if (hasBudgets) {
        e.preventDefault();
        openAdd();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasBudgets, openAdd, tab, newPlan]);

  const confirmDeletePlan = async () => {
    const p = planToDelete;
    const raw = plansRaw.find((x) => x.id === p.id);
    setPlanToDelete(null);
    setPlanId(null);
    await deletePlan(uid, p.id);
    toast(`Deleted ${p.title}`, { action: { label: "Undo", icon: "undo", onClick: () => restorePlan(uid, raw) } });
  };

  const titleOf = (key) => data?.categories.find((c) => c.key === key)?.title || "budget";

  const handleDelete = async (entry) => {
    const saved = { amount: entry.amount, description: entry.description, timestamp: entry.timestamp };
    await deleteExpense(uid, { budget: entry.budget, key: entry.id });
    toast(`Deleted ${money(entry.amount)} from ${titleOf(entry.budget)}`, {
      action: {
        label: "Undo",
        icon: "undo",
        onClick: () => restoreExpense(uid, { budget: entry.budget, key: entry.id, entry: saved }),
      },
    });
  };

  const category = data && categoryKey ? data.categories.find((c) => c.key === categoryKey) : null;

  return (
    <div className="app">
      <Topbar
        user={user}
        period={tab === "budgets" ? data?.period : null}
        tab={tab}
        onTab={setTab}
        onAdd={tab === "plans" ? () => newPlan() : hasBudgets ? () => openAdd() : null}
        addLabel={tab === "plans" ? "New plan" : "Add expense"}
        onEditBudgets={() => setEditorOpen(true)}
        onNewPeriod={hasBudgets ? () => setPeriodOpen(true) : null}
      />

      <main className="main">
        {tab === "plans" ? (
          !plansData ? (
            <DashboardSkeleton />
          ) : (
            <Plans
              data={plansData}
              now={now.getTime()}
              onOpen={setPlanId}
              onCreate={newPlan}
              onContribute={(id) => setContribution({ planId: id })}
            />
          )
        ) : !data ? (
          <DashboardSkeleton />
        ) : !hasBudgets ? (
          <Onboarding name={user.displayName} onStart={() => setEditorOpen(true)} />
        ) : (
          <div className="page">
            <Overview data={data} firstName={(user.displayName || "").split(" ")[0]} />

            <section className="section">
              <div className="section-head">
                <h2>Budgets</h2>
                <span className="section-meta">
                  {data.totals.overCount > 0
                    ? `${data.totals.overCount} over budget`
                    : `${data.categories.length} categories`}
                </span>
                <span className="spacer" />
                <button className="btn sm ghost" onClick={() => setEditorOpen(true)}>
                  <Icon name="sliders" size={15} /> Edit
                </button>
              </div>
              <div className="cat-grid">
                {data.categories.map((c) => (
                  <CategoryCard key={c.key} category={c} onOpen={() => setCategoryKey(c.key)} onAdd={() => openAdd(c.key)} />
                ))}
              </div>
            </section>

            <div className="split">
              <section className="section">
                <div className="section-head">
                  <h2>Recent activity</h2>
                  <span className="section-meta">{data.entries.length ? `${data.entries.length} expenses` : ""}</span>
                </div>
                <Activity
                  entries={data.entries}
                  categories={data.categories}
                  now={now}
                  limit={12}
                  onSelect={openEdit}
                  emptyAction={() => openAdd()}
                />
              </section>
              <section className="section">
                <div className="section-head">
                  <h2>Where it went</h2>
                </div>
                <Breakdown data={data} onSelect={(key) => setCategoryKey(key)} />
              </section>
            </div>
          </div>
        )}
      </main>

      {tab === "budgets" && hasBudgets && (
        <button className="fab" onClick={() => openAdd()} aria-label="Add expense">
          <Icon name="plus" size={22} strokeWidth={2.4} />
          <span>Add expense</span>
        </button>
      )}
      {tab === "plans" && plansData?.plans.length > 0 && (
        <button className="fab" onClick={() => newPlan()} aria-label="New plan">
          <Icon name="plus" size={22} strokeWidth={2.4} />
          <span>New plan</span>
        </button>
      )}

      {plansData && (
        <>
          <PlanSheet
            open={!!openPlan}
            plan={openPlan}
            now={now.getTime()}
            onClose={() => setPlanId(null)}
            onContribute={() => setContribution({ planId })}
            onEdit={() => setPlanEditor({ plan: openPlan })}
            onDelete={() => setPlanToDelete(openPlan)}
            onSelectEntry={(entry) => setContribution({ planId, entry })}
          />
          <ContributionSheet
            open={!!contribution}
            uid={uid}
            plan={contribution ? planById(contribution.planId) : null}
            entry={contribution?.entry}
            now={now.getTime()}
            onClose={() => setContribution(null)}
          />
          <PlanEditor
            open={!!planEditor}
            uid={uid}
            plan={planEditor?.plan}
            idea={planEditor?.idea}
            onClose={() => setPlanEditor(null)}
            onCreated={(id) => {
              setPlanEditor(null);
              setPlanId(id);
            }}
          />
          <ConfirmSheet
            open={!!planToDelete}
            title={`Delete ${planToDelete?.title || "plan"}?`}
            body={
              planToDelete?.contributions.length
                ? `Its ${planToDelete.contributions.length} deposits (${money(planToDelete.saved)} saved) are deleted with it. You can undo for a few seconds afterwards.`
                : "You can undo for a few seconds afterwards."
            }
            confirmLabel="Delete plan"
            danger
            onConfirm={confirmDeletePlan}
            onClose={() => setPlanToDelete(null)}
          />
        </>
      )}

      {data && (
        <>
          <CategorySheet
            open={!!category}
            category={category}
            categories={data.categories}
            period={data.period}
            now={now}
            uid={uid}
            onClose={() => setCategoryKey(null)}
            onAdd={() => openAdd(category.key)}
            onSelectEntry={openEdit}
          />
          <ExpenseSheet
            open={!!expense}
            state={expense}
            uid={uid}
            categories={data.categories}
            onClose={() => setExpense(null)}
            onDelete={handleDelete}
          />
          <BudgetEditor
            open={editorOpen}
            uid={uid}
            categories={data.categories}
            onClose={() => setEditorOpen(false)}
          />
          <NewPeriodSheet open={periodOpen} uid={uid} data={data} onClose={() => setPeriodOpen(false)} />
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="page" aria-busy="true">
      <div className="card skeleton" style={{ height: 260 }} />
      <div className="cat-grid" style={{ marginTop: 40 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card skeleton" style={{ height: 150 }} />
        ))}
      </div>
    </div>
  );
}

function Onboarding({ name, onStart }) {
  const first = (name || "").split(" ")[0];
  return (
    <div className="onboarding page">
      <div className="card onboarding-card">
        <div className="onboarding-icon">
          <Icon name="wallet" size={26} />
        </div>
        <p className="eyebrow">{first ? `Welcome, ${first}` : "Welcome"}</p>
        <h1>Set up your monthly budgets</h1>
        <p className="muted">
          Pick the categories you spend on and how much each gets per period. Budgetics then tells you what's left,
          what you can safely spend per day, and whether you're on pace.
        </p>
        <button className="btn primary lg" onClick={onStart} data-autofocus>
          Create budgets <Icon name="arrowRight" size={17} />
        </button>
      </div>
    </div>
  );
}
