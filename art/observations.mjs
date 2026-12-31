// Rebuild the bundled snapshots from unmodified NASA/JPL downloads.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const text = (path) => readFileSync(path, 'utf8');
const [csv, fireballs] = process.argv.slice(2);
const monthly = {};
for (const row of text(csv).trim().split(/\r?\n/).slice(2)) {
  const [yr, ...fields] = row.split(',');
  if (!/^\d{4}$/.test(yr) || +yr < 1900) continue;
  const values = fields
    .slice(0, 12)
    .map((s) => (s.trim() && Number.isFinite(+s) ? Math.round(+s * 100) : null));
  assert.equal(values.length, 12);
  monthly[yr] = values;
}
const raw = JSON.parse(text(fireballs));
assert.deepEqual(raw.fields.slice(0, 3), ['date', 'energy', 'impact-e']);
const events = raw.data
  .map(([date, , energy]) => {
    const seconds = Date.parse(date.replace(' ', 'T') + 'Z') / 1000;
    assert.ok(Number.isFinite(seconds) && Number.isFinite(+energy) && energy !== null);
    return [seconds, +energy];
  })
  .sort((a, b) => a[0] - b[0]);
assert.ok(events.length > 900 && monthly[1900] && monthly[2024]);
writeFileSync('data/observations.json', JSON.stringify({ monthly, events }) + '\n');
console.log(Object.keys(monthly).length, 'years,', events.length, 'events');
