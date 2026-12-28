# Public Alpha 10.7 / DevLab v0.12.43 — investment-aware swap scoring

## Changes
- Every permitted six-character replacement is priced using the original lineup's carry/support role factors, family saturation, demand targets, demand-conditioned objectives, and coverage-triggered rule gates. Actual capability, pair links, repeat groups, opponent counters, conflicts, natural/anchored strategy fit and full awakening/entry allocations are still recalculated. The displayed live score after accepting a swap may differ from its fixed-context comparison score. Locks and core protections remain in force.
- Normal damage skill quality for R is 20% and SR is 40% of raw skill quality. Non-carry SSRs use 55%; SSRs with plausible sustained, independent or specialized carry evidence (quality >= 0.65, or curated high-carry investment tag) use 100%. Existing curated low-carry SSRs use 55%. Direct positive damage links that otherwise ignore damage quality also take the investment assumption into account; explicit flat user preferences, signed conflict penalties, reliable support, status application, Endure, and finishing a 1-HP target are not blanket rarity-penalized. Raw skill inspection still describes the actual skill, not the investment allowance.
- Color preference is split: second general lineup color gets 35% of the configured weight, second meaningful SSR carry color gets 65%. Third general and carry colors add only 5% and 2.5% respectively. The default weight is 3; 0 disables both. No color requirement.
- Generic opener coverage now has 30% of its previous weight and is capped at one useful opener. Repeatable ally healing has a 20% increase in effective objective weight, distinct from burst healing. These are engine multipliers applied to the existing configurable weights, not destructive edits to saved settings.
- A usable active sacrifice can accelerate one selected reinforcement entry, capped at 2 points based on reliability and actual selected entry strength. No extra reinforcement slot is created; two normally, three with retreat. Additional active sacrifices cost 1.5 points each as a soft opportunity-cost heuristic. Direct guaranteed stun/sleep/poison utility remains available at normal quality.
- The playable R Polanche — Force of Nature (BearAltR) receives a specific Big Bomb exception: full 10x all-enemy damage quality for that attack and up to 6 extra conditional gap points (3.5 for missing multi-target damage, 2.5 for missing Endure response). He does not count as an ordinary sustained carry. Big Bomb can force Endure, but cannot bypass it; sleep disruption penalties still apply. This is not an order-of-actions or actual battle simulator.

## Regression tests
With stock settings, six awakening allocations, automatic archetype and preserved first-three core, 840 replacements each:
- Beach Patrol / Last Words / No Filter / Glimpse of Mundanity / Moonlit Philosopher / Not on a date, right?: no improving single swap. Previously positive swaps now negative: Not on a date -> Off the Record -7.805; -> Braving the Storm -12.908; Moonlit Philosopher -> Darkfallen Sister -6.042.
- Sunlit Respite / Bewitching Trail / Conflicting Evidence / For Your Eyes Only / Trial by Fire / Beach Patrol: Fireball and Harmoneyes replacing Beach Patrol both -13.093; only improvement is Not on a date, right? +0.474. The model prioritizes its cleanse and repeatable healing; Beach Patrol's entry, stun and independent damage are real lost benefits.
- For the same five-person Sleep core (without Beach Patrol), top candidates: Not on a date, right? 26.564, No Filter 23.952, Beach Patrol 21.907.
- Tests additionally verify fixed role/demand snapshots, score reconciliation, rarity-adjusted combat vs preserved status quality, second/third color marginal benefits, capped entry acceleration, extra bomb cost, and Polanche gap sensitivity.

Run from the application directory:
```
node integration_tests/test_recommender_investment_v01243.cjs
```
The v0.12.42 audit is a historical baseline, superseded by the current test. The weights here are tuning estimates rather than recovered native combat mechanics. Actual turn order, enemy HP/stat investment, bomb targeting and reinforcement timing are not simulated.

The Node regression also checks 0 and 2 full-awakening budgets, plus the worker's ranking message path. Real headless browser testing remains blocked in this environment: the provided Chrome binary aborts on socket creation. Public generation and syntax checks are independent of the browser.
