# Squad Recommender — Human-readable explanations (first pass)

Apply over Public Alpha 10.8 / DevLab v0.12.44. Merge the included folder into your existing application. No save format, preferences, skill weights, ranking algorithm, or resource data changes.

- Strategy (default): short interpretation, actual coverage gains/losses, trade-off and investment/entry conditions.
- Capabilities: adds translated score motivation groups and measured current/after objective evidence, including unscored gains/losses.
- Debug: existing score components, tags, teammate links, coverage values, allocation and rule contributions retained. Debug is also expandable on each plain-language card.
- Squad strategic assessment: current active strategy, highest-priority unmet goals, and covered goals, based on current objective settings rather than predicted battle outcomes.
- Translation uses semantic rule/goal signatures, not character-specific scripts. Custom or unrecognized rules retain their original configured labels and a generic explanation.
- Candidate and swap coverage evidence uses their selected awakening and reinforcement allocation against original comparison priorities. Context-only activation is separate from amount changes; an improved score does not imply an actual coverage increase. Sleep-limit changes are evaluated as reducing/increasing excessive Dream Hunt competition.
- Independent carry explanation can identify self-enabling skill routes when the independent carry estimate contributes positively; estimates remain conditional on the model.
- One score point is used as a modest heuristic threshold for labeling marginal strategic trade-offs, not as a win-probability claim.

## Testing
Exact ranking parity versus the previous engine on four partial lineups (including awakening budget 2), two pivot-enabled full lineups and a preserve-core full lineup. All summed explanation score groups match the original numeric score/delta. Tested custom rule fallback, unscored coverage loss, strategy activation-only change, and real UI markup/view toggles. Existing investment, role weighting, rarity, entry and swap tests pass. Chromium launch failed due to the environment socket restriction; live desktop/mobile visual confirmation remains outstanding.

## Limitations
This pass interprets the heuristic, not battle simulation or an optimal pick. It does not correct the known sixth-pick versus subsequent swap inconsistency, and it does not rewrite the scoring rules. A swap may be marginal or shift archetypes; the explanation should make those compromises visible.
