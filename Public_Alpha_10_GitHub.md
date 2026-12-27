# Paranoize Lab — Public Alpha 10

This release combines the changes from test patches 3 through 12 under one public version number. You can update directly from Public Alpha 2. If you already installed the earlier Alpha 10 test patch, this package also includes the later entry, awakening and role-scoring updates.

## Alpha 3 — Squad sharing and faster editing

- **Import or export a squad as JSON.** Open **Import / export team** in the editor to copy the current draft, including unsaved changes, or download it as a file. From the library, choose **Import team JSON** to paste text or open a file.
- Preview the formations, character builds and calculated power before importing. Open a fresh draft or explicitly confirm replacement of the open manual draft. Save when ready.
- Transfers include slot order, equipment, runes, accessories, leader settings, research, connection effects, fatigue and tags. Older single-formation roster exports are also accepted.
- Numeric fields in Squad Builder and Power Analyzer now select the current value on the first click or keyboard focus. Click again to position the cursor.
- Upgrade Costs gained category selection, start and target controls, and a breakdown of XP apples and Limit Break Fruit. The calculator distinguishes known steps from estimates.

## Alpha 4 — Expanded Upgrade Costs

Choose an object type, select the upgrade you want to plan and compare the per-step requirements with the total. Results can be exported as JSON.

| Object | What you can calculate |
| --- | --- |
| Character | Level costs, limit breaks, matching copies for awakening and Potential |
| Memory | Level and evolution milestones, rank, Resolve, Aura and estimated awakening copies |
| Weapon, armor and shield | Rarity-specific recipes, level milestones, rank, Resolve and Aura |
| Rune | Merge requirements with optional credit for matching runes you already own |
| Accessory | Fusion XP by level and the XP supplied by 12 level-one equipment tiers, with editable yields |
| Connection | Matching cards needed for activation |

The **Leader Level** slider updates the character’s Potential ceiling. Compare tonic grades, gem-based attempts and a mixed approach. Attempt rounding near the cap is approximate.

| Character rarity | Limit Break Fruit for the full recorded path |
| --- | ---: |
| R | 450 |
| SR | 1,650 |
| SSR | 2,880 |

Each character awakening step uses one additional matching copy. Some memory transitions, rune charges and the same-rarity equipment milestone at level 150 still need in-game confirmation.

## Alpha 5 — Folder backups and clearer upgrade menus

- **Import / export folder** works from All squads, a mode, an account or a folder. The export follows that branch, including empty subfolders, even when search or tag filters hide teams.
- Preview a backup before importing. Teams are appended as new manual copies. Importing the same backup twice creates duplicates. A mode destination requires a compatible format.
- Review names, nicknames, tags and folder labels before sharing. The export omits private inventory identifiers and links to saved profiles.
- Weapon, armor and shield menus now show only items of rarity R or higher with upgrade tracks starting at level 100. Items sort by descending rarity and then alphabetically. Memories show the linked character in parentheses.
- The green Aura material is labeled **P-ROM**.

## Alpha 6 — Yakuza Royale, Yakuza League and Colossal Ruins

- Choose from five within-server Royale layouts or the verified cross-server League layout. The League schematic contains 25 territories, 44 links and 34 territory points. League groups support four guilds. Royale supports larger rosters.
- Add guilds, optional server labels and scores. Click or drag to assign territory ownership, inspect individual locations and edit point values.
- Record nightly snapshots, compare score changes, restore previous assignments and export or import a plan as JSON. Enter standings separately from territory totals.
- Older League plans using a Royale layout remain separate. Create a new League plan to use the verified layout. Restoring a night does not recreate deleted guilds.

- Added 12 Colossal Ruins battle observations across floors 63, 74 and 112.

## Alpha 7 — Upgrade artwork

Added the transparent green P-ROM icon to Upgrade Costs. The icon comes from an inventory screenshot. This artwork update left upgrade prices unchanged.

