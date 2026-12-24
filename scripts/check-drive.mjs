// Sample the baked sequence in court space, not the camera projection.
import assert from "node:assert/strict";
process.env.CHECK_MOTION = "1";
const { figure, durations } = await import("./render-drills.mjs");
const { shoeFrame, soleHeight } = await import("./foot-rig.mjs");
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const len = (v) => Math.hypot(...v);
for (const id of ["loDiagonalAcceleration", "loAccelerationToControlledStop", "burst"]) {
  const n = Math.round(durations[id] * 30);
  const seq = Array.from({ length: n }, (_, i) => figure(id, i / n, true));
  const path = sub(seq.at(-1).hip, seq[0].hip);
  path[1] = 0;
  const f = path.map((v) => v / len(path));
  assert.ok(len(path) > 150, id + ": travel through two strides");
  if (id === "loDiagonalAcceleration") assert.ok(f[0] > 0.4 && f[2] > 0.65, "diagonal lane");
  let plants = 0,
    drive = 0;
  for (const [i, p] of seq.entries()) {
    const next = seq[i + 1];
    if (!next) break;
    const front = dot(sub(p.shoulder, p.hip), f);
    if (front > 19) drive++;
    for (const [k, l] of p.limbs.entries()) {
      const sole = shoeFrame(p, l);
      if (sole.center[1] - soleHeight(sole) < 0.15 && len(sub(l.foot, next.limbs[k].foot)) < 0.1) plants++;
      const arm = sub(l.elbow, l.shoulderP),
        forearm = sub(l.wrist, l.elbow);
      assert.ok(len(arm) > 28 && len(forearm) > 28, id + ": arm shortened at " + i);
      assert.ok(Math.abs(dot(arm, p.across)) < 10, id + ": arm splayed at " + i);
      assert.ok(len(sub(l.foot, l.knee)) < 45.5, id + ": leg stretched at " + i);
    }
  }
  const screen = seq[0].yaw + Math.atan2(f[0], f[2]);
  if (id === "loDiagonalAcceleration") assert.ok(screen > 0.49 && screen < 0.71, "camera masks diagonal");
  else assert.ok(screen > 0.94, "show straight drive separately");
  assert.ok(plants >= n * 0.36 && drive > n * 0.25, id + ": missing contacts or lean");
  console.log(id, n, "frames", plants, "planted samples");
}
