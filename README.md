# Compact model picker

A DSH Web plugin that replaces the composer's model seat with one compact surface.

## Where it lives

- **Composer row**: replaces the model seat with one compact floating panel for switching models
  and thinking effort.
- **Left sidebar → Model Display** (below Context Insights): opens a dedicated settings page for
  the composer popup — toggle **Show "Recent" models**, turn whole **providers** on or off, pick how
  many models each family shows while collapsed, check/uncheck which models appear first at a
  glance, reorder pinned models, set the popup **width and height** (compact / standard / wide
  presets or 10 px sliders; family cards, lists, and the effort slider reflow to the chosen size),
  and see a live preview of the collapsed popup. Display choices are persisted to your DSH profile;
  the popup width/height are kept in this browser's `localStorage`, so each machine keeps its own
  size. Both take effect immediately.

The composer still shows a model chip; clicking it opens a single panel instead of the shipped
drill-down menu:

- **Recent models** as compact pills, then a **parallel family grid**: every provider family gets a
  card, and each card shows at least one model, so one model per family is visible at a glance.
  A card header's `+N` shows how many more that family has.
- **Show all N models** switches the grid to a full vertical list. **Search** covers every model,
  including the ones hidden behind **Show all**.
- **Thinking effort** sits below the model area, above the Agent teamwork row and the footer, and
  applies to the current model. It is a discrete-tick slider: the thumb follows the pointer with
  damping, sticks to
  the nearest stop (magnetic snapping), and commits once when it settles, so dragging never fires a
  request per pixel. Arrow keys, Home/End, or a click on the track pick a level directly; **Done**,
  the trigger, Escape, or a click outside closes the panel.
- **Agent teamwork** is a root-session switch at the bottom of the panel. It carries the same
  selection the shipped model menu exposes in `conversation.input.model.options`, which this picker
  replaces, so the capability is not lost when the picker owns the seat. Enabling saves through
  `remote.agentTeams.setEnabled`; disabling asks for confirmation once the session has recorded a
  model request. Listed subagent sessions get no switch, and addressed subagent sessions get no
  seat at all. Other plugins' contributions to that shipped child list remain hidden while the
  picker owns the seat: this runtime rejects a second seat registration that declares the same
  child slot.
- Model variants such as `gemini-4-argon-low`, `-medium`, `-high`, and `-xhigh` are folded into the
  family row: the list shows one `Gemini 4 Argon`, and the effort slider selects the matching
  variant id. A row click keeps the gateway's default (`Auto`); an explicit level selects the variant.
- Duplicate aliases such as `claude-opus-4.5` / `claude-opus-4-5` collapse to one row.
- Dated releases are real versions, not aliases: `deepseek-v4.1-flash-1017` stays a separate row
  and sorts above the older `-0731` inside its family, so the stronger release is reachable at a
  glance. An 8-digit Claude snapshot (`claude-opus-4-5-20251101`) collapses onto its base row and
  keeps the dated id, because that id is the one the gateway routes; its display name drops the
  stamp.

The selected effort is remembered per provider/model and reused the next time that model is
chosen.

## Settings

The plugin row in **Plugins** exposes these options (also editable in the profile's
`cordis.patch.yml`):

| Option | Default | Effect |
| --- | --- | --- |
| `showRecent` | `true` | Whether the compact "Recent" model pills appear above the family grid. |
| `hiddenProviders` | `[]` | Provider ids hidden from the picker entirely (`beidao-claude`, `beidao-gemini`, …). Hidden providers disappear from the family grid, search, and Recent pills. The current session keeps working; only the picker stops listing them. |
| `featured` | `[]` | `provider/model` routes promoted to the top of their family in the collapsed grid. A variant id (`provider/model-high`) is accepted and promotes the base model. |
| `featuredOnly` | `false` | When true, a family shows only its featured models while collapsed; a family with no featured route falls back to its top model so it stays visible. |
| `collapsedPerFamily` | `1` | How many models each family card shows while collapsed, from 1 to 6. 1 is the "one per family at a glance" layout. |

These options are read by the Host half and fetched by the picker when it mounts and when it opens.

## Thinking effort by provider

| Provider family | How effort works |
| --- | --- |
| DeepSeek, GPT and any adapter that advertises `reasoning` | Native effort: `session.selectModel` receives the adapter-owned effort id. |
| Gemini (models whose ids carry `-low`/`-medium`/`-high`/`-xhigh` variants) | The effort control selects the matching catalog model id; the request runs that exact variant. |
| Claude (no native effort metadata and no sibling variants) | Prompt-level effort: the Host half registers a system-prompt section for this session/model that asks for low, medium, high, or extra-high reasoning depth. No provider parameter is changed. The panel labels this mode **Prompt**. **Default** adds no instruction (the row click default), so the picker stays out of the way until the user chooses a level. |

The Gemini and Claude paths are deliberately marked as *pseudo* effort in the UI: the shipped model
selection contract still only sees provider/model (Gemini: the variant id), and the strength is
carried by the model id or by the system prompt.

## Persistence and boundaries

- Per-route effort, recents, the show-all toggle, and the popup width/height live in `localStorage`.
- Prompt-level effort lives in the Host process memory and is re-sent by the panel when a session
  is opened, so a Host restart is repaired by the next page mount.
- Addressed subagent sessions expose no composer model seat and are not affected.
- Replacing the seat means another plugin's contribution to the shipped
  `conversation.input.model.options` child list is not rendered while this picker owns the seat.
- Prompt-level effort is a soft control: it changes instructions, not sampling parameters. A model
  may still reason more or less than requested. It is derived state, not a session event: replaying
  or exporting the log does not reproduce the instruction, and a new page mount restores it from the
  remembered per-route preference.
