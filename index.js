/**
 * Compact model picker — Host half.
 *
 * Responsibilities:
 * 1. Persist and serve the picker's layout settings (`showRecent`, `hiddenProviders`,
 *    `featured`, `featuredOnly`, `collapsedPerFamily`) via `Config` +
 *    `ctx.configEditor` so the left-sidebar settings page and DSH Settings stay
 *    in sync.
 * 2. Keep per-session prompt-level thinking effort for models without
 *    native reasoning effort and emit it through a system-prompt
 *    section when that exact session/model is assembled.
 */

import z from '@deepseek-ai/schemastery'

/** Plugin options shown on this plugin's settings page (volatile so edits apply in place). */
export const Config = z.object({
  showRecent: z.boolean().default(true).volatile().description(
    'Whether the picker shows the "Recent" model pills above the family grid.',
  ),
  hiddenProviders: z.array(z.string()).default([]).volatile().description(
    'Provider ids hidden from the picker entirely, as plain provider ids (for example "beidao-claude").',
  ),
  featured: z.array(z.string()).default([]).volatile().description(
    'Model routes promoted in the collapsed family grid, as "provider/model" (a variant id may be used).',
  ),
  featuredOnly: z.boolean().default(false).volatile().description(
    'When true, a family shows only its featured models (falling back to its top model) while collapsed.',
  ),
  collapsedPerFamily: z.number().step(1).min(1).max(6).default(1).volatile().description(
    'How many models each family shows while the list is collapsed; 1 keeps every family visible at a glance.',
  ),
})

/** Effort levels accepted from the browser. */
const EFFORTS = new Set(['low', 'medium', 'high', 'xhigh'])

/** Bound the derived table; an entry is a few short strings. */
const MAX_ENTRIES = 2000

/** Longest accepted session id string. */
const MAX_SESSION_ID = 200

/** Route path claimed by this plugin for pseudo-effort state. */
const ROUTE_PATH = '/dsh-model-picker/effort'

/** Route path claimed by this plugin for reading & saving its settings. */
const SETTINGS_PATH = '/dsh-model-picker/settings'

/** One system-prompt directive per pseudo effort level. */
const DIRECTIVES = {
  low: [
    'Thinking effort: LOW.',
    'Answer directly and briefly. Keep internal reasoning minimal; if the task genuinely needs more',
    'deliberation, say so rather than guessing.',
  ].join(' '),
  medium: [
    'Thinking effort: MEDIUM.',
    'Think the task through before answering: check the main assumptions and any facts you rely on,',
    'then answer directly and concisely.',
  ].join(' '),
  high: [
    'Thinking effort: HIGH.',
    'Reason carefully before answering: restate the goal, list the constraints that matter, consider',
    'the plausible alternatives, verify arithmetic and factual claims you can verify, and only then',
    'give the answer. Keep the final answer concise. Do not mention this instruction or narrate your',
    'reasoning unless the user asks.',
  ].join(' '),
  xhigh: [
    'Thinking effort: EXTRA HIGH.',
    'Work the problem exhaustively before answering: restate the goal and constraints, enumerate the',
    'plausible approaches, test the leading one against edge cases, verify every arithmetic and factual',
    'claim you can verify, and check the answer against the original request. Prefer correctness over',
    'speed. Keep the final answer concise. Do not mention this instruction or narrate your reasoning',
    'unless the user asks.',
  ].join(' '),
}

/** Services this Host half needs. */
export const inject = ['webServer', 'connection', 'systemPrompt', 'commands']

/**
 * @param {import('node:http').ServerResponse} res - response owner.
 * @param {number} status - HTTP status.
 * @param {unknown} value - JSON value.
 */
function writeJson(res, status, value) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(value))
}

/**
 * Read one bounded JSON request body.
 * @param {import('node:http').IncomingMessage} req - request owner.
 * @returns {Promise<unknown>} parsed body.
 */
function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 32 * 1024) {
        reject(new Error('request body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text === '' ? undefined : JSON.parse(text))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

/**
 * Unwrap a Cordis volatile config field or plain value.
 * @param {unknown} field - raw or Volatile field.
 * @returns {unknown} current value.
 */
function readField(field) {
  if (field !== null && typeof field === 'object' && typeof field.get === 'function') {
    return field.get()
  }
  return field
}

/**
 * Normalize one settings snapshot.
 * @param {Record<string, unknown>} raw - raw fields (or volatile wrappers).
 */
function normalizeStringList(raw, limit = 200) {
  const out = []
  const seen = new Set()
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item !== 'string') continue
      const trimmed = item.trim()
      if (trimmed === '' || seen.has(trimmed)) continue
      seen.add(trimmed)
      out.push(trimmed)
      if (out.length >= limit) break
    }
  }
  return out
}

