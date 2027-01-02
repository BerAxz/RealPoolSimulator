// Turns the masters of assets/sounds into what the web serves. Needs ffmpeg.
// Loops carry a piece of their other end on each side, so that the delay that
// MP3 adds never falls on the seam. apps/web/src/music.ts skips it.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";

const from = "assets/sounds",
  to = "apps/web/public/sounds",
  margin = 0.25;
mkdirSync(to, { recursive: true });
for (const file of readdirSync(from).filter((f) => f.endsWith(".wav"))) {
  const name = file.slice(0, -4),
    source = `${from}/${file}`,
    ambience = name.startsWith("amb_"),
    loop = ambience || /^(club|arena|sotano|azotea)_/.test(name);
  const long = Number(
    execFileSync("ffprobe", [
      ...["-v", "error", "-show_entries", "format=duration"],
      ...["-of", "csv=p=0", source],
    ]),
  );
  const filter = loop
    ? `[0]asplit=3[a][b][c];[a]atrim=start=${long - margin},asetpts=PTS-STARTPTS[x];[c]atrim=end=${margin}[y];[x][b][y]concat=n=3:v=0:a=1`
    : "[0]anull";
  execFileSync("ffmpeg", [
    ...["-v", "error", "-y", "-i", source, "-filter_complex", filter],
    ...["-map_metadata", "-1", "-c:a", "libmp3lame"],
    ...["-b:a", ambience ? "96k" : loop ? "160k" : "128k"],
    `${to}/${name}.mp3`,
  ]);
  console.log(name, loop ? `bucle de ${long} s` : `${long} s`);
}