## Alphas 8–12 — Squad Recommender

### Plan your awakenings

Choose how many characters to fully awaken, from zero through six. The recommender compares the eligible combinations together with reinforcement opportunities. It shows who receives full awakening and which assignments would change when you add or swap a character.

- Zero keeps the base Unique skill. For example, Mass Poison Entry on Tomoya — Fading Hope has a 7% chance per target at base and 70% at full awakening.
- Six preserves the previous all-awakened assumption. **Ignore Unique skills** remains available separately.
- The setting affects skill evaluation only. It leaves your actual character builds and copies untouched. Intermediate awakening levels are outside this model.

### Build around your core

- Lock individual characters to exclude them from suggested removals.
- Choose how closely swaps should preserve your strategy. Preserve mode keeps at least two original core members and checks strategy fit. Flexible mode allows more changes while protecting the strategy. Pivot mode permits a change of archetype.
- When you remove a character, the lineup closes the gap. The first three occupied slots form the active core. Below three characters, the core clears and archetype scoring waits.
- Full squads continue to receive improving one-character swaps. The explanation includes outgoing and incoming links, changes to retained teammates, coverage and resource allocations. Undo restores the previous lineup and core.

### Match the next pick to the squad

The recommender gives carry skills more weight when the squad lacks a strong damage dealer. Once several carries are established, support skills gain priority. Healing, Guard, Give Turn, cleanse and status application are tracked separately so a squad with plenty of one type can still value another.

- Hybrid characters receive separate credit for damage and support. Reika — Glimpse of Mundanity can supply Poison for teammates and enable her own Poison Eater damage.
- Repeatable ally healing requires enough time and spirit for at least two casts. One-time rescues and entry or death heals still contribute to other recovery goals.
- Carry independence compares unconditional damage, situational damage and status combinations the character can enable alone. Setup and payoff share the same time and spirit budget.
- Skill estimates account for targets, use limits, trigger chance, effect strength, startup time and repeatable TU exposure. Emergency recovery considers how many allies are likely to need it. Low-investment openers and sacrificial effects can contribute without requiring carry-level investment.
- Role weighting can be disabled under **Strategy and skill quality assumptions**. Flat skill preferences retain their configured value.

### Archetype and reinforcement changes

- **Sleep** rewards reliable opening applications, sustained reapplication and powerful Dream Hunt attacks. The model favors concentrating those attacks on one or two characters. Widespread Poison conflicts remain visible through the research filter.
- **Poison** accounts for persistence and estimates coverage across four targets. A self-enabling Poison user can provide Endure coverage without forcing a dedicated Poison build.
- **Stun** prioritizes the first Time Strike user. A second earns partial coverage credit when repeatable TU control is strong.
- **Protect the President** relies more on sustained carry evidence. Generic support has less influence over a status-focused blend.
- **Reinforcements** normally allow two credited entry opportunities. A usable Retreat or Swap raises the limit to three. The retreating character can earn two entries if both are valuable enough. A new entry receives credit for the improvement over any effect it displaces.

## Installation

1. Back up your site files and any important saved teams. For the official GitHub site, merge the **ParaPublic** folder in the patch with your existing **ParaPublic** folder. If you already have that folder open, copy only the contents beside **index.html**.
2. Overwrite matching files and retain all other files. Commit and deploy to the same site address and path so that the browser can find your existing saves.
3. Hard refresh and confirm the header says **Public Alpha 10**. Review your awakening setting and save the workspace. Existing custom presets keep their own objectives. Choose a built-in preset to try the new defaults.

The public site keeps saves in the current browser. Clearing site data or changing the deployment path can make previous saves unavailable. Internal research version 12 is retained for compatibility.

## Known limitations

Recommendations are estimates. They do not simulate battle order or guarantee the strongest team. Full-squad searches can take several seconds, particularly with multiple reinforcement effects and a mid-range awakening budget. Larger comparisons run in a background worker where supported.
