---
name: expo-narrated-demo-video
description: Produce a scripted, narrated demo video of a mobile (Expo / React Native) app - drive each scenario on the iOS simulator, record it, write the narration as a timed SRT file, then add an ElevenLabs voiceover with ffmpeg. Use for sprint demos, stakeholder walkthroughs, release notes videos, or any app screen recording that needs a voiceover or subtitles.
---

# Narrated Demo Video

Turn a list of demo scenarios into short narrated videos: one recording plus one `.srt` per scenario, then a voiceover generated from the SRT and muxed onto the video. The SRT is the single source of truth for both subtitles and narration, so retiming or rewording a line never means re-recording.

`scripts/narrate.ts` does the voiceover step. It needs `bun`, `ffmpeg` + `ffprobe`, and an `ELEVENLABS_API_KEY`.

## Pipeline

1. **Write the scenario notes** (`docs/demos/<date>.md` or similar): per scenario, what to show and how to trigger each state. See [references/scenario-notes.md](references/scenario-notes.md).
2. **Drive and record** each scenario on the simulator, logging a timestamp before every interaction.
3. **Write the SRT** from those timestamps: one cue per action, narration as the cue text.
4. **Voiceover**: `narrate.ts` turns the SRT into speech, places each clip at its cue start, and writes `<video>-narrated.<ext>`.

Steps 2 to 4 are separate on purpose: narration is added afterwards, once video and SRT are final.

## 1. Make every state reachable on demand

Retakes are cheap only if each scenario is deterministic. Before recording, make sure every state the narration talks about can be reached without a backend or manual setup:

- Mocked data mode, with a dev-only debug overlay or menu that jumps to a screen, cycles a status (`pending -> approved -> rejected`), or flips a role or a backend outcome (`success -> validationFailed`) in place.
- Show these toggles on camera and name them in the narration ("In the overlay, we tap ..."). Viewers accept a debug panel when the video says what it simulates.
- For flows that must hit a real backend (scanning, sync), use a real test account and keep reset tools at hand so the same codes or records work on every take.
- Offline behaviour: record it on a preview or release build. A Metro-connected dev build loses its packager socket when offline and misbehaves.

## 2. Record

iOS simulator, one clip per scenario:

```sh
xcrun simctl io booted recordVideo --codec=h264 --force demo1-account.mov &
REC=$!
bun -e 'console.log(Date.now())' > demo1.t0    # t0 = video 00:00:00
# ... drive the scenario ...
kill -INT $REC; wait $REC                       # SIGINT finalises the file
```

- Drive it by hand, or with an agent device tool (for example Argent, which also has its own `screen-recording-start/stop`). Before every tap, append `Date.now() - t0` and a short label to a log; those become the cue start times.
- macOS `date` has no milliseconds, hence `bun -e 'console.log(Date.now())'`.
- Leave room for the voice: hold each screen for as long as its line takes to say, plus about 1 s, before the next tap. Narration cannot be sped up later without sounding wrong, but extra hold time is easy to trim.
- Keep each scenario to about 1 to 2 minutes. Several short clips beat one long take: a mistake costs one scenario, not the whole demo.
- Android: `adb shell screenrecord /sdcard/demo.mp4` (3-minute cap per file), then `adb pull`.

## 3. Write the SRT

```srt
1
00:00:00,500 --> 00:00:06,000
A verified account with the manager role. The home screen has two actions: scan products, and redeem bonus points.

2
00:00:07,600 --> 00:00:12,800
In the overlay, we tap "Company role" and set it to employee.

3
00:00:14,000 --> 00:00:18,800
Employees can scan, but not redeem. The redeem button is gone.
```

- One cue per action or screen. The cue starts when the thing it describes appears; the first cue at about `00:00:00,500`.
- Precision of about 1 s is fine for narration, so a wall-clock log is enough. Nothing needs to be frame-accurate.
- Budget about 2.5 words per second of window up to the **next cue's start**. The voice may run past its own cue end (SRT windows can be generous), but never into the next cue.
- Narration style: simple English, short plain sentences, one or two per cue. Say what is on screen and why it matters, not how it is built. No product-name repetition (say "the app", "the account"), no "Welcome to" intro, no "End of demo" sign-off: the video just ends on the last screen.
- Keep the SRT next to the video with the same base name (`demo1-account.mov` + `demo1-account.srt`). It also plays as subtitles in any player.

## 4. Voiceover

```sh
bun run <skill-dir>/scripts/narrate.ts --dry-run demo1-account.mov demo1-account.srt   # list cues, no API calls
ELEVENLABS_API_KEY=... bun run <skill-dir>/scripts/narrate.ts demo1-account.mov demo1-account.srt
```

- Copy the script into the project (for example `docs/demos/narrate.ts`) if the team should re-run it; it has no dependencies beyond Bun.
- Output: `demo1-account-narrated.mov`, video stream copied, one AAC voice track. Pass a third argument to choose the output path.
- Each cue becomes one clip, delayed to its start time with `adelay` and mixed with `amix=normalize=0`, so levels stay as generated.
- Clips are cached in `.narration-cache/` next to the SRT, keyed by voice + model + text. Retiming re-runs cost nothing; an edited cue regenerates only that clip. Add `.narration-cache` to `.gitignore`.
- The run prints `OVERRUNS next cue by N s` for any clip too long for its window. Fix it by shortening the text or moving later cues, then re-run. Moving cues means the video must have the hold time, so this is where the padding from step 2 pays off.
- Voice and model: `ELEVENLABS_VOICE_ID` (default Rachel, `21m00Tcm4TlvDq8ikWAM`), `ELEVENLABS_MODEL_ID` (default `eleven_multilingual_v2`, which also reads non-English cues).
- Privacy: the cue text is sent to ElevenLabs. Keep real customer names, emails and internal ticket numbers out of the narration. Never commit the API key; pass it in the environment.

## Check before sharing

- Watch every narrated file once end to end. Listen for clips that start before their screen appears, and for silence while a screen changes.
- Keep narrated outputs and large recordings out of git (or in LFS); commit the scenario notes, the SRTs and the script.
- Expect engineering-demo quality, not a marketing edit: sync is good, not lip-perfect, and a retake means re-driving the flow (a few minutes per scenario).
