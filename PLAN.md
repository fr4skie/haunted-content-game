# Haunted Content: build plan

Source of truth: the Game Design Document v1.0 (28 December 2026). Milestone numbers follow GDD section 18.

"Written" means the code exists and type-checks. **Nothing has been played in a browser yet**, so no milestone is signed off.

| # | Milestone | State |
| --- | --- | --- |
| 01 | Project foundation | Written with three.js instead of Unity 6 + URP (needs owner approval, see below) |
| 02 | Core player | Written: movement, look, sprint, health, energy, interaction |
| 03 | Paranormal camera | Written: viewfinder, record, zoom, night vision, weighted quality score |
| 04 | Inventory and items | Written: 8 slots, First Aid Kit, Energy Drink, two evidence items |
| 05 | Ghost framework | Written: shared state machine, line of sight, attack cooldowns |
| 06 | Ghost roster | 4 of 12: the Map 01 ghosts. The 8 for Maps 02 and 03 are not started |
| 07 | Mission framework | Written for Map 01 only; objective text is hard-coded in `systems/mission.ts` |
| 08 | Map 01, TPU Jeruk Purut | Written, needs a full playthrough and tuning |
| 09 | Map 02, Desa Trunyan | Not started (menu art and map entry only) |
| 10 | Map 03, Lawang Sewu | Not started (menu art and map entry only) |
| 11 | Menus and progression | Written: main menu, map selection, briefing, pause, settings, results, save |
| 12 | Audio and visual polish | First pass written: synthesised sound, fog, lighting. Needs a listening and visual pass |
| 13 | Ending and credits | Credits written. Final ending not started |
| 14 | Web QA and release | Not started: no Chrome, Edge, FPS, memory or load-time results |

## Next, in order

1. Run the game in Chrome and play Map 01 from menu to results. Fix what breaks, then check save and unlock after a reload.
2. Clear the 4 lint errors (state set directly inside effects, including `InventoryPanel.tsx` and `SettingsPanel.tsx`). Add tests for recording quality, the 1 HP floor, scoring and saves.
3. Move mission objectives into per-map data, and let the engine load a level per map (it currently always builds the cemetery).
4. Build Map 02 and its 4 ghosts, then Map 03 and its 4 ghosts.
5. Build the final ending, shown after all three maps are complete.
6. Test in Chrome and Edge on the target laptop; record FPS, memory and load time.

## Decisions for the project owner

- **Engine:** the GDD names Unity 6 + URP provisionally and asks for a Unity source project. This build uses three.js, so there is no Unity project. Approve or reject this.
- **Game Over trigger:** configurable in `config/tuning.ts`, set to `none`.
- **Inventory stacking:** one item per slot for now.
- **Pastor Kepala Buntung combat values:** missing from the GDD. Placeholder: 10 HP, 1.5 m, 4 s.
- **Final ending story and dialogue.**
- **Trunyan:** cultural research and consultation before level design.
