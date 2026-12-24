// Offline bend checks: compare the plane normal as well as the angle.
// A straight chain can pass a limb-length or bone-roll test and still flip.
import { exercises, included } from "./strength-motion.mjs";
process.env.CHECK_MOTION = "1";
const { figure, durations, resetCuts } = await import("./render-drills.mjs");
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const size = (a) => Math.hypot(...a);
const angle = (a, b) => (Math.atan2(size(cross(a, b)), dot(a, b)) * 180) / Math.PI;
let count = 0,
  frames = 0;
const failures = {};
for (const [id, sec] of Object.entries(durations)) {
  if (!included.includes(id) && !exercises.has(id) && !id.startsWith("bsc")) continue;
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue;
  const n = Math.round(30 * sec);
  let previous = resetCuts.has(id) ? null : figure(id, (n - 1) / n, true);
  count++;
  for (let i = 0; i < n; i++) {
    const p = figure(id, i / n, true);
    frames++;
    function flag(type, value) {
      if (!Number.isFinite(value)) throw Error(id + ":" + i + " " + type);
      if (value < 0.005) return;
      const errors = (failures[id] ??= {});
      if (!errors[type] || errors[type][0] < value) errors[type] = [+value.toFixed(2), i];
    }
    for (const [j, l] of p.limbs.entries()) {
      for (const [joint, start, end] of [
        ["knee", "pelvis", "foot"],
        ["elbow", "shoulderP", "wrist"],
      ]) {
        const a = sub(l[joint], l[start]),
          b = sub(l[end], l[joint]);
        const flex = angle(a, b);
        flag(joint + "Stretch", Math.max(size(a), size(b)) - (joint === "elbow" ? 33 : 46));
        flag(joint, 5 - flex);
        flag(joint + "Fold", flex - 157);
        if (joint === "elbow") flag("shrink", 24 - Math.min(size(a), size(b)));

        if (previous) {
          const f = previous.limbs[j],
            x = sub(f[joint], f[start]),
            y = sub(f[end], f[joint]);
          flag(joint + "Flip", angle(cross(a, b), cross(x, y)) - 54);
          flag(joint + "Step", Math.abs(flex - angle(x, y)) - 34);
        }
      }
    }
    previous = p;
  }
}
console.log(JSON.stringify(failures));
console.log(count, "clips;", frames, "frames;", Object.keys(failures).length, "failures");
if (Object.keys(failures).length) process.exitCode = 1;
