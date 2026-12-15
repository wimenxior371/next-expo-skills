#!/usr/bin/env bun
/**
 * Add an ElevenLabs voiceover to a screen recording, driven by an SRT narration script.
 *
 * For every SRT cue it generates one speech clip via the ElevenLabs REST API, places each
 * clip at its cue's start time and muxes the mix onto the video with ffmpeg. The video
 * stream is copied untouched; the output lands next to the input as <video>-narrated.<ext>.
 *
 * Usage:
 *   ELEVENLABS_API_KEY=... bun run narrate.ts <video> <srt> [output]
 *   bun run narrate.ts --dry-run <video> <srt>   # parse and list cues only, no API calls
 *
 * Environment:
 *   ELEVENLABS_API_KEY   required (narration text is sent to the ElevenLabs service)
 *   ELEVENLABS_VOICE_ID  optional, defaults to "21m00Tcm4TlvDq8ikWAM" (Rachel)
 *   ELEVENLABS_MODEL_ID  optional, defaults to "eleven_multilingual_v2"
 *
 * Requires ffmpeg + ffprobe on PATH. Clips are cached in a .narration-cache folder next
 * to the SRT (keyed by cue text + voice + model), so re-runs after retiming are free; a
 * changed cue text regenerates only that clip. The script warns when a clip is longer than
 * the window to the next cue, so overlapping narration is caught before anyone listens to it.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';

interface Cue {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
}

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function parseTimestamp(value: string): number {
  const match = value.trim().match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!match) fail(`bad SRT timestamp: "${value}"`);
  const [, h, m, s, ms] = match;
  return ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(ms);
}

function parseSrt(path: string): Cue[] {
  const blocks = readFileSync(path, 'utf8').replace(/\r/g, '').trim().split(/\n\n+/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n');
    const timing = lines.find((line) => line.includes('-->'));
    if (!timing) continue;
    const [start, end] = timing.split('-->');
    const text = lines
      .slice(lines.indexOf(timing) + 1)
      .join(' ')
      .trim();
    if (!text) continue;
    cues.push({
      index: cues.length + 1,
      startMs: parseTimestamp(start),
      endMs: parseTimestamp(end),
      text,
    });
  }
  if (cues.length === 0) fail(`no cues found in ${path}`);
  return cues;
}

function formatMs(ms: number): string {
  return `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}

function run(cmd: string[]): string {
  const proc = spawnSync(cmd[0], cmd.slice(1), { encoding: 'utf8' });
  if (proc.status !== 0) fail(`${cmd[0]} failed:\n${proc.stderr}`);
  return proc.stdout;
}

function mediaDurationMs(path: string): number {
  const out = run([
    'ffprobe',
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    path,
  ]);
  return Math.round(Number(out.trim()) * 1000);
}

async function synthesize(cue: Cue, cacheDir: string, voiceId: string, modelId: string) {
  const key = createHash('sha256').update(`${voiceId}|${modelId}|${cue.text}`).digest('hex');
  const clipPath = join(cacheDir, `${key.slice(0, 16)}.mp3`);
  if (existsSync(clipPath)) return clipPath;

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) fail('ELEVENLABS_API_KEY is not set');
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cue.text, model_id: modelId }),
    },
  );
  if (!response.ok)
    fail(`ElevenLabs cue ${cue.index}: HTTP ${response.status} ${await response.text()}`);
  writeFileSync(clipPath, new Uint8Array(await response.arrayBuffer()));
  return clipPath;
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const [videoPath, srtPath, outputArg] = args.filter((a) => a !== '--dry-run');
if (!videoPath || !srtPath) {
  fail('usage: bun run narrate.ts [--dry-run] <video> <srt> [output]');
}
if (!existsSync(videoPath)) fail(`video not found: ${videoPath}`);
if (!existsSync(srtPath)) fail(`srt not found: ${srtPath}`);

const cues = parseSrt(srtPath);
console.log(`${srtPath}: ${cues.length} cues`);
for (const cue of cues) {
  console.log(`  ${cue.index}. [${formatMs(cue.startMs)} -> ${formatMs(cue.endMs)}] ${cue.text}`);
}
if (dryRun) process.exit(0);

for (const tool of ['ffmpeg', 'ffprobe']) {
  if (spawnSync(tool, ['-version']).status !== 0) fail(`${tool} not found on PATH`);
}

const voiceId = process.env.ELEVENLABS_VOICE_ID ?? '21m00Tcm4TlvDq8ikWAM';
const modelId = process.env.ELEVENLABS_MODEL_ID ?? 'eleven_multilingual_v2';
const cacheDir = join(dirname(srtPath), '.narration-cache');
mkdirSync(cacheDir, { recursive: true });

const videoDurationMs = mediaDurationMs(videoPath);
const clips: { cue: Cue; path: string; durationMs: number }[] = [];
for (const cue of cues) {
  const clipPath = await synthesize(cue, cacheDir, voiceId, modelId);
  const durationMs = mediaDurationMs(clipPath);
  clips.push({ cue, path: clipPath, durationMs });

  // A clip may run past its own cue's end (SRT windows are generous by design), but it must
  // not run into the next cue's start, or past the end of the video.
  const limitMs = cues[cue.index]?.startMs ?? videoDurationMs;
  const overrunMs = cue.startMs + durationMs - limitMs;
  const status = overrunMs > 0 ? `OVERRUNS next cue by ${(overrunMs / 1000).toFixed(1)}s` : 'ok';
  console.log(
    `  cue ${cue.index}: clip ${(durationMs / 1000).toFixed(1)}s at ${formatMs(cue.startMs)} - ${status}`,
  );
}

const ext = extname(videoPath) || '.mov';
const output =
  outputArg ?? join(dirname(videoPath), `${basename(videoPath, ext)}-narrated${ext}`);

// One adelay per clip shifts it to its cue start; amix overlays them all on one track.
const inputs = clips.flatMap((clip) => ['-i', clip.path]);
const delays = clips
  .map((clip, i) => `[${i + 1}:a]adelay=${clip.cue.startMs}|${clip.cue.startMs}[a${i}]`)
  .join(';');
const mixInputs = clips.map((_, i) => `[a${i}]`).join('');
const filter = `${delays};${mixInputs}amix=inputs=${clips.length}:normalize=0[voice]`;

run([
  'ffmpeg',
  '-y',
  '-v',
  'error',
  '-i',
  videoPath,
  ...inputs,
  '-filter_complex',
  filter,
  '-map',
  '0:v',
  '-map',
  '[voice]',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  output,
]);
console.log(`wrote ${output} (${(mediaDurationMs(output) / 1000).toFixed(1)}s)`);
