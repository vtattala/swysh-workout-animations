import { readFileSync } from "node:fs";
import { shoeFrame, soleHeight, shells } from "./foot-rig.mjs";
import { exercises, included } from "./strength-motion.mjs";
// Test authored positions in centimetres, before projection. Two overlapping pixels need not collide in space.
process.env.CHECK_MOTION = "1";
const { figure, durations } = await import("./render-drills.mjs");
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const on = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const errors = {};
const { spawnSync } = await import("node:child_process");
let frames = 0;
function check(id, k, delta) {
  if (delta > 0.01) (errors[id] ??= {})[k] = Math.max(errors[id]?.[k] || 0, +delta.toFixed(2));
}
for (const [id, sec] of Object.entries(durations)) {
  if (!included.includes(id) && !exercises.has(id) && !id.startsWith("bsc")) continue;
  if (process.env.GROUP && !id.startsWith(process.env.GROUP)) continue;
  const n = Math.round(sec * 30);
  const scene = process.argv.includes("--verify-scenes")
    ? JSON.parse(readFileSync("dist/court-athlete/" + id + ".json", "utf8")).frames
    : null;
  if (scene && scene.length !== n) throw Error(id + ": stale scene duration");
  for (let i = 0; i < n; i++) {
    const pose = figure(id, i / n, true);
    frames++;
    for (const [index, { pelvis, knee, foot, wrist, elbow, shoulderP }] of pose.limbs.entries()) {
      const b = pose.limbs[1 - index];
      if (![pelvis, knee, foot, wrist, elbow, shoulderP].flat().every(Number.isFinite))
        throw Error(id + " invalid joint");
      if (id === "bsc230" || id === "bsc231") {
        const pad = pose.gym.find(([kind, , w]) => kind === "box" && w === 49);
        if (!pad) throw Error(id + " missing knee support");
        check(id, "pad contact", Math.abs(knee[1] - pad[1][1] - pad[3] / 2 - 6));
        check(id, "shin clearance", knee[1] - foot[1] - 3);
      }
      if (id === "bsc212") check(id, "neutral handle", 1 - (pose.limbs[index].closed?.[1] ?? 0));
      check(id, "compress", 39 - Math.min(distance(pelvis, knee), distance(knee, foot)));
      check(id, "stretch", Math.max(distance(pelvis, knee), distance(knee, foot)) - 46);
      const frame = shoeFrame(pose, pose.limbs[index]);
      if (scene) {
        // Read back the actual shoe props fed to the shader. Catch stale
        // exports and renderer regressions even if the logical pose passes.
        const [dy, dz, rx, ry, rz, mat] = shells[0];
        const origin = frame.center.map((v, j) => v + dy * frame.y[j] + dz * frame.z[j]);
        const reference = [
          1,
          mat,
          ...origin,
          ...frame.x.map((v) => v * rx),
          ...frame.y.map((v) => v * ry),
          ...frame.z.map((v) => v * rz),
        ];
        const found = scene[i].props.some((part) =>
          reference.every((v, j) => Math.abs(v - part[j]) < 0.0001),
        );
        if (!found) check(id, "outsole", 1);
      }
      check(id, "floor", soleHeight(frame) - frame.center[1]);
      check(id, "arm", Math.max(distance(elbow, wrist), distance(shoulderP, elbow)) - 33);
      for (const t of [-3, 4, 10, 15]) {
        const xyz = frame.center.map((v, j) => v + frame.z[j] * t - 2 * frame.y[j]);
        for (let k = 0; k <= 10; k++) check(id, "shoe", 10.9 - distance(xyz, on(b.knee, b.foot, k / 10)));
      }
    }
  }
  if (process.argv.includes("--verify-videos")) {
    const result = spawnSync(
      process.env.FFMPEG || "ffmpeg",
      [
        "-loglevel",
        "error",
        "-xerror",
        "-i",
        "assets/workouts/" + id + ".mp4",
        "-progress",
        "pipe:1",
        "-f",
        "null",
        "-",
      ],
      { encoding: "utf8", windowsHide: true },
    );
    const actual = Number([...result.stdout.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1]);
    if (result.status !== 0 || actual !== n)
      throw Error(id + ": decoded " + actual + " frames, expected " + n + " " + result.stderr);
  }
}
console.log(
  JSON.stringify(errors),
  frames,
  "frames",
  included.length + exercises.size + Object.keys(durations).filter((id) => id.startsWith("bsc")).length,
  "demos",
);
if (Object.keys(errors).length) process.exitCode = 1;
