# Potential guide and training policies

Apply this patch over Public Alpha 10.7 or DevLab v0.12.43 by merging its application folder into the existing installation. It includes the preceding awakening/lineup hotfix. No save formats, local-storage keys, game data or stat formulas are changed.

## Potential
- Full-height vertical lines identify native formula breakpoints (solid) and guide milestones (dashed). Labels are allocated across two lanes, with an always-visible wrapping key for dense regions.
- The leader-cap graph preserves level 60 (actual slope change) and guide levels 95/120 even with coarse sampling.
- The Potential Tonic Guide is collapsible and contains the balanced and hypercarry recommendations.
- Training method now includes Balanced main (C below 21%, B below 48%, then A), Balanced secondary (C below 21%, B below 25%, then stop), Hypercarry (C below 21%, B below 55%, then A), and Hypercarry conserve Red (C below 21%, B below 60%, then A). Original full-value-first and single-tonic options are preserved.
- The selected training-plan chart and totals use the same per-attempt policy, at the user-selected leader level and raw or percent starting/target Potential. Whole attempts can overshoot a threshold by a few points. Secondary stops at 25% before further attempts, even if the target is higher. Each estimate is per character, not an inventory or multi-character optimizer. The guide's recommended targets do not overwrite entered targets.

## Verification
- Policy test: 432 cases per build at six leader levels, including cost/chart reconciliation, single-tonic/S-tier training, threshold changes, and unreachable ranges.
- DOM test: all upgrade modes, three widths (280/360/760 CSS px), label lane spacing, strategy selector, guide visibility and existing chart behaviors.
- Grouping regression test: existing equipment, rank, and connection charts plus intentional exact leader cap milestones.
- Chromium binary was present but headless execution failed due to a prohibited OS socket. Actual desktop/mobile browser rendering was not verified.
