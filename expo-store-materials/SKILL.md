---
name: expo-store-materials
description: Prepare or refresh localized App Store and Google Play listing materials for Expo and React Native apps. Use for native phone and tablet screenshots, store copy, listing icons, Play feature graphics, Apple header and search artwork, or a complete store media package. Excludes binary builds, submissions, and ordinary in-app screenshots for debugging.
---

# Expo store materials

Produce the requested subset locally. For a full package, combine native screenshots, localized copy, icons and marketing artwork in one reviewable folder. Keep preparation separate from publication.

## Plan from the app

- Identify the actual app in the workspace. Check its Expo config, supported form factors, languages, routes, release features, brand assets, and any earlier store folder. Reuse the project's naming and visual language. Keep private sample accounts and unrelated brands out of the deliverables.
- Use the requested destination or the project's established media directory, typically `<app>-stores`. Preserve prior picks, hand edits and raw masters. Build into a fresh directory for a revision and merge only requested changes after review.
- List the requested language × platform × device combinations and the target console slots before capture. Distinguish the UI language from the store locale. Use the app's supported languages for a full localization request. Avoid expanding a single-language screenshot request just because the copy is multilingual.
- Check [Apple screenshot slots](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [Apple artwork templates](https://developer.apple.com/app-store/asset-best-practices/) and [Google Play preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) when preparing a release. Confirm the selected slot even if another slot accepts the same device family.

## Capture and compose

1. Choose a short sequence showing the core benefit first, a real action, and a result. For games, include active play and progression. Cut redundant settings, loading states and repeated views. A common full set is 10 each for iPhone and iPad, 8 each for Android phone, 7-inch and 10-inch tablet. Use fewer when the story is stronger.
2. For new captures, follow [Native capture](references/capture.md). Keep the native originals. Use native Android screens for Play. If the user wants iOS-based mockups, identify them as drafts throughout.
3. Write the store copy in the target language from verified features. Keep the short description useful on its own. Open the long description with the main benefit and group supporting details into short sections. Use localized search terms, check brand spelling and avoid unverifiable claims. Record unresolved support, privacy, review access and release-data needs separately.
4. For generation, read [Package inputs and commands](references/package.md). The bundled builder exports Markdown and platform fields, native or branded sets, optional icons, Play feature graphics with alt text, and Apple header/search artwork. For a one-off edit, use the existing source directly when that is simpler.
5. Match the app's artwork, palette, typography and tone. Choose an intentional focal point for each creative. Use local assets and real UI. The bundled layouts are editable starting points. Adapt the templates in a working copy when the brand, orientation or safe areas call for a different design.

## Review and hand off

- Compare the manifest with the original requested matrix. Verify count, ordering, slot dimensions, language, actual platform and any shared-language captures. Inspect the preview across all sets, then check representative full-size images and every questionable frame. Look for tiny UI, overlapping text, broken diacritics, misleading sample content, personal data and accidental debug controls.
- Review localized copy against the current console fields. Check creative crops in the relevant template. Automated checks cover declared inputs only. Keep missing native sets, unapproved data and outstanding review items visible.
- Deliver the folder and preview with counts, exceptions and checks performed. For an app-review walkthrough request, keep the recordings and a short numbered reviewer path in `ios/review-rehearsal/`, separate from public artwork. Do not put credentials in the package.
