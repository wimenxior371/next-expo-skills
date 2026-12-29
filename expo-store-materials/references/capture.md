# Native capture

## Set up once

Use Argent in the background. Check `argent run list-devices` and local `argent run <tool> --help` for device and interaction options. Prefer existing background sessions. On this Mac reuse the shared iPhone 17, iPhone SE and iPad Pro 11-inch (M5) as applicable. Target a specific UDID or Android serial throughout. Keep Simulator.app closed when possible. Use `xcrun simctl boot "$UDID"` for a shut-down iOS device and `xcrun simctl bootstatus "$UDID" -b` to wait. For Android use existing AVDs with `-no-window` if a background launch is needed. Avoid changing someone else's active device session.

Identify the correct bundle ID, build variant and Metro port before launching. Use the project's preview or release build when available. For a dev client, keep the app UI representative of release and hide dev menus, overlays, copy outlines, performance panels and demo controls. Use a sanctioned sample account with believable data. Never capture real account identifiers, precise private locations, tokens or one-time codes.

## Capture a pilot

1. Map each planned filename to a reachable state and a caption. Prepare repeatable sample data and a starting route. Check that a second device restores the same content after sign-in. Keep capture notes outside the public images.
2. Select the language in the app or via its supported locale override, restart if needed and check actual labels, dates and units. Navigate with Argent using the current screen hierarchy. Recheck tap targets after a device or language change.
3. Wait for fonts, maps, tiles, images and transitions to settle. Dismiss temporary banners and keyboards unless essential. Normalize distracting status indicators with reversible controls where available. Preserve the original device settings for restoration.
4. Save a full-resolution PNG. Argent's interaction previews can be downscaled. Pass `--scale 1` explicitly and check the first file before repeating.

```sh
mkdir -p "$SOURCE/screenshots/en-iphone"
shot="$SOURCE/screenshots/en-iphone/01-home.png"
argent run screenshot --udid "$UDID" --scale 1 --out "$shot"
sips -g pixelWidth -g pixelHeight "$shot"
```

For a native capture fallback, use `xcrun simctl io "$UDID" screenshot --type=png "$shot"` or `adb -s "$SERIAL" exec-out screencap -p > "$shot"` with the matching output path. Check for a nonempty decodable image.

## Repeat and curate

- Use `screenshots/<lang>-<device>/01-home.png` through `NN-<scene>.png`. Device keys are `iphone`, `ipad`, `android`, `android-tab7in`, `android-tab10in`. Capture actual tablet layouts. If a target device is unavailable, identify the gap and finish the independent work.
- Capture more candidates than needed in a scratch directory for moving scenes. Select clear action, varied states and a payoff. Renumber final picks consistently and pair each caption with its scene. Keep excluded frames outside the package.
- Match native pixel dimensions to the console slot. For example, 1206 × 2622 and 1320 × 2868 can belong to different iPhone slots. Check the slot before resizing. For a larger canvas, place the complete capture proportionally in a branded layout. Keep the source unchanged. Label the actual device used in the handoff.
- Restore any changed status bar, language or emulator settings. Stop only processes started for the capture that are no longer needed.
