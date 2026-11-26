import { db } from "./firebase";
import { child, onValue, push, ref, update } from "firebase/database";
import { decryptJSON, encryptJSON, isEncrypted } from "../lib/crypto";

// Data model. Every leaf record is encrypted client-side ({ iv, data }; see lib/crypto.js):
//   budgetTemplates/{uid}/{key}         = enc({ title, budget, order })
//   budgetInstances/{uid}/{key}/meta    = enc({ title, budget, adjust })
//   budgetInstances/{uid}/{key}/history/{id} = enc({ amount, description, timestamp })
//   archives/{uid}/{year}/{month}        = enc({ [key]: { title, budget, current, history } })
// A budget's "spent" is the sum of its history plus `adjust` (manual corrections made with
// "Spent" edits). The server can't add up encrypted numbers, so totals are computed in the browser.
//
// Reads also accept the old plaintext shape ({ budget, current, history: {amount, ...} }) so data
// written before encryption keeps working until it's migrated.

export const SUGGESTED_BUDGETS = [
  { title: "Groceries", budget: 500 },
  { title: "Eating out", budget: 300 },
  { title: "Commute", budget: 200 },
  { title: "Bills", budget: 100 },
  { title: "Health", budget: 150 },
  { title: "Shopping", budget: 250 },
];

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

// Runs an async decode per snapshot and only delivers the newest result.
function subscribeDecoded(path, decode, callback) {
  let seq = 0;
  return onValue(ref(db, path), (snapshot) => {
    const mine = ++seq;
    decode(snapshot.val() || {})
      .then((value) => mine === seq && callback(value))
      .catch((err) => {
        console.error("Couldn't decrypt", path, err);
        if (mine === seq) callback(null, err);
      });
  });
}

export function subscribeTemplates(uid, callback) {
  return subscribeDecoded(
    `budgetTemplates/${uid}`,
    async (data) => {
      const keys = Object.keys(data);
      const list = await Promise.all(
        keys.map(async (key, i) => {
          const t = await decryptJSON(uid, data[key]);
          return { key, title: t.title || key, budget: num(t.budget), order: t.order ?? 1000 + i };
        }),
      );
      return list.sort((a, b) => a.order - b.order);
    },
    callback,
  );
}

export async function decodeInstance(uid, raw) {
  const history = {};
  await Promise.all(
    Object.keys(raw.history || {}).map(async (id) => {
      const e = await decryptJSON(uid, raw.history[id]);
      history[id] = { amount: num(e.amount), description: e.description || "Expense", timestamp: num(e.timestamp) };
    }),
  );
  const sum = Object.values(history).reduce((s, e) => s + e.amount, 0);
  if (raw.meta) {
    const meta = await decryptJSON(uid, raw.meta);
    return { title: meta.title, budget: num(meta.budget), adjust: num(meta.adjust), history };
  }
  // Legacy plaintext: `current` was a running total; keep any difference from history as `adjust`.
  return { title: raw.title, budget: num(raw.budget), adjust: num(raw.current) - sum, history };
}

export function subscribeInstances(uid, callback) {
  return subscribeDecoded(
    `budgetInstances/${uid}`,
    async (data) => {
      const out = {};
      await Promise.all(Object.keys(data).map(async (key) => (out[key] = await decodeInstance(uid, data[key]))));
      return out;
    },
    callback,
  );
}

const instancePath = (uid, key) => `budgetInstances/${uid}/${key}`;
const metaOf = (c, patch = {}) => ({ title: c.title, budget: num(c.budget), adjust: num(c.adjust), ...patch });

export async function addExpense(uid, { budget, amount, description, timestamp }) {
  const key = push(child(ref(db), `${instancePath(uid, budget)}/history`)).key;
  const entry = { amount: num(amount), description: description || "Expense", timestamp: timestamp || Date.now() };
  await update(ref(db), { [`${instancePath(uid, budget)}/history/${key}`]: await encryptJSON(uid, entry) });
  return { key, entry };
}

export function deleteExpense(uid, { budget, key }) {
  return update(ref(db), { [`${instancePath(uid, budget)}/history/${key}`]: null });
}

