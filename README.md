# Paranoize Lab — Limited Testing / Public Alpha 11.0

**10.17 — About, awakening stars and banner refresh:** Apply over Alpha 10.16 / DevLab v0.12.52. See ABOUT_BANNER_UPDATE_GUIDE.md.
**10.16 — Status carry context and skill previews:** Apply over Alpha 10.15 / DevLab v0.12.51. See RECOMMENDER_STATUS_CONTEXT_GUIDE.md.
**10.15 conditional carries and investment allocation:** Apply over Alpha 10.14 / DevLab v0.12.50. See RECOMMENDER_CONDITIONAL_GUIDE.md.

**10.14 carry and tempo tuning:** Apply over Alpha 10.13 / DevLab v0.12.49. See RECOMMENDER_TEMPO_GUIDE.md.

**10.13 role labels and context checks:** Apply over Alpha 10.12 / DevLab v0.12.48. See RECOMMENDER_CONTEXT_GUIDE.md.
**10.12 recommender overhaul:** Apply over Alpha 10.11 / DevLab v0.12.47. See RECOMMENDER_OVERHAUL_GUIDE.md.
**10.11 preset and Encyclopedia patch:** Apply over Public Alpha 10.10 / DevLab v0.12.46. See PRESET_ENCYCLOPEDIA_GUIDE.md. Recommender scoring unchanged.

**10.10 UI and shared builder patch:** See UI_INVESTMENT_PRESETS_GUIDE.md. Apply over Alpha 10.9 / DevLab v0.12.45; no recommender scoring changes.

**10.7 recommender patch:** Apply over Public Alpha 10 or later / DevLab v0.12.36 or later. Preserves existing saves and custom rules. See RECOMMENDER_INVESTMENT_GUIDE.md for scoring changes and tests.

Unofficial fan-created manual planning and reference tool. No game login, capture, network importer, or shared account storage. No affiliation with the game publisher.

## Start locally
On Windows double-click START_WINDOWS.bat (Python 3 required) or, from this directory: `python -m http.server 8780 --bind 127.0.0.1`, then open http://127.0.0.1:8780/. Do not open index.html directly from disk. The static site also works on GitHub Pages or any HTTPS static host, including a repository subpath. No Python is required for hosted testers.

All personal progress, manual builds, preferences and guild plans are stored in this browser and deployment path. Clearing browser site data deletes them. There is no shared guild database or sign-in. The Squad Builder supports manual team JSON import/export, including copy/paste; it opens imports as new manual drafts. Folder-scoped squad library backups support JSON copy/paste and file import/export; imported teams are appended as manual copies. Other exports are reference copies. Raw game network imports remain unavailable.

The squad builder allows manual theory teams with saved leader profiles, tags, folders and reusable character builds. The recommender remains experimental. Ruins predictions and banner history are estimates/reference observations, not official data. Upgrade costs include character levels and fruit, awakening, Potential with a Leader Level slider, memory and equipment milestones, upgrade ranks, Resolve, Aura, rune merging, accessory XP and fusion, and connection copies. Potential and rune estimates include explicit assumptions; some transition rules remain unverified. Map planner is manual; League has a verified 25-territory schematic and four-guild limit; Royale has five region layouts. Plans and nightly snapshots are saved locally and can be exported/imported as JSON. Guild scores and territory points are entered separately, not automatically accumulated. P-ROM uses a screenshot-derived transparent icon. Artwork may be unavailable for some other items.

Game names and existing artwork belong to their respective rights holders. Distribution of artwork requires appropriate permission. This is a limited evaluation package, not authorization to publish proprietary material.

### Public Alpha 10 consolidated release
Includes the changes from internal patches 3 through 12. Apply over Alpha 2 or a later test build and keep the deployment URL unchanged. Hard refresh after deploying. Internal research version 12 preserves save compatibility. See Public_Alpha_10_GitHub.md for details.

Merge the official ParaPublic folder with the existing folder of that name. Keep index.html directly inside it.

### Upgrade analytics patch
Open Upgrade analytics on any upgrade category to see exact resource costs, native stat changes and resource-specific efficiency. Raw Potential and percent of the current Leader Level ceiling are interchangeable; raw values remain the persisted format. No saved account or squad is required. See UPGRADE_ANALYTICS_GUIDE.md.
