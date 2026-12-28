# Chart standardization — Public Alpha 10.5 / DevLab v0.12.41

Cumulative patch from Public Alpha 10 / DevLab v0.12.36. Extract over the same application directory and replace matching files. No saved account, squad or game data is included.

## Level / evolution
- Memory regular resource graphs (coins, film reel, gold dust) exclude zero-cost same-level evolution markers at 100† and 150†. Ordinary upgrades 105–200 remain, including their real material costs.
- Special Resources retains the same-level evolution markers, alongside level-specific keystones grouped by type. Exact item identities and amounts remain in the breakdown.
- Weapons, armor and shields use the same destination-level labels and chart grouping, with separate Coins and rarity-appropriate Ore charts and a stacked Special Resources chart. Gold dust is displayed if present.
- An evolution with a nonzero ordinary material cost would be retained for that resource to avoid hiding actual costs.
- Stat charts retain the real evolution gains and native units; memory awakening uses a stacked two-segment cumulative chart. These represent distinct multipliers, not a combined applied buff.

## Upgrade rank / destination axes
- Default five-rank bands, selectable 10 or 25, on both resource and stat/buff charts. Bands end at rank multiples and the exact selected target; partial first and last bands preserve every cost and stat increment.
- Numeric destination labels replace ranges on rank, character XP, resolve, aura, fusion and rune graphs. Break labels indicate the actual required milestone; same-level evolution rows retain †. Potential policy labels indicate the end percentage of the band.
- Leader-level cap curves use selectable 5 / 10 / 25 sampling, with Lv.1 and Lv.200 included. Potential tonic efficiency remains its own specialized graph because it is not an upgrade-efficiency ratio.

## Connections
- Upgrade analytics displays only the effects of a fully activated Connection at Leader Lv.1–200, with selectable 5 / 10 / 25 intervals.
- Flat stat curves use fixed points plus the recovered per-leader-level coefficient multiplied by leader level. Percentage buffs remain constant and appear on their own chart in percentage points.
- Copies and the activation requirements remain in the main calculator and original cost breakdown.

## Efficiency
Generic upgrade efficiency has been removed across every category; Potential Tonic efficiency (points per tonic) is retained.

## Validation
DOM-double tests cover all upgrade categories, chart switches, rank and leader interval options, stacked awakening geometry, and connection-only charts. Numerical tests verify 24 rarity/element/equipment tracks, 288 rank interval and selected range cases, all 58 Connections, cap curve endpoints, and old character and memory regression checks. Both applications pass. Full browser visual validation remains pending due to the restricted headless Chromium environment.
