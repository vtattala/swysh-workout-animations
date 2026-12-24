// Check the final coached poses, in centimetres, before camera projection.
import assert from "node:assert/strict";
import { shoeFrame, soleHeight } from "./foot-rig.mjs";
import { exercises } from "./strength-motion.mjs";
process.env.CHECK_MOTION = "1";
const { figure, durations } = await import("./render-drills.mjs");

const sub = (a, b) => a.map((v, i) => v - b[i]);
const distance = (a, b) => Math.hypot(...sub(a, b));
function kneeAngle({ pelvis, knee, foot }) {
  const a = sub(pelvis, knee),
    b = sub(foot, knee);
  const cos = a.reduce((sum, v, i) => sum + v * b[i], 0) / (Math.hypot(...a) * Math.hypot(...b));
  return (180 / Math.PI) * Math.acos(Math.max(-1, Math.min(1, cos)));
}

const hold = "loLateralLungeHold";
const ids = new Set([hold, "lateral", "dblateral", "bsc045", "bsc422"]);
for (const [id, row] of exercises) if (row[2] === "sideLunge") ids.add(id);

const failures = [];
for (const id of ids) {
  const n = Math.round(durations[id] * 30);
  const seq = Array.from({ length: n }, (_, i) => figure(id, i / n, true));
  const bottom = seq[Math.floor(n / 2)];
  const loaded = bottom.hip[0] < 0 ? 0 : 1;
  const errors = new Set();
  // Keep the whole middle of the hold still, not just the single lowest frame.
  // A regular rep can step out and return (including a knee drive) outside the plant.
  for (const [i, p] of seq.entries()) {
    if (Math.abs(i / n - 0.5) > (id === hold ? 0.2 : 0.05)) continue;
    const work = p.limbs[loaded],
      trail = p.limbs[1 - loaded];
    const angle = kneeAngle(work);
    if (!(angle >= 65 && angle <= 125)) errors.add("working knee not bent");
    if (!(kneeAngle(trail) >= 160)) errors.add("trailing leg bent");
    if (Math.abs(work.knee[0] - work.foot[0]) > 6) errors.add("working knee outside shoe line");
    if (Math.abs(work.foot[0] - trail.foot[0]) < 75 || Math.abs(p.hip[0] - work.foot[0]) > 23)
      errors.add("hips not shifted over stepping leg");
    if (id === hold && distance(p.hip, bottom.hip) > 2) errors.add("hips moving during hold");
    for (const [k, leg] of p.limbs.entries()) {
      const frame = shoeFrame(p, leg);
      if (frame.center[1] - soleHeight(frame) > 0.2 || frame.y[1] < 0.98) errors.add("foot not flat");
      if (distance(leg.foot, bottom.limbs[k].foot) > 0.3) errors.add("foot moving under load");
    }
  }
  if (id !== hold && [seq[0], seq.at(-1)].some((p) => distance(p.hip, bottom.hip) < 40))
    errors.add("missing step out or return");
  if (errors.size) failures.push(id + ": " + [...errors].join(", "));
}
assert.equal(failures.length, 0, failures.join("\n"));
console.log(ids.size, "lateral lunges: planted feet, aligned working knee and extended trailing leg");