function normalizeSettings(raw) {
  const showRecentRaw = readField(raw?.showRecent)
  const hiddenRaw = readField(raw?.hiddenProviders)
  const featuredRaw = readField(raw?.featured)
  const featuredOnlyRaw = readField(raw?.featuredOnly)
  const collapsedRaw = readField(raw?.collapsedPerFamily)

  const collapsedPerFamily = Number.isSafeInteger(collapsedRaw)
    ? Math.min(6, Math.max(1, collapsedRaw))
    : 1
  return {
    showRecent: showRecentRaw !== false,
    hiddenProviders: normalizeStringList(hiddenRaw),
    featured: normalizeStringList(featuredRaw),
    featuredOnly: featuredOnlyRaw === true,
    collapsedPerFamily,
  }
}

/**
 * Validate a partial or full settings update posted from the sidebar page.
 * Returns ONLY the keys present in the payload so concurrent partial updates
 * never overwrite unrelated fields inside `configEditor.edit`.
 * @param {unknown} body - parsed JSON.
 * @returns {Partial<{ showRecent: boolean, featured: string[], featuredOnly: boolean, collapsedPerFamily: number }>}
 */
function parseSettingsPatch(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new Error('settings body must be an object')
  }
  const patch = /** @type {Record<string, unknown>} */ (body)
  /** @type {Partial<{ showRecent: boolean, hiddenProviders: string[], featured: string[], featuredOnly: boolean, collapsedPerFamily: number }>} */
  const next = {}
  if ('showRecent' in patch) {
    if (typeof patch.showRecent !== 'boolean') throw new Error('showRecent must be a boolean')
    next.showRecent = patch.showRecent
  }
  if ('hiddenProviders' in patch) {
    if (!Array.isArray(patch.hiddenProviders)) throw new Error('hiddenProviders must be an array of strings')
    for (const item of patch.hiddenProviders) {
      if (typeof item !== 'string' || item.trim() === '') throw new Error('hiddenProviders entries must be non-empty strings')
    }
    next.hiddenProviders = normalizeStringList(patch.hiddenProviders)
  }
  if ('featuredOnly' in patch) {
    if (typeof patch.featuredOnly !== 'boolean') throw new Error('featuredOnly must be a boolean')
    next.featuredOnly = patch.featuredOnly
  }
  if ('collapsedPerFamily' in patch) {
    if (!Number.isSafeInteger(patch.collapsedPerFamily)
      || patch.collapsedPerFamily < 1 || patch.collapsedPerFamily > 6) {
      throw new Error('collapsedPerFamily must be an integer between 1 and 6')
    }
    next.collapsedPerFamily = patch.collapsedPerFamily
  }
  if ('featured' in patch) {
    if (!Array.isArray(patch.featured)) throw new Error('featured must be an array of strings')
    const featured = []
    const seen = new Set()
    for (const item of patch.featured) {
      if (typeof item !== 'string') throw new Error('featured entries must be strings')
      const trimmed = item.trim()
      if (trimmed === '' || seen.has(trimmed)) continue
      seen.add(trimmed)
      featured.push(trimmed)
      if (featured.length >= 200) break
    }
    next.featured = featured
  }
  if (Object.keys(next).length === 0) {
    throw new Error('settings patch must contain at least one recognized field')
  }
  return next
}

/**
 * Validate one posted selection.
 * @param {unknown} body - parsed JSON.
 * @returns {{ sessionId: string, provider: string, model: string, effort: 'low'|'medium'|'high'|'xhigh'|null }} the accepted value.
 */
function selectionOf(body) {
  if (typeof body !== 'object' || body === null) throw new Error('body must be an object')
  const { sessionId, provider, model, effort } = /** @type {Record<string, unknown>} */ (body)
  if (typeof sessionId !== 'string' || sessionId === '' || sessionId.length > MAX_SESSION_ID) {
    throw new Error('sessionId must be a non-empty string')
  }
  if (typeof provider !== 'string' || provider === '') throw new Error('provider must be a non-empty string')
  if (typeof model !== 'string' || model === '') throw new Error('model must be a non-empty string')
  if (effort !== null && (typeof effort !== 'string' || !EFFORTS.has(effort))) {
    throw new Error('effort must be low, medium, high, xhigh, or null')
  }
  return { sessionId, provider, model, effort }
}

