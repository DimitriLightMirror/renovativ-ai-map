# Acceptance criteria v2 — NHS as an additional country-list tab

All v1 criteria apply except the default-route and entry-button clauses replaced below:

1. Default route is the original Renovativ multi-country map: `.app`, `.region-selector`, country buttons and real building stock are visible without clicking anything. Original multi-country title is restored.
2. Inside `.region-selector`, immediately after the last country button, is an additional button labelled exactly `NHS Heat & Humidity Risk` (`.region-selector__btn--nhs`), not a replacement for the country list.
3. Clicking the NHS tab renders the NHS demonstrator and pressing `Back to country maps` returns to the original map with the same country selector. Selecting another country continues to work.
4. Default country-map view and NHS view have zero horizontal page overflow on desktop 1440x900 and mobile 390x844; mobile header wraps cleanly with horizontally scrollable country/NHS tab bar.
5. Clean checkout `npm run typecheck`, `npm run build` and Playwright browser checks pass with zero console/page errors, zero HTTP 4xx/5xx and working exports/modal Escape.
6. After pushing to GitHub `main`, the GitHub Pages workflow succeeds and the live public URL shows the country map by default with the adjacent NHS tab, and both tabs navigate correctly in a real browser.
