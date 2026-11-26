// One-off migration: encrypts plaintext Budgetics data with each user's uid (same scheme as the app).
//
//   node scripts/encrypt-data.mjs <export.json> <out.json>
//
// <export.json> is { budgetTemplates, budgetInstances, archives, plans } as exported from the
// database (e.g. `firebase database:get /budgetInstances`). Records that are already encrypted are
// left as they are, so the script is safe to run twice. Before writing <out.json> it decrypts the
// result and checks every budget's total and entry count against the input; it exits non-zero on
// any mismatch.
import { readFileSync, writeFileSync } from "node:fs";
import { decryptJSON, encryptJSON, isEncrypted } from "../src/lib/crypto.js";

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) {
  console.error("usage: node scripts/encrypt-data.mjs <export.json> <out.json>");
  process.exit(2);
}
const input = JSON.parse(readFileSync(inPath, "utf8"));
const num = (v) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);
const entries = (o) => Object.entries(o || {}).filter(([, v]) => v !== null && v !== undefined);
const round = (n) => Math.round(n * 100) / 100;

async function migrateTemplates(uid, tpl) {
  const out = {};
  for (const [i, [key, t]] of entries(tpl).entries()) {
    out[key] = isEncrypted(t) ? t : await encryptJSON(uid, { title: t.title || key, budget: num(t.budget), order: t.order ?? i });
  }
  return out;
}

async function migrateInstances(uid, inst, tpl) {
  const out = {};
  for (const [key, b] of entries(inst)) {
    if (typeof b !== "object") continue;
    const history = {};
    let sum = 0;
    for (const [id, e] of entries(b.history)) {
      if (isEncrypted(e)) {
        history[id] = e;
        sum += num((await decryptJSON(uid, e)).amount);
        continue;
      }
      const entry = { amount: num(e.amount), description: e.description || "Expense", timestamp: num(e.timestamp) };
      sum += entry.amount;
      history[id] = await encryptJSON(uid, entry);
    }
    let meta = b.meta;
    if (!isEncrypted(meta)) {
      const t = tpl?.[key] && !isEncrypted(tpl[key]) ? tpl[key] : {};
      meta = await encryptJSON(uid, {
        title: b.title || t.title || key,
        budget: num(b.budget ?? t.budget),
        adjust: round(num(b.current) - sum),
      });
    }
    out[key] = Object.keys(history).length ? { meta, history } : { meta };
  }
  return out;
}

async function migrateArchives(uid, years) {
  const out = {};
  for (const [year, months] of entries(years)) {
    out[year] = {};
    for (const [month, data] of entries(months)) {
      out[year][month] = isEncrypted(data) ? data : await encryptJSON(uid, data);
    }
  }
  return out;
}

async function migratePlans(uid, plans) {
  const out = {};
  for (const [id, p] of entries(plans)) {
    if (isEncrypted(p.meta)) {
      out[id] = p;
      continue;
    }
    const contributions = {};
    for (const [cid, c] of entries(p.contributions)) contributions[cid] = isEncrypted(c) ? c : await encryptJSON(uid, c);
    out[id] = {
      meta: await encryptJSON(uid, { title: p.title, target: num(p.target), deadline: p.deadline, createdAt: p.createdAt }),
      contributions,
    };
  }
  return out;
}

const output = { budgetTemplates: {}, budgetInstances: {}, archives: {}, plans: {} };
const uids = new Set(["budgetTemplates", "budgetInstances", "archives", "plans"].flatMap((k) => Object.keys(input[k] || {})));
for (const uid of uids) {
  if (input.budgetTemplates?.[uid]) output.budgetTemplates[uid] = await migrateTemplates(uid, input.budgetTemplates[uid]);
  if (input.budgetInstances?.[uid])
    output.budgetInstances[uid] = await migrateInstances(uid, input.budgetInstances[uid], input.budgetTemplates?.[uid]);
  if (input.archives?.[uid]) output.archives[uid] = await migrateArchives(uid, input.archives[uid]);
  if (input.plans?.[uid]) output.plans[uid] = await migratePlans(uid, input.plans[uid]);
}

// ---- Verify: everything is encrypted and decrypts back to the same totals ----
let problems = 0;
const fail = (msg) => {
  problems++;
  console.error("MISMATCH", msg);
};
for (const [uid, inst] of entries(output.budgetInstances)) {
  for (const [key, b] of entries(inst)) {
    const src = input.budgetInstances[uid][key];
    const meta = await decryptJSON(uid, b.meta);
    let sum = 0;
    for (const [, e] of entries(b.history)) {
      if (!isEncrypted(e)) fail(`${uid}/${key} has a plaintext entry`);
      sum += num((await decryptJSON(uid, e)).amount);
    }
    const before = src.meta ? null : num(src.current);
    const after = round(sum + num(meta.adjust));
    if (before !== null && Math.abs(before - after) > 0.005) fail(`${uid}/${key} spent ${before} -> ${after}`);
    if (entries(src.history).length !== entries(b.history).length) fail(`${uid}/${key} entry count`);
    if (!src.meta && num(meta.budget) !== num(src.budget ?? input.budgetTemplates?.[uid]?.[key]?.budget)) fail(`${uid}/${key} budget`);
  }
}
for (const [uid, tpl] of entries(output.budgetTemplates)) {
  for (const [key, t] of entries(tpl)) {
    const d = await decryptJSON(uid, t);
    const src = input.budgetTemplates[uid][key];
    if (!isEncrypted(src) && (d.title !== (src.title || key) || num(d.budget) !== num(src.budget))) fail(`template ${uid}/${key}`);
  }
}
for (const [uid, years] of entries(output.archives)) {
  for (const [y, months] of entries(years)) {
    for (const [m, a] of entries(months)) {
      const src = input.archives[uid][y][m];
      if (!isEncrypted(src) && JSON.stringify(await decryptJSON(uid, a)) !== JSON.stringify(src)) fail(`archive ${uid}/${y}/${m}`);
    }
  }
}

const count = (o, depth) => (depth === 0 ? 1 : entries(o).reduce((s, [, v]) => s + count(v, depth - 1), 0));
console.log(
  `users ${uids.size} · templates ${count(output.budgetTemplates, 2)} · budgets ${count(output.budgetInstances, 2)} · ` +
    `archives ${count(output.archives, 3)} · plans ${count(output.plans, 2)}`,
);
if (problems) {
  console.error(`${problems} problem(s); nothing written.`);
  process.exit(1);
}
writeFileSync(outPath, JSON.stringify(output));
console.log(`verified; wrote ${outPath}`);