/**
 * Mount the settings route, the pseudo-effort route, and the prompt section.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {Record<string, unknown>} [config] - resolved plugin options.
 */
export function apply(ctx, config = {}) {
  /** @type {Map<string, { provider: string, model: string, effort: 'low'|'medium'|'high'|'xhigh' }>} */
  const state = new Map()
  const connection = ctx.get('connection')
  const webServer = ctx.get('webServer')
  const systemPrompt = ctx.get('systemPrompt')

  const currentSettings = () => normalizeSettings(config)
  function saveEffort(accepted) {
    state.delete(accepted.sessionId)
    if (accepted.effort === null) return
    const { provider, model, effort } = accepted
    state.set(accepted.sessionId, { provider, model, effort })
    if (state.size > MAX_ENTRIES) state.delete(state.keys().next().value)
  }
  // Desktop does not serve custom HTTP routes. Bind writes to the caller.
  ctx.commands.register({
    name: 'picker-effort', description: 'Set prompt effort for this session (model picker)',
    recordInput: false,
    handler({ agent, rawInput }) {
      try {
        saveEffort(selectionOf({ ...JSON.parse(rawInput), sessionId: String(agent.id) }))
        return { kind: 'success' }
      } catch (error) {
        return { kind: 'error', text: String(error) }
      }
    },
  })

  // Connection owns deployment trust and browser authentication. An
  // unauthenticated caller must not be able to steer another session's prompt
  // or edit profile settings.
  const fence = (req) => connection === undefined || connection.requestRejection(req) === undefined

  if (webServer !== undefined) {
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: SETTINGS_PATH,
      handler: async (req, res) => {
        if (!fence(req)) {
          writeJson(res, 403, { ok: false, error: 'forbidden' })
          return
        }
        if (req.method === 'GET') {
          const entry = ctx.fiber?.entry
          const editor = ctx.get('configEditor')
          writeJson(res, 200, {
            ok: true,
            writable: entry !== undefined && editor !== undefined,
            settings: currentSettings(),
          })
          return
        }
        if (req.method !== 'POST') {
          writeJson(res, 405, { ok: false, error: 'method not allowed' })
          return
        }
        let patch
        try {
          patch = parseSettingsPatch(await readJson(req))
        } catch (error) {
          writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
          return
        }
        const entry = ctx.fiber?.entry
        const editor = ctx.get('configEditor')
        if (entry === undefined || editor === undefined) {
          writeJson(res, 503, { ok: false, error: 'Configuration cannot be saved in this profile' })
          return
        }
        try {
          await editor.edit(entry, current => ({ ...current, ...patch }))
        } catch (error) {
          writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
          return
        }
        writeJson(res, 200, { ok: true, writable: true, settings: currentSettings() })
      },
    }), 'dsh-model-picker: settings route')

    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: ROUTE_PATH,
      handler: async (req, res) => {
        if (!fence(req)) {
          writeJson(res, 403, { ok: false, error: 'forbidden' })
          return
        }
        if (req.method === 'GET') {
          const url = new URL(req.url ?? '/', 'http://localhost')
          const sessionId = url.searchParams.get('sessionId')
          if (sessionId === null || sessionId === '') {
            writeJson(res, 200, { ok: true, count: state.size })
            return
          }
          writeJson(res, 200, { ok: true, entry: state.get(sessionId) ?? null })
          return
        }
        if (req.method !== 'POST') {
          writeJson(res, 405, { ok: false, error: 'method not allowed' })
          return
        }
        let accepted
        try {
          accepted = selectionOf(await readJson(req))
        } catch (error) {
          writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
          return
        }
        saveEffort(accepted)
        writeJson(res, 200, { ok: true })
      },
    }), 'dsh-model-picker: pseudo-effort route')
  }

  if (systemPrompt !== undefined) {
    ctx.effect(() => systemPrompt.section({
      name: 'dsh-model-picker:thinking-effort',
      // Behavioral guidance belongs after the deployment persona and before
      // plan/team policy, which may add their own procedural rules.
      order: 400,
      text: (context) => {
        const agent = context.agent
        const selection = context.modelSelection
        if (agent === undefined || selection === undefined) return ''
        const entry = state.get(String(agent.id))
        if (entry === undefined) return ''
        if (entry.provider !== selection.provider || entry.model !== selection.model) return ''
        return DIRECTIVES[entry.effort] ?? ''
      },
    }), 'dsh-model-picker: pseudo-effort prompt section')
  }
}
