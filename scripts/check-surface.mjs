// Test the actual studio palette, not just end points. The biceps, elbows
// and thighs should not twist inside-out when a limb passes the torso axis.
import assert from "node:assert/strict";
import { rigFrames } from "./athlete.mjs";
import { exercises, included } from "./strength-motion.mjs";
process.env.CHECK_MOTION = "1";
const { figure, durations, resetCuts } = await import("./render-drills.mjs");
const dot = (v, w) => v.reduce((a, x, i) => a + x * w[i], 0);
const unit = (v) => v.map((x) => x / (Math.hypot(...v) || 1));
const clips = process.argv.slice(2);
const issues = {};
const expect = (key, cause, i, ok) => {
  if (!ok) (issues[key] ??= {})[cause] ??= i;
};
let n = 0,
  total = 0;
const selected = clips.length
  ? clips
  : Object.keys(durations).filter((id) => included.includes(id) || exercises.has(id) || id.startsWith("bsc"));
for (const id of selected) {
  const N = Math.round(30 * durations[id]),
    cut = resetCuts.has(id);
  const poses = Array.from({ length: N }, (_, j) => figure(id, j / N, true));
  const frames = rigFrames(poses, cut);
  for (const [i, m] of frames.entries()) {
    const prev = frames[(i + N - 1) % N];
    const pose = poses[i];
    if (/^bsc(319|320|321|411|412|413|424|425)$/.test(id)) {
      const [a, b] = pose.limbs;
      const grip = b.wrist.map((x, j) => x - a.wrist[j]);
      const center = b.wrist.map((x, j) => (x + a.wrist[j]) * 0.5);
      expect(id, "grip relative to chest", i, dot(unit(grip), pose.across) > 0.99);
      if (!/^bsc41[123]$/.test(id)) {
        const load = pose.gym[0][1];
        expect(id, "load in hands", i, Math.hypot(...load.map((x, j) => x - center[j])) < 0.1);
      }
      if (/^bsc(319|320|321|413)$/.test(id)) {
        for (const [j, l] of pose.limbs.entries()) {
          expect(
            id,
            "stable seated feet",
            i,
            Math.hypot(...l.foot.map((x, k) => x - poses[0].limbs[j].foot[k])) < 0.1,
          );
        }
      }
    }
    for (const side of ["_l", "_r"]) {
      for (const chain of ["thigh", "calf", "upperarm", "lowerarm"]) {
        const k = chain + side,
          b = m[k],
          a = prev[k];
        const axis = unit(b[1]);
        expect(
          id,
          "singular " + k,
          i,
          b.slice(2).every((v) => Math.abs(dot(v, axis)) < 0.001 && Math.abs(Math.hypot(...v) - 1) < 0.001),
        );
        if (i || !cut) expect(id, "roll " + k, i, dot(a[2], b[2]) > 0.35 && dot(a[3], b[3]) > 0.35);
      }
      const arm = m["upperarm" + side];
      if (dot(unit(arm[1]), unit(m.trunk[1])) > 0.94) {
        expect(id, "inside-out overhead shoulder " + side, i, dot(arm[2], m.trunk[2]) < 0.35);
      }
    }
    if (id === "flKneelOverhead") {
      const [step, base] = poses[i].limbs;
      expect(id, "half-kneeling", i, step.knee[1] > 37 && step.foot[1] < 9 && base.knee[1] < 9);
      if (i === Math.floor(0.5 * N))
        expect(
          id,
          "kneeling-side reach",
          i,
          base.wrist[1] > base.shoulderP[1] + 50 && step.wrist[1] < step.shoulderP[1],
        );
    }
  }
  n++;
  total += N;
}
console.log(n, total, Object.keys(issues).length, JSON.stringify(issues));
assert.equal(Object.keys(issues).length, 0);
