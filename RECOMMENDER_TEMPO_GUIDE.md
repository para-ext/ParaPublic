# Alpha 10.14 / DevLab v0.12.50 — Carry targeting, activation and Poison tempo

Apply this overlay to Public Alpha 10.13 (ParaPublic) or DevLab v0.12.49 (ParanoizeDevLab), respectively. Back up the installation and keep saved account, roster, and recommender workspaces. No game-data tables or saved user lineups are replaced.

## Actual skill evidence

Rosa — Moonlit Philosopher has Poison Touch: 50 TU, 0.25x damage, one target, recovered SpiritCost=3, UseLimit=0. It is unlimited by use count, not free by MP, so the current recovered record warrants Special Ability rather than Basic Attack. The localized description does not specify MP; verify the in-game detail if there is a conflict. A truly free version of this same attack would classify Basic Attack. Only the scoring is changed here.

## Carry and investment

- Target efficiency for free primary attacks: single = 0.64 + up to 0.16 for reliable broad clearing; dual = 1.10; larger multi-target = 1.13, in addition to actual target count. Single-target conditional damage may still be useful with appropriate support. Paid or limited status setup has a lower self-enablement ceiling.
- Killing Spree estimates up to four early actions within a 330 TU maximum opening window. Actions share MP, time and per-skill limits; broad openers, low TU and follow-up damage improve the estimate. Known enemy Guard, Endure and healing reduce it. This is not a combat simulation or a kill probability.
- Automatic damage investment uses sustained independence, multi-target potential, and meaningful limited burst instead of assuming every main attack merits full investment. Preserve curated investment tags and manual overrides; SR/R discount and the Polanche exception are unchanged. No hard cap on the number of high-investment SSRs; this is assumed damage weight, not an equipment or resource allocation solver.
- Guard demand increases early for non-Endure damage dealers; repeatable ally healing gains demand from Endure damage dealers. Heal direction is distinct from Endure count. The comparison retains frozen original role priorities and applicable demand targets during swaps.
- Higher-priority skills share action time. Multiple competing skills contribute bounded opportunity pressure, with finite/MP actions discounted across the sustained horizon and active skill quality also reflecting this discount. Guaranteed entry/death effects are not made less reliable by active-action competition.
- Poison archetypes receive a bounded fast-application/extra-turn bonus. TU 200+ active skills lose tempo value; free and reliable multi-target application and extra turns receive more. This is supplemental to existing Poison coverage and not a new universal bonus.
- Archetype scoring starts at two selected characters by default. Select three in the Archetype controls to defer it. Three-character core anchoring remains separate. Individual objective conditions still have their own minimum pick counts.

## Testing
Real cached roster and skill records; new tempo regression, prior overhaul, and prior context/markup (current cache-version assertion) tested. DevLab legacy setting migration validated. Chrome launch remains blocked by the environment's Unix socket permission, so visual browser verification is outstanding. No win-rate claims are made. User feedback on live AI, guard/heal priority and investment distribution remains valuable.
