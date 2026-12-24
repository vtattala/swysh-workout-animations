// Offline studio regression: one complete centre chop, including the loop seam.
// Coordinates are centimetres. These bounds test the animation, not a user's joints.
import assert from "node:assert/strict";
process.env.CHECK_MOTION = "1";
const { figure, durations } = await import("./render-drills.mjs");
const n = Math.round(durations.swingchop * 30);
const poses = Array.from({ length: n }, (_, i) => figure("swingchop", i / n, true));
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dist = (a, b) => Math.hypot(...sub(a, b));
const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u];
const degrees = (a, b) =>
  (Math.atan2(
    Math.hypot(...cross(a, b)),
    a.reduce((sum, x, i) => sum + x * b[i], 0),
  ) *
    180) /
  Math.PI;
const bendPlane = (l) => cross(sub(l.elbow, l.shoulderP), sub(l.wrist, l.elbow));
const firstFailure = {};
const check = (ok, message, frame) => {
  if (!ok) firstFailure[message] ??= frame;
};
const low = poses.reduce((a, b) => (a.balls[0][1] < b.balls[0][1] ? a : b));
const high = poses.reduce((a, b) => (a.balls[0][1] > b.balls[0][1] ? a : b));
check(high.balls[0][1] > high.shoulder[1] + 35, "raise above head", poses.indexOf(high));
check(low.shoulder[2] > low.hip[2] + 16 && low.hip[2] < high.hip[2] - 8, "hinge back", poses.indexOf(low));
check(low.balls[0][1] < low.hip[1] && low.hip[1] < high.hip[1] - 10, "lower with hips", poses.indexOf(low));
for (const [i, p] of poses.entries()) {
  const prev = poses[(i + n - 1) % n];
  const [ball] = p.balls;
  check(Math.abs(ball[0]) < 4 && dist(ball, prev.balls[0]) < 17, "continuous centred swing", i);
  for (const [k, l] of p.limbs.entries()) {
    const arm = degrees(sub(l.elbow, l.shoulderP), sub(l.wrist, l.elbow));
    const knee = degrees(sub(l.knee, l.pelvis), sub(l.foot, l.knee));
    check(arm >= 4 && knee >= 4, "avoid locked elbows and knees", i);
    check(degrees(bendPlane(l), bendPlane(prev.limbs[k])) < 35, "elbow bend plane flipped", i);
    check(l.s * l.foot[0] > 22 && dist(l.foot, poses[0].limbs[k].foot) < 0.5, "wide planted feet", i);
    check(l.knee[2] > (l.foot[2] + l.pelvis[2]) / 2, "knee bending backwards", i);
    const radius = dist(l.wrist, ball);
    check(radius > 9 && radius < 16.5 && l.s * (l.wrist[0] - ball[0]) > 6, "grip both sides", i);
    if (p === low)
      check(Math.abs(ball[2] - l.knee[2]) < 20 && l.s * (l.knee[0] - ball[0]) > 17, "between thighs", i);
  }
}
assert.deepEqual(firstFailure, {}, "Centre chop: first failing frame for each motion constraint");
console.log("Centre medicine ball chop:", n, "frames passed");