export async function restoreExpense(uid, { budget, key, entry }) {
  return update(ref(db), { [`${instancePath(uid, budget)}/history/${key}`]: await encryptJSON(uid, entry) });
}

// Edits an expense in place, or moves it to another budget when `next.budget` differs.
export async function updateExpense(uid, { budget, key, entry }, next) {
  const nextEntry = {
    amount: num(next.amount),
    description: next.description || "Expense",
    timestamp: next.timestamp || entry.timestamp,
  };
  const sealed = await encryptJSON(uid, nextEntry);
  if (next.budget === budget) {
    return update(ref(db), { [`${instancePath(uid, budget)}/history/${key}`]: sealed });
  }
  return update(ref(db), {
    [`${instancePath(uid, budget)}/history/${key}`]: null,
    [`${instancePath(uid, next.budget)}/history/${key}`]: sealed,
  });
}

// category: a summarized category (key, title, order, budget, adjust).
export async function setBudgetAmount(uid, category, amount) {
  return update(ref(db), {
    [`${instancePath(uid, category.key)}/meta`]: await encryptJSON(uid, metaOf(category, { budget: num(amount) })),
    [`budgetTemplates/${uid}/${category.key}`]: await encryptJSON(uid, {
      title: category.title,
      budget: num(amount),
      order: category.order ?? 0,
    }),
  });
}

// Sets the spent total directly by storing the difference from the expense history.
export async function setSpent(uid, category, amount) {
  const historySum = category.entries.reduce((s, e) => s + e.amount, 0);
  return update(ref(db), {
    [`${instancePath(uid, category.key)}/meta`]: await encryptJSON(uid, metaOf(category, { adjust: num(amount) - historySum })),
  });
}

function slug(title) {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 40) || "budget"
  );
}

// rows: [{ key?, title, budget }] in display order; existing: summarized categories (for `adjust`).
// Existing rows keep their key, so renaming a budget keeps its spending and history.
export async function saveBudgets(uid, rows, removedKeys = [], existing = []) {
  const byKey = Object.fromEntries(existing.map((c) => [c.key, c]));
  const taken = new Set([...rows.filter((r) => r.key).map((r) => r.key), ...existing.map((c) => c.key)]);
  const updates = {};
  const template = {};
  await Promise.all(
    rows.map(async (row, order) => {
      let key = row.key;
      if (!key) {
        const baseKey = slug(row.title);
        key = baseKey;
        for (let i = 2; taken.has(key); i++) key = `${baseKey}${i}`;
        taken.add(key);
      }
      const title = row.title.trim();
      const budget = num(row.budget);
      template[key] = await encryptJSON(uid, { title, budget, order });
      updates[`${instancePath(uid, key)}/meta`] = await encryptJSON(uid, { title, budget, adjust: num(byKey[key]?.adjust) });
    }),
  );
  removedKeys.forEach((key) => {
    if (!template[key]) updates[instancePath(uid, key)] = null;
  });
  updates[`budgetTemplates/${uid}`] = template;
  return update(ref(db), updates);
}

// Saves an encrypted copy of this period (optional) and starts a fresh one from the budget template.
// categories: summarized categories of the period being closed.
export async function startNewPeriod(uid, categories, { archive = true } = {}) {
  const fresh = {};
  await Promise.all(
    categories.map(async (c) => {
      fresh[c.key] = { meta: await encryptJSON(uid, { title: c.title, budget: num(c.templateBudget ?? c.budget), adjust: 0 }) };
    }),
  );
  const updates = { [`budgetInstances/${uid}`]: fresh };
  if (archive) {
    const snapshot = {};
    categories.forEach((c) => {
      snapshot[c.key] = {
        title: c.title,
        budget: c.budget,
        current: c.spent,
        history: Object.fromEntries(c.entries.map((e) => [e.id, { amount: e.amount, description: e.description, timestamp: e.timestamp }])),
      };
    });
    const now = new Date();
    updates[`archives/${uid}/${now.getFullYear()}/${now.getMonth()}`] = await encryptJSON(uid, snapshot);
  }
  return update(ref(db), updates);
}

export { isEncrypted };
