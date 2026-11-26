#!/usr/bin/env bash
# Deploys the encrypted-data version of Budgetics and encrypts the live data in place.
#
#   bash scripts/migrate-live.sh
#
# 1. Backs up the whole database to .backups/ (git-ignored).
# 2. Deploys the app and database rules together (the old app can't read encrypted data).
# 3. Exports again, encrypts every plaintext record with each user's uid, and verifies totals.
# 4. Writes the encrypted data back, then re-exports and checks nothing is left in plaintext.
# Restore from the backup with: firebase database:set / .backups/<file> --project budgetics -f
set -euo pipefail
cd "$(dirname "$0")/.."
PROJECT=budgetics
STAMP=$(date +%Y%m%d-%H%M%S)
mkdir -p .backups
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

echo "1/4 Backing up"
firebase database:get / --project "$PROJECT" > ".backups/budgetics-full-$STAMP.json"
chmod 600 ".backups/budgetics-full-$STAMP.json"

echo "2/4 Building and deploying app + rules"
CI=true npx react-scripts build
firebase deploy --only hosting,database --project "$PROJECT"

echo "3/4 Encrypting"
firebase database:get / --project "$PROJECT" > "$WORK/live.json"
node --no-warnings scripts/encrypt-data.mjs "$WORK/live.json" "$WORK/encrypted.json"

echo "4/4 Writing encrypted data"
for path in budgetTemplates budgetInstances archives plans; do
  node -e "const d=require('$WORK/encrypted.json'); process.stdout.write(JSON.stringify(d['$path']||{}))" > "$WORK/$path.json"
  if [ "$(cat "$WORK/$path.json")" != "{}" ]; then
    firebase database:set "/$path" "$WORK/$path.json" --project "$PROJECT" -f
  fi
done

echo "Verifying"
firebase database:get / --project "$PROJECT" > "$WORK/after.json"
node -e "
const d=require('$WORK/after.json'); let leaks=0, recs=0;
const walk=(o)=>{ if(o&&typeof o==='object'&&!Array.isArray(o)){ const k=Object.keys(o);
  if(k.length===2&&k.includes('iv')&&k.includes('data')){recs++;return;}
  for(const v of Object.values(o)){ if(v===null||typeof v!=='object') leaks++; else walk(v);} } else if(Array.isArray(o)) leaks++; };
for (const p of ['budgetTemplates','budgetInstances','archives','plans']) walk(d[p]||{});
console.log('encrypted records:', recs, '| plaintext values:', leaks); if (leaks) process.exit(1);"
echo "Done. Backup: .backups/budgetics-full-$STAMP.json"
