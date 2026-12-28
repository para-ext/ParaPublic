# Upgrade analytics — Public Alpha 10.1 / DevLab v0.12.37

Apply this patch over the established Public Alpha 10 or DevLab v0.12.36. Back up the existing folder, extract the ZIP into its parent directory, and overwrite matching files. Keep the same origin and URL path so public browser saves remain accessible. Hard refresh after deploying. The patch does not include save files, character data changes, personal accounts, or new artwork.

## Using Upgrade costs
- Pick a catalog item, upgrade category and starting/target values. Use the paired sliders or the existing milestone menus. Sliders operate on valid table rows (including same-level set transitions), rather than interpolating invalid milestone levels.
- Use the Leader Level slider for Potential, level/rank caps, and leader-dependent character costs/effects. No saved leader profile, roster, or build is necessary.
- Open **Upgrade analytics**. Incremental shows each step's change; cumulative shows all gains/costs since the chosen starting value, not since level 1 unless level 1 is selected. Costs are charted in each resource's own units, with one selectable resource or separate graphs for all. Stats/buffs are presented in native units. Efficiency divides each effect by the selected resource's cost, omitting zero-cost intervals; it is not a currency conversion or a ranking.
- Power contributions for character leveling are produced by the existing reconstructed power engine for an unequipped character with zero Potential, awakening, campus and connection upgrades. Limit Break automatically increases when required, and the selected pre-completed break is honored. The six derived stats are stacked as the actual engine power sum (including ATK). Base stat charts are separate, and unrelated percentage buffs are not stacked into power.
- Limit Break charts show level cap, flat base attributes and derived-stat multiplier. Character awakening shows its incremental derived-stat multiplier. Equipment level shows base and flat derived stats at baseline rank; rank shows its native multiplier and example flat stat gains at the item's initial level. Resolve and Aura use each item's specific affected stat and percentage points. Memory link bonuses are conditional on a linked character; memory awakening shows the multipliers rather than implying a specific target build. Set bonuses are not assumed. Runes show their recovered flat stat; accessories show their flat stat and static tier percentage buff. Connection rewards are displayed as a one-time activation, not allocated across copies.
- Potential shows simulated whole attempts, grouped into approximately 60 intervals to keep large ranges readable. Each interval retains all costs and ends at the actual achieved Potential. The final attempt may exceed the requested target. If a tonic cannot reach the target, the graph ends at the reachable portion. Existing estimate caveats remain. Other chart categories retain the exact individual upgrade milestones. Exact chart values are available in a collapsible data table (floating results are displayed rounded).
- Potential controls accept raw integer values and percentages (to two decimal places) of the current character-specific ceiling. Percentage editing rounds to the nearest raw point; raw values alone are saved, preserving prior files and JSON imports/exports. Changing leader level recomputes the percentage without scaling saved build Potential; the calculator clamps its range to the new legal ceiling and follows the ceiling if the previous target was max. Captured/locked progression stays read-only.

## Development
Shared analytics model: upgrade_analytics.js. Shared upgrade cost calculations: upgrade_cost.js. No external JS/charting dependency. The public builder includes the analytics model in its allowlist. The public and private variants retain their existing save mechanisms. Existing cost formulas are unchanged; Potential exposes extra exact interval telemetry for plotting.

Run from DevLab:
- node integration_tests/test_upgrade_cost_v01232.js
- node integration_tests/test_upgrade_cost_dom_v01232.cjs
- node integration_tests/test_upgrade_analytics_v01237.js
- node integration_tests/test_upgrade_analytics_dom_v01237.cjs
- Pass the path to the public application root to either analytics test or the cost DOM test to exercise the public build.

Tests cover every upgrade category, native effects, cost sums, cumulative/incremental equivalence, potential conversions and sliders. Browser visual inspection was not completed because the local Chromium binary was unavailable; tests use the existing DOM double. No live-game validation was performed; existing recovered-data disclaimers still apply.
