# Alpha 10.11 / DevLab v0.12.47 — Preset & Encyclopedia refinements

## Installation
Merge the patch's ParaPublic or ParanoizeDevLab directory over the corresponding Alpha 10.10 or v0.12.46 application. Back up/export saves first. Restart the private server if running and refresh the browser. No game tables, artworks, save files, power formulas, or recommender scoring rules are replaced.

## Presets (both builders)
* Level 1 Utility now equips the character's linked memory when eligible, at its starting track (normally level 10), without rank, runes, awakening or stat upgrades. Otherwise gear and accessories remain empty.
* Low now targets R (level 100) equipment rather than SR. Legal item/level restrictions apply, with a legal fallback where the exact item is not available.
* All non-Utility presets now populate the three accessory slots with different stat categories. The accessory strategy can follow the selected rune strategy, or independently select Damage, Hybrid, Tank, or No accessories. Applying runes only leaves accessories alone. Utility always leaves accessory slots empty.
* Default accessory progression is an estimate: Low R5 (base R) level 1, Mid R8 (base SR) level 10, High R11 (max normal SR) level 20. Event SSR accessories are not assumed. Known-type damage/hybrid uses ATK, the matching P/S ATK, and HP because accessories cannot provide STR/INT. Tank uses HP, P DEF, S DEF. Presets replace previous accessories rather than preserving them.

## Encyclopedia
* Browse cards now reserve fixed vertical space below the results, clamp previews to a scrollable 70% viewport height, and position right-edge previews inside the viewport. This prevents hover overflow from changing page height when the bottom row is hovered. Existing mobile behavior hides card hover previews.
* Character Active Skills has a general '?' AI priority explanation; each skill also has its own '?' tooltip. Skill reference pages have the same detailed tooltips, including awakening variants. Existing targeting/eligibility/preferences/invalidators/selection notes and recovered descriptions remain available, with concise descriptions visible by default. Use hover, focus or click; Escape or click outside dismisses the tip.
* Effects, triggers and quick shortcuts are additive removable chips. Match all requires every selected mechanic (possibly on different skills of one character); Match any permits any selected mechanic. On an individual skill/buff page the filter applies to that family. A quick effect+trigger shortcut requires BOTH on the same skill; separate effect and trigger tags can match different skills on a character. Named skill filters retain their previous separate matching logic. Remove individual chips or clear all skill filters.
* Character and memory pages with existing full artwork have a clickable preview and full-size fitted modal, dismissible with Close/Escape or backdrop click. No new art was sourced.

## Validation
Both editions: 4,944 valid preset combinations each with the actual power engine, including linked memory, accessory legality, slot uniqueness, ranks, and independent accessory strategy. Multitag matching with real extracted character/skill data, compound tags, compact AI tooltip and artwork dialog markup checked. Existing saved build synchronization tests still pass. All changed JS files pass syntax checks. Browser launch blocked by socket permissions, so live desktop/mobile hover behavior and dialog interaction require manual visual verification.
