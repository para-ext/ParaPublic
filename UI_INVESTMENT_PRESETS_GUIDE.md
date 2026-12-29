# Alpha 10.10 / DevLab v0.12.46 — Shared Character Builder & Investment Presets

## Installation

Public: merge the ParaPublic folder into your existing Alpha 10.9 site, replacing matching files.
Private: stop the server and merge ParanoizeDevLab into v0.12.45, replacing matching files, then restart.
Back up the existing application and export your browser workspace or back up the private save data before applying. This incremental patch does not include or overwrite saves, data caches, or assets. Keep the same site origin and URL path to retain local data. Refresh the page after installing.

## Character building and shared account contexts

* Squad Builder now uses the common Power Analyzer gear controls and grouped gear cards.
* Theory squad character editors expose the same investment and rune presets; imported/owned builds are not automatically modified.
* A prominent leader/account control and compact connection rows display the checkbox, title and bonus, and portraits in one horizontal row, including four-portrait connections.
* Save a reusable character build to share it between the Squad Builder and the Power Analyzer roster. Save/update or save a copy explicitly; ordinary Power Analyzer edits remain local drafts until published to the reusable library.
* Power Analyzer roster entries retain their own saved Leader Level, research, connections, and profile name/ID. Old roster entries inherit their former common account values during migration. Switching entries restores the corresponding snapshot. Editing one does not silently modify other builds or the original named profile.
* A squad still has one shared account context. On adding a reusable build to an empty theory squad, you can adopt its saved account. For an existing squad the current squad account applies.
* Private Damage and Analysis individual roster sources now read the saved character account; legacy battle squads continue to use the shared squad account.
* Larger Add Character button, refresh shared builds, compact research preset buttons and synchronized leader level controls.

## Investment presets

| Preset | Character level | Awakening | Linked memory | Gear | Rank | Resolve | Aura | Runes | Potential |
|---|---:|---:|---:|---|---|---|---|---|---:|
| Utility | 1 | 0 | None | None | 0 | 0 | 0 | None | 0% |
| Low | 101 | 0 default / 4 optional | 40 | SR level 100 | 11 | 0 | 0 | None | 0% |
| Mid | 200 | 4 default / 0 optional | 100 (SS evolution if available) | SR level 100 | Half Leader Lv. | 20 relevant | 0 | 9 | 50% |
| High | 200 | 4 | 150 (highest eligible evolution) | SSR, highest legal level up to 200 | Max legal | Max | 20 ATK/HP, 10 P/S DEF | 10 | 90% |

All values are bounded by actual rarity, item progression, and leader-level restrictions. Gear is selected by legal element/type, favoring existing compatible gear. If no exact item is available, the closest legal gear is used. Mid/high gear rarity and level are implementation defaults because those details were not specified. Existing additional accessories are retained for Mid/High; Utility/Low clear them. The memory's awakening is retained if the same memory is kept; new memories default to 0. These are planning templates, not automatic estimates of what a user owns.

Rune strategies:
* Maximum damage: ATK + damage attribute (STR/INT) + matching P/S ATK.
* Hybrid: ATK + matching P/S ATK + HP.
* Tank: alternate HP/VIT/P DEF and HP/TEN/S DEF across eligible items; optional HP cap at level 9.
* No runes: remove rune choices. Apply runes only applies the selected strategy to current eligible gear, without replacing the rest of the build.

## Recommender UI only

* Role annotations: Auto, Carry, Assassin, Secondary, Support.
* Investment annotations: Auto, Low, Mid, High.
* Pick and swap cards show their recommendation rank.
* Optional VIP candidate filter excludes only Cyclaw — Stormclaw, Polanche — Force of Nature, and Knox — Lockbreaker. It does not remove existing picks.
* Role/investment annotations and VIP preference persist locally in the browser (per character for role/investment). Role/investment annotations do not change the current score yet.

## Deferred scoring work

This release intentionally preserves the prior candidate and swap scoring rules. The next pass will consider sustained Main Attacks vs. limited-use Assassins, killing spree readiness and survivor's fury, role and investment-aware scoring, early guards and directional healing, reliable status applications and enemy guard blocking Dream Hunt, anti-Endure coverage, and reviewing frozen seventh-pick swap evaluation. The known sixth pick/immediate swap inconsistency is not claimed fixed.

## Validation

Both editions passed JS syntax checks, investment preset calculations using the actual power engine, roster migration and cross-library synchronization tests, connection layout markup checks, and candidate/swap score parity checks against the previous engine. The parity check accepts the old engine path as an optional second argument. The new tests can be run with Node from the application root:
```
node integration_tests/test_investment_presets_v01246.cjs
node integration_tests/test_shared_builds_v01246.cjs
node integration_tests/test_connection_layout_v01242.cjs
node integration_tests/test_recommender_planning_v01246.cjs
```
Visual and mobile browser validation remains outstanding: Chromium launch was blocked by the execution environment's socket permission restriction. Verify the browser layout and save/restore workflows manually after updating.
