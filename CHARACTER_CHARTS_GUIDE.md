# Character upgrade charts and account controls — Public Alpha 10.3 / DevLab 0.12.39

Install by extracting over the existing ParaPublic or ParanoizeDevLab directory. This cumulative patch includes the preceding analytics and named-account patches; keep the existing deployment path and save directory. No save data is included.

## Character levels
- Resource costs: red EXP Fruit (XP apples), default five-level bands, selectable ten or 25. Rainbow Limit Break Fruit bars appear only at required 25-level break milestones. Existing completed breaks are excluded.
- Stats / buffs: two-by-two desktop grid, XP on the left, limit break on the right, base attributes on top and power contributions below. Incremental and cumulative modes each have four charts; Both shows all eight. Smaller screens stack cards. Stat colors match the rune icons.
- XP and break effects are calculated in order: the break at Lv.25/50/etc., then the XP level transition. Each effect retains the exact native units and sum. The power view uses unequipped power without external bonuses. There is no separate Limit Break category or level-up efficiency tab.
- Exact chart values remain accessible, and the original per-step resource table remains intact. A partial first/last band includes only the selected range.

## Potential
- Tonic efficiency: three individual nominal points-per-tonic curves for C (green), B (blue) and A (pink). The full percentage range is shown independent of the selected target; actual final gains may clip to the cap.
- Potential cap by leader level: the selected character's cap from leader level 1 through 200, with the selected leader and cap noted.
- Full-value tonic plan: stacked bars count whole attempts by the percentage band where the attempt starts. Automatically chooses 1%, 2% or 5% bands based on the selected span; manual settings available. The independent policy uses C below 15%, B below 25%, then A, excluding gem training. This is the existing full-value-first rule, not an inventory optimizer; selection of another training method still controls the resource totals above the charts.
- Potential costs and simulator accuracy remain subject to the prior documented game-data limitations.

## Account controls
- Research cards are compact, with 0%, 50%, MAX on one row.
- Leader sliders and number fields are synchronized in editable account views; saves and snapshots operate as before. Drag previews the number; release applies the recalculation.
- The portrait/reward Connection card grid, member/reward search and all/none actions are shared across Power Analyzer, Squad Builder and private Damage Calculator/Opponent Library. Read-only settings remain locked.

## Testing
Native calculation and DOM-double checks cover the chart splits, grouping, totals, Potential efficiency/policy and category switching. The browser test script is updated for the new chart tabs and leader slider. Real Chromium launch remains blocked in the assistant environment. Visual desktop/mobile verification is still pending.
