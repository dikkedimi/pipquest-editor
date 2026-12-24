# Legacy editor -> supported editor (dev): what to port

Written 2026-12-24. Supported editor: **`dev`** (PROJECT.md: "all work is on dev"), page `quest-editor/index.html`.
Legacy editor: `quest-editor-legacy/` on branch `legacy-buttons`. Its build (`quest-editor-legacy/scripts/build.js`)
takes `quest-editor/index.html` and adds Safari 12 shims and layout fixes. The "+" lines in
`git diff origin/dev origin/legacy-buttons -- quest-editor/index.html` are the legacy-only edits of the supported page.

## 1. Port to dev (legacy has it, dev does not)

| # | Item | Where | Why | Risk |
|---|---|---|---|---|
| P1 | Splitter and grip touch targets: 24 px target, a grip mark, `touch-action: none`, drawn above the map. | the legacy CSS in `build.js`, to be moved into dev's CSS | Makes the splitters usable by touch in the iPad app as well. | Low. Check on the Capacitor iPad app (`quest-editor-ipad`). |
| P2 | Connection message at the top of the quest form (iPad layout) and margin fallbacks for the flex gaps. | `build.js` (legacy) | Same iPad layout problem may exist in the iPad app. | Check first: port only if the iPad app shows the problem. |

## 2. Do not port to dev

| # | Item | Why |
|---|---|---|
| N0 | `renderAuthorReg` early return that clears the box when there are no authors (legacy). | Dev is right: it keeps the header, the "No author yet" text and the Export and Import buttons when the list is empty (commit f146dd5). The legacy early return removes Export and Import. **Fix this in the legacy build** instead. |
| N1 | `#player { z-index: 5 }` (legacy) instead of dev's `1200`. | A legacy workaround. Dev's 1200 keeps the authors panel above the map. Porting it would clip the panel again. |
| N2 | The storyline dropdown without the journey warning (legacy removes `noJourney` and `storyWalksOpen`). | The other way round: dev is right and legacy is missing it. Port dev to legacy (section 3), not the reverse. |
| N3 | Safari 12 shims in `build.js`: PointerEvent for touch, `Blob.text`, the `download` attribute, `L_DISABLE_3D`, the flex-gap rewrite. | Only old engines need them. Dev runs on current engines. |
| N4 | Upgrade pack hidden, gate sealing refused, sync messages. | The legacy build has no phone, so these are not needed there. |

## 3. Port from dev to legacy (dev has it, legacy does not)

| # | Item | Where |
|---|---|---|
| L1 | Storyline dropdown: a walk with no valid journey shown in the warning colour with a dot (`storyWalksOpen`, `noJourney`). | `quest-editor/index.html` (dev) |
| L2 | The items already listed in `docs/PARITY-legacy.md` as not yet ported (items 3 and 6). | see that file |

## 4. Also on the list (not legacy, but must reach both editors)

- **Irradiated quests and gates** (`docs/irradiated.md`): the spec branch `irradiated-spec` was cut from `main`, which is
  behind `dev`. Rebase it onto `dev` before any work starts, then port to the legacy build like any other feature.
- **Signing inventory** (`docs/signing-inventory.md` on `irradiated-spec`): the items there apply to `dev`.
