import { shoeFrame, soleHeight } from "./foot-rig.mjs";
// Geometric regression checks in the same cm-space the offline trainer uses.
import { rigFrames } from "./athlete.mjs";
import { included, exercises } from "./strength-motion.mjs";
import { writeFileSync } from "node:fs";
process.env.CHECK_MOTION = "1";
const { figure, durations, resetCuts } = await import("./render-drills.mjs");
const sub = (a, b) => a.map((x, i) => x - b[i]),
  add = (a, b) => a.map((x, i) => x + b[i]),
  scale = (a, k) => a.map((x) => x * k),
  dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0),
  len = (a) => Math.hypot(...a),
  dist = (a, b) => len(sub(a, b)),
  unit = (a) => scale(a, 1 / (len(a) || 1));
const angle = (a, b) => (180 / Math.PI) * Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b)))));
const clamp = (x) => Math.max(0, Math.min(1, x));
const dseg = (c, a, b) => {
  const ab = sub(b, a);
  return dist(c, add(a, scale(ab, clamp(dot(sub(c, a), ab) / (dot(ab, ab) || 1)))));
};
const report = {},
  failures = {};
const maxima = { ankleDegrees: 0, shoeStepDegrees: 0, attachmentGapCm: 0 };
const record = (k, n) => {
  maxima[k] = Math.max(maxima[k], +n.toFixed(3));
  return n;
};
let frames = 0;
for (const [id, sec] of Object.entries(durations)) {
  if (!included.includes(id) && !exercises.has(id) && !id.startsWith("bsc")) continue;
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue;
  const n = Math.round(sec * 30);
  const seq = Array.from({ length: n }, (_, i) => figure(id, i / n, true)),
    models = rigFrames(seq, resetCuts.has(id));
  const worst = {};
  const floorPress = /^(pushup|kneepush|slowpush|scap|up.*PushUp|bsc(174|456|457|458))$/.test(id);
  for (let i = 0; i < n; i++) {
    const p = seq[i],
      j = (i + n - 1) % n,
      a = seq[j],
      m = models[i],
      prev = models[j];
    function note(k, d, limb) {
      if (!Number.isFinite(d)) throw Error(id + " " + i + " " + k);
      if (d > 0.01 && (!worst[k] || worst[k][0] < d)) worst[k] = [+d.toFixed(2), i, limb];
    }
    frames++;
    if (i || !resetCuts.has(id)) {
      for (const [bone, mat] of Object.entries(m)) {
        note("roll", angle(mat[2], prev[bone][2]) - 35, bone);
        note("swing", angle(mat[1], prev[bone][1]) - 35, bone);
      }
    }
    for (const [idx, l] of p.limbs.entries()) {
      const f = seq[0].limbs[idx],
        other = p.limbs[1 - idx];
      const shoe = shoeFrame(p, l);
      const shin = unit(sub(l.knee, l.foot));
      for (const key of ["x", "y", "z"]) note("basis", Math.abs(len(shoe[key]) - 1), idx);
      if (id === "flKneelTall") note("instep", shoe.z[2] + 0.72, idx);
      if (id === "flSideLyingOpen") note("lateral", 0.8 - shoe.x[1], idx);
      if (id === "flProneCurl" && shin[1] < -0.8) note("curl", shoe.z[2] + 0.55, idx);
      if (id === "flProneCurl" && idx === 1) note("restingLeg", dist(l.foot, f.foot) - 0.1, idx);
      if (id === "flSideLyingOpen" && idx === 1 && l.wrist[2] < -40)
        note("gaze", 0.8 - m.head[3][1], idx);
      note("elbowFloor", 4 - l.elbow[1], idx);
      note("wristFloor", 2 - l.wrist[1], idx);
      if (id === "climber" || id === "flPlankCross") {
        note(
          "toeContact",
          Math.min(
            ...p.limbs.map((a) => {
              const frame = shoeFrame(p, a);
              const ground = frame.center[1] - soleHeight(frame);
              const shift = Math.hypot(a.foot[0] - a.s * 14, a.foot[2] + 81.39);
              return Math.max(ground, shift);
            }),
          ) - 0.1,
          idx,
        );
      }
      note("kneeFloor", 5.5 - l.knee[1], idx);
      note(
        "backbend",
        -dot(
          sub(l.knee, scale(add(l.foot, l.pelvis), 0.5)),
          unit([
            p.across[1] * shin[2] - p.across[2] * shin[1],
            p.across[2] * shin[0] - p.across[0] * shin[2],
            p.across[0] * shin[1] - p.across[1] * shin[0],
          ]),
        ) - 4,
        idx,
      );
      note("lift", record("attachmentGapCm", dist(l.foot, shoe.center)) - 0.06, idx);
      note("ankle", record("ankleDegrees", angle(shoe.y, shin)) - 58, idx);
      note("reverse", angle(shoe.x, p.across) - 82, idx);
      if (i || !resetCuts.has(id)) {
        const last = shoeFrame(a, a.limbs[idx]);
        for (const key of ["x", "y", "z"])
          note("snap", record("shoeStepDegrees", angle(shoe[key], last[key])) - 30, idx);
      }
      if (floorPress) {
        const limb = /Knee|kneepush/.test(id) ? "knee" : "foot";
        note("slide", dist(l[limb], f[limb]) - 0.3, idx);
        if (id !== "bsc456") note("palm", dist(l.wrist, f.wrist) - 0.3, idx);
        if (id !== "upWallPushUp") note("elbow", l.elbow[2] - (l.shoulderP[2] + l.wrist[2]) * 0.5 - 1, idx);
      }
      if (i || !resetCuts.has(id))
        for (const k of ["elbow", "knee", "wrist", "foot"]) {
          note("step", dist(l[k], a.limbs[idx][k]) - 17, k + idx);
        }
      if (!l.load) continue;
      for (const sign of [-1, 1]) {
        const c = add(l.wrist, scale(unit(l.load), sign * 10));
        for (const leg of p.limbs) {
          note("thigh", 16 - dseg(c, leg.pelvis, leg.knee), idx);
          note("shin", 12 - dseg(c, leg.knee, leg.foot), idx);
        }
        if (other.load)
          for (const k of [-10, 10])
            note("weights", 11.5 - dist(c, add(other.wrist, scale(unit(other.load), k))), idx);
      }
    }
  }
  report[id] = worst;
  if (Object.keys(worst).length) failures[id] = worst;
}
const stats = {};
for (const v of Object.values(report)) for (const k of Object.keys(v)) stats[k] = (stats[k] || 0) + 1;
writeFileSync("dist/court-athlete/contact-report.json", JSON.stringify(report, null, 1));
console.log(JSON.stringify({ clips: Object.keys(report).length, frames, stats, maxima }));
if (Object.keys(failures).length) process.exitCode = 1;
