// Movement-specific checks beyond finite bones: test what a user would imitate.
import assert from "node:assert/strict";
import { exercises } from "./strength-motion.mjs";
import { shoeFrame, soleHeight } from "./foot-rig.mjs";
process.env.CHECK_MOTION = "1";
const { figure, durations } = await import("./render-drills.mjs");
const issues = {};
let tested = 0;
for (const [id, s] of Object.entries(durations)) {
  const family = exercises.get(id)?.[2];
  const walk = family === "carry" || /^bsc3(5[235679]|6\d)$/.test(id) || id === "carry";
  const step =
    ["reverse", "forward", "split"].includes(family) ||
    [
      "forward",
      "dbforward",
      "overhead",
      "lunge",
      "dblunge",
      "split",
      "dbsplit",
      "iso",
      "dbrfess",
      "rfess",
    ].includes(id);
  const balance = family === "balance";
  const bend = ["bsc347", "bsc348", "bsc350"].includes(id);
  if (!(bend || walk || step || balance || family === "squat" || family === "wallSit" || family === "calf"))
    continue;
  tested++;
  const n = Math.round(30 * s),
    seq = Array.from({ length: n }, (_, i) => figure(id, i / n, true));
  const check = (ok, msg, i) => {
    if (!ok) (issues[id] ??= {})[msg] ??= i;
  };
  if (family === "forward" && exercises.get(id)[4].includes("kneeDrive")) {
    const stance = seq[Math.floor(0.5 * n)].limbs;
    const lead = stance[0].foot[2] > stance[1].foot[2] ? 0 : 1;
    const rise = seq.slice(Math.floor(0.55 * n));
    const peak = rise.reduce((a, b) => (a.limbs[1 - lead].knee[1] > b.limbs[1 - lead].knee[1] ? a : b));
    check(peak.limbs[1 - lead].knee[1] > peak.hip[1] - 12, "missing trail knee lift", seq.indexOf(peak));
    for (const p of rise.slice(0, rise.indexOf(peak) + 1)) {
      check(
        Math.hypot(...p.limbs[lead].foot.map((x, k) => x - stance[lead].foot[k])) < 0.3,
        "lead foot moved during knee lift",
        seq.indexOf(p),
      );
    }
  }
  if (id === "loSplitSquatWithForwardReach") {
    const reach = (p, j) => p.limbs[j].wrist[2] - p.shoulder[2];
    for (const j of [0, 1])
      check(reach(seq[Math.floor(0.5 * n)], j) > reach(seq[0], j) + 22, "missing arm reach", 0);
  }
  let contacts = [0, 0];
  for (const [i, p] of seq.entries()) {
    const feet = p.limbs.map((l) => shoeFrame(p, l));
    const gaps = feet.map((f) => f.center[1] - soleHeight(f));
    check(Math.min(...gaps) < 0.35, "floating", i);
    if (bend) {
      check(Math.max(...gaps) < 0.2, "foot lifted", i);
      check(Math.abs(p.limbs[0].pelvis[1] - p.limbs[1].pelvis[1]) < 0.2, "pelvis follows torso tilt", i);
      if (id === "bsc350") {
        const { shoulderP, wrist } = p.limbs[1];
        check(
          wrist[1] > shoulderP[1] + 55 && Math.hypot(wrist[0] - shoulderP[0], wrist[2] - shoulderP[2]) < 2,
          "overhead stack",
          i,
        );
      }
    }
    for (const [j, l] of p.limbs.entries()) {
      if (gaps[j] < 0.3 && l.foot[1] < 9) {
        check(Math.abs(feet[j].x[1]) < 0.05, "bank", i);
        if (walk && i && Math.hypot(...l.foot.map((x, k) => x - seq[i - 1].limbs[j].foot[k])) < 0.1)
          contacts[j]++;
      }
      if (step && i / n > 0.45 && i / n < 0.55) {
        const q = seq[Math.floor(0.5 * n)].limbs[j];
        check(Math.hypot(...l.foot.map((x, k) => x - q.foot[k])) < 0.3, "sliding at depth", i);
        if (l.foot[1] < 9) check(Math.abs(l.knee[0] - l.foot[0]) < 7, "knee off line", i);
      }
    }
  }
  if (walk) check(Math.min(...contacts) >= n * 0.35, "missing stance", 0);
}
console.log(tested, "motions", Object.keys(issues).length, "failures");
console.log(JSON.stringify(issues));
assert.equal(Object.keys(issues).length, 0);
