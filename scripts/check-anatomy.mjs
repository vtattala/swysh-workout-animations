// Check the coached, shoe-fitted poses used by the studio, without rendering.
import assert from "node:assert/strict";
import { shoeFrame, soleHeight } from "./foot-rig.mjs";
process.env.CHECK_MOTION = "1";
const { figure, durations } = await import("./render-drills.mjs");

const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const dist = (a, b) => Math.hypot(...sub(a, b));
const horizontal = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
function angle(a, b) {
  const cosine = dot(a, b) / (Math.hypot(...a) * Math.hypot(...b));
  return (180 / Math.PI) * Math.acos(Math.max(-1, Math.min(1, cosine)));
}
function gap(point, a, b) {
  const line = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(point, a), line) / dot(line, line)));
  return dist(
    point,
    a.map((x, i) => x + t * line[i]),
  );
}
function ground(p, l) {
  const shoe = shoeFrame(p, l);
  return shoe.center[1] - soleHeight(shoe);
}

const failures = new Map();
let frames = 0;
function check(ok, cue, i) {
  if (!ok && !failures.has(cue)) failures.set(cue, i);
}
function sample(id) {
  const n = Math.round(30 * durations[id]);
  assert.ok(n > 0, id + " missing duration");
  frames += n;
  return Array.from({ length: n }, (_, i) => figure(id, i / n, true));
}

const spider = sample("spider");
const drives = new Set();
for (const [i, p] of spider.entries()) {
  for (const [j, l] of p.limbs.entries()) {
    const { shoulderP, elbow, wrist, pelvis, knee, foot } = l;
    check(horizontal(shoulderP, elbow) < 3 && elbow[1] <= 6 && wrist[1] <= 6, "spider forearm base", i);
    check(gap(knee, shoulderP, elbow) >= 14 && gap(knee, elbow, wrist) >= 14, "spider knee hits arm", i);
    if (knee[2] <= pelvis[2]) continue;
    check(l.s * (knee[0] - shoulderP[0]) >= 6, "spider knee inside torso", i);
    const support = p.limbs[1 - j];
    check(ground(p, support) < 0.8 && dist(support.foot, support.pelvis) >= 85, "spider support leg", i);
    if (dist(knee, elbow) < 34) {
      const bend = angle(sub(pelvis, knee), sub(foot, knee));
      check(bend >= 30 && bend <= 92, "spider knee flexion", i);
      drives.add(l.s);
    }
  }
}
check(drives.has(-1) && drives.has(1), "spider must drive both knees toward their own elbow", "cycle");

const fly = sample("fly");
let raised = false;
for (const [i, p] of fly.entries()) {
  // Bench top in studio.mjs: y=39, width=34, z=-30 +/-23. Allow for the seated hip padding.
  const [x, y, z] = p.hip;
  check(Math.abs(x) <= 8 && z >= -47 && z <= -12 && y - 39 >= 9 && y - 39 <= 17, "fly bench seat", i);
  const spine = sub(p.shoulder, p.hip);
  check(spine[2] > 35 && angle(p.face, spine) < 18, "fly forward hinge and neutral neck", i);
  check(dist(p.hip, fly[0].hip) < 1 && dist(p.shoulder, fly[0].shoulder) < 2, "fly steady torso", i);
  for (const l of p.limbs) {
    check(ground(p, l) < 0.4 && l.foot[2] > 3, "fly shoes planted ahead of bench", i);
    const bend = angle(sub(l.shoulderP, l.elbow), sub(l.wrist, l.elbow));
    check(bend > 130 && bend < 178, "fly soft elbows", i);
    assert.ok(l.load, "fly missing dumbbell");
    // Plate centres are 10 cm along the handle; each disc has an 8.22 cm outer radius.
    for (const offset of [-10, 10]) {
      const c = l.wrist.map((v, k) => v + (offset * l.load[k]) / Math.hypot(...l.load));
      check(c[1] > 8.22 && (c[2] > 2 || Math.abs(c[0]) > 26 || c[1] > 48), "fly plate vs floor/bench", i);
      for (const leg of p.limbs) {
        check(gap(c, leg.pelvis, leg.knee) >= 16 && gap(c, leg.knee, leg.foot) >= 13, "fly plate vs leg", i);
        const toe = leg.foot.map((v, k) => v + 13 * shoeFrame(p, leg).z[k]);
        check(gap(c, leg.foot, toe) >= 15, "fly plate vs shoe", i);
      }
    }
  }
  raised ||= p.limbs.every(
    ({ s, elbow, shoulderP, wrist }) =>
      s * (wrist[0] - shoulderP[0]) > 44 &&
      Math.abs(elbow[1] - shoulderP[1]) < 10 &&
      Math.abs(wrist[1] - shoulderP[1]) < 20,
  );
}
check(raised, "fly both arms open toward shoulder height", "cycle");
for (const p of [fly[0], fly.at(-1)]) {
  check(
    p.limbs.every((l) => l.shoulderP[1] - l.wrist[1] > 48 && horizontal(l.shoulderP, l.wrist) < 22),
    "fly lower beneath shoulders",
    "cycle",
  );
}

const side = sample("flSidePlankElbow");
for (const [i, p] of side.entries()) {
  const [base, top] = [...p.limbs].sort((a, b) => a.shoulderP[1] - b.shoulderP[1]);
  check(horizontal(base.shoulderP, base.elbow) < 3, "side plank shoulder over elbow", i);
  check(base.elbow[1] <= 6 && base.wrist[1] <= 6 && ground(p, base) < 1, "side plank forearm and foot", i);
  check(base.pelvis[1] > 22 && top.pelvis[1] > base.pelvis[1] + 13, "side plank lifted hips", i);
  check(
    horizontal(top.foot, base.foot) < 10 && top.foot[1] - base.foot[1] >= 11,
    "side plank stacked feet",
    i,
  );
  for (const l of p.limbs) check(gap(l.knee, l.pelvis, l.foot) < 6, "side plank long legs", i);
  if (top.wrist[1] > top.shoulderP[1]) {
    check(gap(top.elbow, top.shoulderP, top.wrist) < 6, "side plank straight raised arm", i);
  }
}
assert.deepEqual(Object.fromEntries(failures), {}, "Movement cue failures (first frame)");
console.log(`Spiderman, seated reverse fly and forearm side plank: ${frames} poses passed.`);
