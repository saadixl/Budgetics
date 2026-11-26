import { db } from "./firebase";
import { child, onValue, push, ref, update } from "firebase/database";
import { decryptJSON, encryptJSON } from "../lib/crypto";

// Payment plans (savings goals). Every record is encrypted client-side (see lib/crypto.js):
//   plans/{uid}/{planId}/meta                = enc({ title, target, deadline, createdAt })
//   plans/{uid}/{planId}/contributions/{id}  = enc({ amount, note?, timestamp, initial? })
// `saved` is the sum of contributions, computed in the browser. A starting balance is an
// `initial` contribution, so it counts towards the goal but not towards the monthly average.

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export function subscribePlans(uid, callback) {
  let seq = 0;
  return onValue(ref(db, `plans/${uid}`), (snapshot) => {
    const mine = ++seq;
    const data = snapshot.val() || {};
    Promise.all(
      Object.keys(data).map(async (id) => {
        const raw = data[id];
        const meta = await decryptJSON(uid, raw.meta);
        const contributions = {};
        await Promise.all(
          Object.keys(raw.contributions || {}).map(async (cid) => {
            contributions[cid] = await decryptJSON(uid, raw.contributions[cid]);
          }),
        );
        const saved = Object.values(contributions).reduce((s, c) => s + num(c.amount), 0);
        return { id, ...meta, saved, contributions };
      }),
    )
      .then((plans) => mine === seq && callback(plans))
      .catch((err) => console.error("Couldn't decrypt plans", err));
  });
}

const metaOf = (p) => ({ title: p.title.trim(), target: num(p.target), deadline: p.deadline, createdAt: p.createdAt });

export async function createPlan(uid, { title, target, deadline, initial }) {
  const id = push(child(ref(db), `plans/${uid}`)).key;
  const now = Date.now();
  const updates = { [`plans/${uid}/${id}/meta`]: await encryptJSON(uid, metaOf({ title, target, deadline, createdAt: now })) };
  if (num(initial) > 0) {
    const cid = push(child(ref(db), `plans/${uid}/${id}/contributions`)).key;
    updates[`plans/${uid}/${id}/contributions/${cid}`] = await encryptJSON(uid, {
      amount: num(initial),
      note: "Starting balance",
      timestamp: now,
      initial: true,
    });
  }
  await update(ref(db), updates);
  return id;
}

export async function updatePlan(uid, plan, { title, target, deadline }) {
  return update(ref(db), {
    [`plans/${uid}/${plan.id}/meta`]: await encryptJSON(uid, metaOf({ title, target, deadline, createdAt: plan.createdAt })),
  });
}

export function deletePlan(uid, id) {
  return update(ref(db), { [`plans/${uid}/${id}`]: null });
}

// plan: a decrypted plan as delivered by subscribePlans.
export async function restorePlan(uid, plan) {
  const contributions = {};
  await Promise.all(
    Object.keys(plan.contributions || {}).map(async (cid) => {
      contributions[cid] = await encryptJSON(uid, plan.contributions[cid]);
    }),
  );
  return update(ref(db), {
    [`plans/${uid}/${plan.id}`]: { meta: await encryptJSON(uid, metaOf(plan)), contributions },
  });
}

const entryOf = ({ amount, note, timestamp, initial }) => {
  const e = { amount: num(amount), timestamp: timestamp || Date.now() };
  if (note && note.trim()) e.note = note.trim();
  if (initial) e.initial = true;
  return e;
};

// amount is negative for a withdrawal.
export async function addContribution(uid, planId, data) {
  const key = push(child(ref(db), `plans/${uid}/${planId}/contributions`)).key;
  await update(ref(db), { [`plans/${uid}/${planId}/contributions/${key}`]: await encryptJSON(uid, entryOf(data)) });
  return key;
}

export async function updateContribution(uid, planId, old, next) {
  return update(ref(db), {
    [`plans/${uid}/${planId}/contributions/${old.id}`]: await encryptJSON(uid, entryOf({ ...next, initial: old.initial })),
  });
}

export function deleteContribution(uid, planId, entry) {
  return update(ref(db), { [`plans/${uid}/${planId}/contributions/${entry.id}`]: null });
}

export async function restoreContribution(uid, planId, entry) {
  return update(ref(db), { [`plans/${uid}/${planId}/contributions/${entry.id}`]: await encryptJSON(uid, entryOf(entry)) });
}
