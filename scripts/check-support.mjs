// Verify world-space contact throughout the actual frame sequence, including loop seams.
import assert from "node:assert/strict";
process.env.CHECK_MOTION = "1";
const { figure, durations } = await import("./render-drills.mjs");
const bars = [
  "bsc155",
  "bsc176",
  "bsc177",
  "bsc389",
  "bsc391",
  "upBarbellBenchPress",
  "upInclineBarbellPress",
  "upNarrowGripBarbellPress",
  "upCloseGripInclineBarbellPress",
  "upBarbellFloorPress",
  "upBarbellBentOverRow",
  "upWideGripBarbellHighRow",
];
const rows = [
  "upStraightLegInvertedRow",
  "upBentKneeInvertedRow",
  "upFeetElevatedInvertedRow",
  "upWideHandInvertedRow",
  "upWideHandBentKneeRow",
];
const holds = {
  bsc155: "bar",
  bsc339: "hand",
  bsc488: "hip",
  bsc139: "heel",
  bsc327: "hand",
  bsc333: "hand",
};
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const bar = (p) => p.gym.find((x) => x[0] === "iron" && x[3])[1];
const ids = new Set([
  ...bars,
  ...rows,
  ...Object.keys(holds),
  "flBearCrawl",
  "flBearLateral",
  "flPlankJackStep",
]);
let frames = 0;
for (const id of ids) {
  const n = Math.round(30 * durations[id]);
  const poses = Array.from({ length: n }, (_, i) => figure(id, i / n, true));
  const start = poses[0],
    mid = poses[Math.floor(n / 2)];
  const hand = (p) => p.limbs[0].wrist;
  const width = (p) => distance(hand(p), p.limbs[1].wrist);
  const point = (p) => ({ bar, hand, heel: (p) => p.limbs[0].foot, hip: (p) => p.hip })[holds[id]](p);
  if (holds[id]) assert.ok(distance(point(start), point(mid)) > 5, id + " missing setup");
  if (id === "bsc155") assert.ok(bar(mid)[1] < bar(start)[1] - 30, "pause near chest");
  if (rows.includes(id)) assert.ok(mid.shoulder[1] > start.shoulder[1] + 30, id + " missing pull");
  const travels = [0, 0];
  for (const [i, p] of poses.entries()) {
    frames++;
    const prev = poses[(i + n - 1) % n],
      label = id + " frame " + i;
    if (holds[id] && i / n >= 0.4 && i / n <= 0.6)
      assert.ok(distance(point(mid), point(p)) < 0.1, label + " drifting hold");
    if (bars.includes(id)) {
      assert.ok(Math.abs(width(p) - width(start)) < 0.05, label + " changing grip");
      for (const l of p.limbs)
        assert.ok(distance(l.wrist.slice(1), bar(p).slice(1)) < 0.1, label + " missing bar");
    }
    const delta = (j, k) => distance(p.limbs[j][k], prev.limbs[j][k]);
    for (const [j, l] of p.limbs.entries()) {
      if (rows.includes(id))
        for (const k of ["wrist", "foot"])
          assert.ok(distance(l[k], start.limbs[j][k]) < 0.2, label + " slipping " + k);
      if (id.startsWith("fl")) {
        const arm = delta(j, "wrist"),
          leg = delta(1 - j, "foot");
        travels[1 - j] += leg;
        if (id === "flPlankJackStep")
          assert.ok(
            arm < 0.01 && Math.min(leg, delta(j, "foot")) < 0.01,
            label + " jumping instead of stepping",
          );
        else assert.equal(arm > 0.01, leg > 0.01, label + " crawl diagonal");
      }
    }
  }
  if (id.startsWith("fl")) assert.ok(Math.min(...travels) > 18, id + " both sides must move");
}
console.log(
  ids.size + " demos, " + frames + " frames: grips, holds, supported rows and floor sequences passed.",
);
