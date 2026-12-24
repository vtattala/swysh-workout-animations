// Internal review sheet using the diagnostic pose rasterizer (not the studio renderer)
import { spawnSync } from "node:child_process";
process.env.CHECK_MOTION = "1";
const { figure, buf } = await import("./render-drills.mjs");
const [tag, col, times, ...ids] = process.argv.slice(2);
const phases = times.split(",").map(Number),
  w = 1088 / 4,
  h = 816 / 4,
  width = w * Number(col),
  height = h * Math.ceil((ids.length * phases.length) / col),
  sheet = Buffer.alloc(width * height * 3);
let n = 0;
for (const id of ids)
  for (const t of phases) {
    figure(id, t);
    const x = (n % col) * w,
      y = Math.floor(n / col) * h;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++)
        for (let a = 0; a < 3; a++)
          sheet[3 * ((y + j) * width + x + i) + a] = buf[3 * (4 * j * 1088 + 4 * i) + a];
    n++;
  }
const r = spawnSync(
  process.env.FFMPEG || "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "rawvideo",
    "-pixel_format",
    "rgb24",
    "-video_size",
    width + "x" + height,
    "-i",
    "-",
    "-frames:v",
    "1",
    "dist/court-athlete/" + tag + ".png",
  ],
  { input: sheet },
);
if (r.status !== 0) throw Error(String(r.stderr));
