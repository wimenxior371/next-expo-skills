# Generate a store package

Use a working directory separate from the app. The builder uses Node.js 20+ and, for images only, Playwright with isolated headless Chromium. It reads two JSON files and local media. No app connection or account is needed once captures are ready.

## Inputs

Create `SOURCE/plan.json` like this minimal mixed package. Omit unrequested sections. For copy only use `{"listings":["en"]}`. For screenshots only, omit `listings` and use `{}` in `metadata.json` for uncaptioned native captures.

```json
{
  "theme": {"background":"#102e46","accent":"#287f83","text":"#ffffff"},
  "listings": ["en"],
  "sets": [
    {"lang":"en","device":"iphone","size":[1206,2622],"shots":["01-home","02-detail"]},
    {"lang":"en","device":"android","size":[1080,1920],"mode":"branded","shots":["01-home","02-detail"]}
  ],
  "creatives": [
    {"lang":"en","kind":"header","source":"assets/landscape.jpg"},
    {"lang":"en","kind":"search","source":"screenshots/en-iphone/02-detail.png"},
    {"lang":"en","kind":"feature","source":"assets/illustration.png"}
  ],
  "icons": {"ios":"assets/icon.png","android":"assets/icon.png"}
}
```

- One set per language/device. Each `shots` entry resolves to `SOURCE/screenshots/<lang>-<device>/<shot>.png`. Use consecutive two-digit prefixes from 01, followed by a hyphen and slug. Keys are `iphone`, `ipad`, `android`, `android-tab7in`, `android-tab10in`. The shot order determines caption order. For different scenes, override the language defaults with a `captions` array on that set.
- `size` is the intended output in pixels, width first. The default `native` requires an exact match and re-exports the entire image as opaque RGB. `branded` fits the full interface into the selected canvas with a caption. Example branded canvases include 1320 × 2868 for iPhone and 2064 × 2752 for iPad. For Play check the device-specific aspect and size in [Google's guide](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en). A phone capture may be too tall for direct use.
- A set with `"lang":"cs","ui":"en"` reads English captures and uses Czech marketing text. Use this only when English UI is intentional. For explicitly requested iOS-based Play drafts add `"mode":"branded","from":"iphone"` to the Android phone set or `"from":"ipad"` to a tablet set. They land under `android/ios-based-drafts/`.
- Use a local PNG, JPEG or self-contained SVG in `SOURCE/assets/` with simple slug filenames. For icons use finished square masters at 1024 px or larger, with the desired background. Avoid masked launcher previews. The builder exports 1024 px for iOS and 512 px for Android. For artwork use a brand illustration or a same-platform screenshot. The historical Apple header and search canvases default to 3840 × 1646 and 3840 × 2560. Override individual creative `size` to match the requested template. The Play feature canvas is 1024 × 500.
- Theme values use six-digit hex colors. For a distinctive brand treatment, copy the scripts together into a working directory and adapt `layouts.mjs`. Keep any additional fonts, wordmarks or scenery local, copy them into the package and verify their relative paths. Preserve modifications for future renders.

Create `SOURCE/metadata.json` with one entry per language. Use actual app content in place of this illustrative copy.

```json
{
  "en": {
    "locale":"en-GB",
    "title":"Trail Notes",
    "subtitle":"Plan your next walk",
    "short":"Save a walking route and revisit your favourite places.",
    "promo":"Find a route for the weekend and save the stops you want to visit.",
    "description":"Browse walking routes, view each stop on the map and save favourites for later.",
    "keywords":"walking,hiking,map,paths,favourites",
    "headline":"A walk worth saving",
    "captions":["Find a walk","Explore the route"],
    "alt":"An illustrated walking trail winds through green hills."
  }
}
```

Listings export shared title and description plus platform fields. Override folder codes with `iosLocale` and `androidLocale` if needed. Check [Apple version fields](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) and the Play console before final delivery. The builder checks title and subtitle (30 characters each), short description (80), promotional text (170), description (4000) and comma-separated keywords (100 UTF-8 bytes). Avoid duplicate title terms and competitor names. Branded sets need a title and captions. Creatives use title, headline and optional subtitle. Supply localized `alt` for a Play feature (up to 140 characters).

## Run and review

Set `SKILL` to the directory containing this SKILL.md. Run from a directory where Node can resolve `playwright`, or set `PLAYWRIGHT_MODULE` to an absolute package directory. Set `CHROMIUM_PATH` only when supplying an alternative compatible Chromium executable. If needed, install Playwright and its Chromium in a separate tools workspace using `npm install playwright` and `npx playwright install chromium`.

```sh
node "$SKILL/scripts/build.mjs" "$SOURCE" "$NEW_OUTPUT"
```

The output's parent must exist. Use a fresh path for every run. An error can leave a partial directory. A complete run writes `validation.json` last. Inspect its warnings and open `preview.html` in an isolated headless browser. Check the linked images with `asset-manifest.json`, including the source dimensions and draft flags. A successful render does not verify console eligibility, claims, localization quality or the device on which an image was captured.

Per-language Markdown lives at the root and plain text under `ios/metadata` and `android/metadata`. Each exported PNG has an editable HTML sibling. The package includes the scripts, both input JSON files and referenced media under `source/`. Include only intended material in the JSON. Make repeatable layout changes in the template, since edits to the exported HTML apply only to that copy. Rebuild a trusted package from its own source folder with `node "$PACKAGE/source/scripts/build.mjs" "$PACKAGE/source" "$NEW_OUTPUT"`.
