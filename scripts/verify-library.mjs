import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import "./prepare-athlete.mjs";

const rows = JSON.parse(readFileSync("catalog.json"));
const { original, added } = JSON.parse(readFileSync("scripts/studio-selection.json"));
const expected = new Set([...original, ...added]);
assert.equal(rows.length, 877);
assert.equal(expected.size, rows.length);
assert.equal(readdirSync("assets/workouts").filter(x=>/\.(png|mp4)$/.test(x)).length, rows.length * 2);
for (const { id, name, cues, reference } of rows) {
  assert.ok(expected.delete(id) && name && cues.length && reference[1], id);
  const path = "assets/workouts/" + id;
  assert.equal(readFileSync(path + ".mp4").toString("ascii",4,8), "ftyp", id);
  assert.equal(readFileSync(path + ".png").toString("hex",0,8), "89504e470d0a1a0a", id);
}
console.log(rows.length, "motion IDs, media pairs and references matched.");
for(const name of ["anatomy","lateral","support","drive","chop","stance"]){
  const test = spawnSync(process.execPath, ["scripts/check-"+name+".mjs"], {stdio:"inherit"});
  if (test.error) throw test.error;
  if (test.status !== 0) process.exit(test.status ?? 1);
}
