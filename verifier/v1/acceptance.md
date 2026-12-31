# Acceptance criteria — NHS heat & humidity demonstrator

1. Default route presents a credible, dark-themed NHS heat and humidity decision-support prototype (not generic satellite-data visualisation), naming LightMirror (UAB Saulės šildymo architektūra) and Renovativ, and supporting both tender application areas A and B.
2. Interactive London map renders modelled NHS campus assets, supports risk/humidity/thermal-map layers, satellite-vs-baseline comparison, forecast/scenario controls, site selection, and explicit provenance labels separating real public campus context from modelled outputs.
3. Selected-site decision output includes temperature and humidity forecasts, configurable or clearly-labelled screening thresholds, uncertainty, operational actions, and costed/indicative mitigation options including LightMirror reflective daylighting R&D hypotheses.
4. Validation view demonstrates controlled with/without-satellite comparison, uncertainty, missing indoor data handling, satellite data justification, and labels synthetic benchmark values honestly (never as achieved empirical NHS results).
5. Delivery/bid view covers 18 Jan–30 Sep 2027 timeline, 31 Mar 2027 interim PoC, R&D uncertainties, >=50% direct R&D, UK majority R&D/testing and BACS bank account requirements, £500k incl. VAT ceiling, background/foreground IP, and non-duplication of EU GA 101070617.
6. Existing multi-country Renovativ explorer remains reachable and functional from the new interface.
7. Every visible control has a working action; exports download real files; modal/drawer can close by button and Escape; no placeholder href="#".
8. `npm run typecheck` and `npm run build` succeed. Playwright checks pass on desktop (1440x900) and mobile (390x844) with zero console/page errors and zero horizontal page overflow. Main interactions and screenshots are verified visually.
