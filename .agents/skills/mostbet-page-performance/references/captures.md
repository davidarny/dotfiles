# Direct captures and byte accounting

A Playwright, CDP, or `curl` capture of production or a stand from this machine is a diagnostic: it shows what the browser requested and rendered, not acceptance timing.

## Page identity

- Production serves the SSR app only with cookie `design=new`; without it `/en` answers 404 and redirects to the legacy SPA at `/`. Stands set it themselves and take the cookies in [performance stands](runtime.md#performance-stands).
- `theme=mobile` selects the mobile layout. To reproduce a monitored cell, take that cell's cookies: production Sitespeed lines replace the config cookie with `design=new`, so production mobile cells run without `theme=mobile`.
- When `chromium.launch()` reports missing browsers, use `chromium.launch({ channel: 'chrome' })`.

## Counting what loaded

- JS coverage: `coverage.stopJSCoverage()` returns one entry per script execution, so a chunk URL can appear twice. Merge executed bytes by URL before summing; unmerged totals read 28% used against the real 39%.
- Images: count unique URLs from CDP `Network.loadingFinished`; a URL is visible when any of its instances intersects the viewport, checked with IntersectionObserver (it honours slider clipping). DOM-element counts double count logos and mark hidden copies of visible images as waste.
- An image loaded off-screen after `load` is "loaded early", not "unnecessary": Chrome fetches lazy neighbours on purpose. Claim only what the check tested.
- "Loaded twice" needs a capture with the cache on: with cache disabled every repeated script tag becomes a network load.

## Bundle accounting

- Analyzer per-module gzip sizes do not add up: over one initial graph they summed to 1061 KB against 874 KB of real chunks. Report parsed bytes with a proportional gzip estimate, never a module-gzip sum as a bound.
- Production chunk ids and hashes differ from another build of the same revision (5 of 66 matched a local build): map production chunks to analyzer modules by content markers.
- "Flag X does not remove package Y" needs a build, not a source read: `esbuild --bundle --metafile --define:<flag>` on the single module answers it in seconds.

## Below-the-fold deferral

- Chrome's lazy-load distance stays 1250 px under CDP `Network.emulateNetworkConditions`: `navigator.connection.effectiveType` remains `4g`, so the 2500 px+ slow-network distance cannot be reproduced in headless Chrome. Report a deferral's slow-network gain as unmeasured.
- IntersectionObserver `rootMargin` percentages resolve against the root height: `'0px 0px 100% 0px'` is one viewport ahead.
- Before promising a byte reduction from a deferral margin, measure the section top offsets and compare them with the margin and with Chrome's native 1250 px; a one-screen margin barely differs from it on a fast network, so most far sections still load.
