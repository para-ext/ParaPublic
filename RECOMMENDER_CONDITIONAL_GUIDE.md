# Conditional carry, tempo and investment context
Public Alpha 10.15 / DevLab v0.12.51

## Changes
- Contextual Dream Hunt, Poison Eater and Time Strike damage is credited according to own and allied setup, including competing skill options and opponent guard. Early Sleep strategy recognizes a lone Dream Hunter; it prioritizes reliable Sleep application and guards for vulnerable carries before adding more unsupported damage. Widespread Poison and conflicting Poison Skin are research-only when incompatible.
- The role tooltip explains the primary attack, target count, startup or status requirement, Endure/self-recovery and intrinsic damage estimate. Survival-gated carries can be independent when their own kit supports survival.
- Attack-triggered TU effects below 50% are no longer discarded. Their expected contribution is probability- and exposure-weighted; a purely low-chance proc cannot by itself count as full repeatable-stun coverage. Opening and later attack patterns are estimated separately, accounting for survivor unlock TU.
- Endure has a stronger value when selecting the first carry, especially with independent damage; generic Endure presence is attenuated when the team already has several. First Aid on Endure characters receives reduced external-healing credit because the character can prioritize itself.
- Inactive-on-both-sides archetype objectives are omitted from human-readable gains/losses. Active losses and raw debug context remain visible.
- Select 0–6 High-investment SSR slots (default three). The planning heuristic allocates High based on intrinsic and supplied damage, burst and guard durability, including Endure and self-healing. Remaining auto SSRs are assigned Mid/Low scoring weights. Explicit High overrides the budget with a warning; explicit manual role/tier settings, rarity and the Polanche exception remain supported. This setting is independent of awakening and does not change real saved gear or stats.
- The budget and estimates are displayed for lineup members and candidates, and recalculated when evaluating swaps. Retained members' investment changes are included in the score. Existing last-slot/frozen comparison protections remain.

## Cached-data regression fixtures (default settings)
- Empty: Returning Tides 54.66, Beach Patrol 38.52, Walk in Moonlight 34.99, Justice Runs Hot 31.83.
- Ryu Kendo Rebel alone: Sunlit Respite 35.53, For Your Eyes Only 34.19, Conflicting Evidence 32.67, Returning Tides 24.19. Walk in Moonlight excluded by default; can be inspected in research conflict mode.
- Beach Patrol / Last Words / Not on a date / No Filter: Moonlit Philosopher 21.83, One Track Mind 20.70, Trial by Fire 20.31. Alice's limited Sleep Survivor is gated on surviving 300 TU (not sleeping enemies) and does not constitute a sustained carry. Her support still has value.
- Beach Patrol / Last Words / Not on a date / No Filter / Cozy Dawn / Moonlit Philosopher: High allocation in that order for the first three; Cozy Dawn Low. Score weights are not literal stat percentages.
- Beach Patrol / Last Words / Glimpse of Mundanity / No Filter / Cozy Dawn / Moonlit Philosopher: no Moonlit Philosopher → One Track Mind recommendation.
- At 300 TU the normalized repeatable-stun quality for Not on a date / No Filter is .567 / .504; at 600 TU it is .371 / .504. These are normalized estimated quality, not stun counts or measured win rates.

## Validation and limitations
New actual-data regression test runs in both builds. Updated context regression tests retain the invariant that the strongest sixth pick has no immediate reversal. The former assertion requiring a nonzero count of reversals blocked by the safeguard is removed: this fixture now has zero candidate reversals before filtering. Existing tempo and overhaul checks were also run in the public edition. Chromium is available on disk but sandbox restrictions prevent its process socket from opening; real-browser/mobile visual validation remains outstanding. Allocation and AI timing are heuristics, not a battle simulator; patch does not hardcode the supplied squad names or require exact team templates.
