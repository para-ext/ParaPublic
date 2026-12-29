# Status carry context and skill previews
Public Alpha 10.16 / DevLab v0.12.52
Apply over Alpha 10.15 / DevLab v0.12.51.

## Poison recommendations
The previous independent-carry bonus outweighed the small Poison enablement bonus in some early and late slots. Replace the old per-provider Poison bonus with a bounded marginal team payoff. Calculate expected sustained Poison Eater damage with the existing allies' application quality and with the proposed new ally. Compare the result; weight the increase by the recipient's investment, with a smaller supported-payoff term for specialists who can spend attacks on damage instead of repeatedly applying Poison themselves. Credit finite burst improvement at a lower rate. On full-team swaps this value is evaluated once across the squad, rather than counted once per applicator. A modest 18% reduction to the independent-damage score for non-Poison carries is active only when an evidenced Poison plan exists; guards, healing, other utility and compatible independent carries retain their normal value. Sleep and Stun can still be blended where the existing policy permits.

Default cached-data fixtures:
- Ryu — Tears of Spring alone: Reika — Glimpse of Mundanity #1 (28.56, previously #2 at 22.61); Shoko — The Smiling Predator #3 (25.63); Returning Tides 20.49 (previous #1 at 24.07). Model-estimated Poison Eater readiness .65 → 1.00 with Reika.
- Ryu + Reika: Shoko — Til Dinner Do Us Part #1; Returning Tides no longer at the top. 
- Ryu + Reika + Shoko Bridal: Rosa — Moonlit Philosopher #1; Smiling Predator #2; Not on a date #3. The Moonlit Philosopher is a distinct character with Poison and turn utility, not Returning Tides.
- Ryu + Reika + Shoko Bridal + Not on a date: Moonlit Philosopher #1.
- Ryu + Reika + Shoko Bridal + Not on a date + Moonlit Philosopher: Smiling Predator #1 (15.59), No Filter #2 (13.29), Returning Tides #3 (13.03). No immediate last-slot reversal on adding the best pick.

## Stun
On established Stun with no Sleep plan or existing Dream Hunter, incidental Sleep no longer gets the default "Sleep buys time for sustained carry" award. The default repeatable healing objective is modestly less amplified in pure Stun, still recognizing the substantial benefit to Endure. A bounded, diminishing Stun tempo bonus rewards more repeatable TU and extra turns for the existing Time Strike plan. In the requested Jin Silent Blade / Shoko Til Dinner / Not on a date / No Filter squad, Justice Runs Hot (~18.64), Trial by Fire (~18.33; Give Turn and healing), and Returning Tides (~18.09) are the top three; One Track Mind is fifth (~17.90) rather than first (~21.16). Anti-Endure coverage was already above its target in this fixture. It is not necessary to exclude hybrid healers that happen to apply Sleep.

## UI
- Active skill previews explicitly show MP cost even when zero, and a fixed use cap or "No fixed use limit." An MP-priced move without a fixed cap is not infinite-use. Triggered effects show no MP cost and available once-only information. Shared character previews are updated, including the fallback on pages without the recommender engine.
- Teammate/opponent picker sorts SSR, SR, R, N then alphabetical by name, preserving search and excluded selected members. Rarity badge overlays the portrait; element colors tint the border and card, readable accessible label remains. Cards are not fixed-height and names can wrap. Narrow view shows two columns.
- Updated banners and browser cache tokens; no save schema changes.

## Verification and limitations
New test_recommender_status_v01252.cjs passed in both editions using actual cached data (including six-slot stability, skill resource values, rarity ordering, search and picker markup). Existing conditional, overhaul and context tests passed on public using current cache-token expectations. The model is still heuristic, not a battle simulation; no character-specific rank overrides were introduced. Chromium launch remains blocked by environment socket/ptrace restrictions, so actual browser/mobile rendering requires follow-up.
