# Memory and awakening analytics — Public Alpha 10.4 / DevLab v0.12.40

Extract over the existing ParaPublic or ParanoizeDevLab folder, accepting file replacement. Cumulative over Public Alpha 10 / DevLab v0.12.36, including all files from the preceding 10.3 / v0.12.39 patch. No saves or changes to data tables are included. Keep the existing site URL or local storage location.

## Awakening
- One cumulative stats / buffs chart, with gains measured from the selected starting awakening.
- Character awakening uses the existing derived-stat bonus. Memory awakening shows its two different linked multipliers as separate (grouped) percentage-point bars in the same graph, not a falsely combined buff.
- The resource totals and exact cost breakdown remain available. No cost, efficiency, or incremental analytics tab is shown for awakening.

## Memory level / evolution
- Four full-width resource charts: Coins (pink), Classified Film Reel (green), Gold Upgrade Dust (gold), and Special Resources (stacked).
- Special Resources groups keystones by their actual element and displays Paranoize Core and S-Tier Paranoize Core separately, with blue and violet colors. Each step's exact keystone level is still in the original cost breakdown.
- All four charts retain incremental/cumulative selection. Axis labels show target levels only; † indicates a same-level evolution (e.g. 100†, 150†).
- Memory percentage buffs now stack Link Boost and Extra HP / ATK Boost, retaining the actual percentage-point gains. These are distinct effects, not a single applicable stat multiplier.
- Upgrade efficiency analytics are removed for memory categories, and character Potential tonic efficiency remains available.

## Shared chart palette
Resource columns use consistent icon-inspired colors throughout the existing cost graphs: pink coins and M-ROM, green film reels and P-ROM, gold/purple upgrade dust, cyan T-ROM, blue/purple cores, element-colored keystones, silver/blue/rainbow ores, blue gems, red EXP Fruit and rainbow limit-break fruit. Rune material counts and Accessory XP have dedicated colors.

## Verification
Both builds pass the Node calculation checks for all nine memory rarity/element combinations, partial and zero-step ranges, exact material conservation in incremental and cumulative views, both Lv.150 evolution buff segments, and cumulative awakening. DOM-double tests cover every upgrade category and chart transition. The supplied Chrome executable starts but aborts on the environment's restricted socket call; real desktop/mobile visual verification remains pending.
