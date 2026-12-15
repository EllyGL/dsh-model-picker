window.__ModuleLoader__.load({
  id: 'dsh-model-picker',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } = React

    // The portal is optional: the panel is position: fixed either way, and a
    // runtime without react-dom still gets a usable (if more clippable) menu.
    let createPortal = null
    try {
      const reactDom = require('react-dom')
      if (reactDom !== null && typeof reactDom.createPortal === 'function') createPortal = reactDom.createPortal
    } catch {
      createPortal = null
    }

    const NS = 'dshModelPicker'
    const PANEL_ID = 'dsh-model-picker'
    const STORAGE_KEY = 'dsh-model-picker:v1'
    const ROUTE = 'dsh-model-picker/effort'
    const SETTINGS_ROUTE = 'dsh-model-picker/settings'
    const DEFAULT_SETTINGS = { showRecent: true, hiddenProviders: [], featured: [], featuredOnly: false, collapsedPerFamily: 1, writable: true }
    const EMPTY_SETTINGS_STORE = {
      subscribe: () => () => {},
      getSnapshot: () => DEFAULT_SETTINGS,
    }

    /** Stable empty store used while a session has no selectable directory. */
    const EMPTY_DIRECTORY_STATE = {
      current: null,
      retainedEffort: undefined,
      routable: null,
      groups: [],
      failures: [],
      status: 'idle',
      pending: null,
      error: null,
    }
    const EMPTY_DIRECTORY = {
      subscribe: () => () => {},
      getSnapshot: () => EMPTY_DIRECTORY_STATE,
    }
    const VARIANT_LEVELS = ['minimal', 'low', 'medium', 'high', 'xhigh']

    const zh = {
      'provider.account': 'DeepSeek 账号',
      'menu.aria': '模型与思考强度',
      'search.placeholder': '搜索模型…',
      'search.clear': '清除搜索',
      'empty': '没有匹配的模型',
      'noModels': '暂无可用模型',
      'recent': '最近使用',
      'effort.title': '思考强度',
      'effort.auto': '自动',
      'effort.low': '低',
      'effort.medium': '中',
      'effort.high': '高',
      'effort.xhigh': '极高',
      'effort.minimal': '极低',
      'effort.providerDefault': '默认',
      'effort.nativeMode': '原生',
      'effort.variantMode': '变体',
      'effort.promptMode': '提示词',
      'effort.promptHint': '该模型没有原生强度参数，这里通过系统提示词控制推理深度。',
      'effort.variantHint': '选择该家族的 -low/-medium/-high 模型变体，按变体真实生效。',
      'showAll': '显示全部 {n} 个模型',
      'showLess': '收起完整列表',
      'done': '完成',
      'team.title': 'Agent 团队',
      'team.desc': '本会话与其子代理共享一块任务板，并启用团队任务工具。',
      'team.on': '已开启',
      'team.off': '已关闭',
      'team.confirm': '关闭后，本会话及其子代理树的后续步骤不再获得团队任务工具与协作指引。已建立的任务与子代理会保留；关闭也可能降低缓存复用，后续请求可能重新计费。',
      'team.confirmYes': '确认关闭',
      'team.cancel': '取消',
      'team.failed': '团队模式切换失败：{message}',
      'team.unavailable': '当前配置没有提供 Agent 团队服务',
      'warning.groupLoad': '{name} 加载失败：{message}',
      'fallback': '请选择模型',
      'loading': '正在加载模型…',
      'aria': '选择模型，当前 {model}',
      'ariaEffort': '选择模型，当前 {model}，思考强度 {effort}',
      'error.action': '模型切换失败：{message}',
      'sessionInUse': '当前会话已被占用，可能是其他正在运行的 DSH 导致的。请退出其他 DSH 后重试。',
      'retry': '重试',
      'panel.title': '模型显示',
      'panel.subtitle': '配置输入框模型弹窗第一眼展示的模型与“最近使用”开关',
      'panel.back': '返回对话',
      'panel.showRecent': '显示“最近使用”模型',
      'panel.showRecentDesc': '在弹窗顶部显示最近切换过的模型胶囊，方便快速切回。',
      'panel.perFamily': '每家默认显示数量',
      'panel.perFamilyDesc': '弹窗未展开时，每个模型家族卡片里展示几个模型（1–6）。',
      'panel.perFamilyIgnored': '已开启“仅显示勾选的模型”，每家用勾选的模型；点一个数字会同时关闭它并应用该数量。',
      'panel.featuredOnly': '仅显示勾选的模型',
      'panel.featuredOnlyDesc': '开启后，未展开时每家只显示下方勾选的模型；若某家未勾选则回退到该家首位模型。',
      'panel.providers': '提供商显示',
      'panel.providersDesc': '关闭某个提供商后，它的模型不再出现在选择弹窗里（包含搜索与最近使用）。',
      'panel.providerShown': '显示',
      'panel.providerHidden': '已隐藏',
      'panel.providerCount': '{n} 个模型',
      'panel.allProvidersHidden': '所有提供商都已隐藏，弹窗将没有可选模型。',
      'panel.modelsHeading': '首屏展示的模型',
      'panel.modelsHint': '点击模型卡片勾选/取消；已勾选的模型会优先出现在对应家族卡片第一眼。右侧显示当前生效的弹窗首屏预览。',
      'panel.selectedCount': '已选 {n} 个',
      'panel.clearFeatured': '恢复默认排序',
      'panel.preview': '弹窗首屏预览',
      'panel.saving': '保存中…',
      'panel.saved': '已保存',
      'panel.saveFailed': '保存失败：{message}',
      'panel.readOnly': '当前环境不支持写入配置，仅可预览。',
      'panel.catalogLoading': '正在加载模型目录…',
      'panel.catalogError': '模型目录加载失败：{message}',
      'panel.moveUp': '前移',
      'panel.moveDown': '后移',
      'panel.size': '弹窗大小',
      'panel.sizeDesc': '调整输入框弹窗的宽度与高度；模型卡片、列表和强度条会按尺寸自动重排。',
      'panel.width': '宽',
      'panel.height': '高',
      'panel.preset.compact': '紧凑',
      'panel.preset.standard': '标准',
      'panel.preset.wide': '宽屏',
    }

    const en = {
      'provider.account': 'DeepSeek Account',
      'menu.aria': 'Model and thinking effort',
      'search.placeholder': 'Search models…',
      'search.clear': 'Clear search',
      'empty': 'No matching models',
      'noModels': 'No models available',
      'recent': 'Recent',
      'effort.title': 'Thinking effort',
      'effort.auto': 'Auto',
      'effort.low': 'Low',
      'effort.medium': 'Medium',
      'effort.high': 'High',
      'effort.xhigh': 'Extra high',
      'effort.minimal': 'Minimal',
      'effort.providerDefault': 'Default',
      'effort.nativeMode': 'Native',
      'effort.variantMode': 'Variant',
      'effort.promptMode': 'Prompt',
      'effort.promptHint': 'This model exposes no native effort parameter; the choice is carried by a system-prompt instruction.',
      'effort.variantHint': 'Selects the family\'s -low/-medium/-high catalog variant, so the choice is a real model.',
      'showAll': 'Show all {n} models',
      'showLess': 'Collapse list',
      'done': 'Done',
      'team.title': 'Agent teamwork',
      'team.desc': 'Shares one task board across this session and its subagents, with the team task tools.',
      'team.on': 'On',
      'team.off': 'Off',
      'team.confirm': 'Turning this off removes the team task tools and teamwork guidance from later steps in this session and its subagent tree. Existing tasks and subagents are kept. It can also reduce cache reuse, so later requests may be billed again.',
      'team.confirmYes': 'Turn off',
      'team.cancel': 'Cancel',
      'team.failed': 'Agent teamwork change failed: {message}',
      'team.unavailable': 'This profile provides no Agent teamwork service',
      'warning.groupLoad': '{name} failed to load: {message}',
      'fallback': 'Select model',
      'loading': 'Loading models…',
      'aria': 'Select model, current {model}',
      'ariaEffort': 'Select model, current {model}, thinking effort {effort}',
      'error.action': 'Model switch failed: {message}',
      'sessionInUse': 'This session is already in use, possibly by another running DSH instance. Quit the other DSH instances and retry.',
      'retry': 'Retry',
      'panel.title': 'Model Display',
      'panel.subtitle': 'Choose which models appear first in the composer popup and whether to show Recent models',
      'panel.back': 'Back to chat',
      'panel.showRecent': 'Show "Recent" models',
      'panel.showRecentDesc': 'Display recently used model pills at the top of the composer popup.',
      'panel.perFamily': 'Models per family (collapsed)',
      'panel.perFamilyDesc': 'How many models each family card shows before clicking "Show all" (1–6).',
      'panel.perFamilyIgnored': 'Ignored while "Show pinned models only" is on — each family shows its pinned models. Picking a number turns that off and applies the count.',
      'panel.featuredOnly': 'Show pinned models only',
      'panel.featuredOnlyDesc': 'When collapsed, show only pinned models in each family (falls back to top model if none pinned).',
      'panel.providers': 'Providers',
      'panel.providersDesc': 'Turn a provider off to remove all of its models from the picker, including search and Recent.',
      'panel.providerShown': 'Shown',
      'panel.providerHidden': 'Hidden',
      'panel.providerCount': '{n} models',
      'panel.allProvidersHidden': 'Every provider is hidden, so the picker has no selectable models.',
      'panel.modelsHeading': 'First-glance models',
      'panel.modelsHint': 'Click models to pin or unpin them. Pinned models appear first in their family card.',
      'panel.selectedCount': '{n} pinned',
      'panel.clearFeatured': 'Reset to default order',
      'panel.preview': 'Collapsed popup preview',
      'panel.saving': 'Saving…',
      'panel.saved': 'Saved',
      'panel.saveFailed': 'Save failed: {message}',
      'panel.readOnly': 'This profile is read-only; changes cannot be saved.',
      'panel.catalogLoading': 'Loading model catalog…',
      'panel.catalogError': 'Failed to load model catalog: {message}',
      'panel.moveUp': 'Move earlier',
      'panel.moveDown': 'Move later',
      'panel.size': 'Popup size',
      'panel.sizeDesc': 'Set the composer popup width and height; family cards, lists, and the effort slider reflow to fit.',
      'panel.width': 'Width',
      'panel.height': 'Height',
      'panel.preset.compact': 'Compact',
      'panel.preset.standard': 'Standard',
      'panel.preset.wide': 'Wide',
    }

    // ── Storage ────────────────────────────────────────────────────────────
    /** Popup size bounds, in CSS pixels. */
    const PANEL_SIZE = { minWidth: 280, maxWidth: 560, minHeight: 300, maxHeight: 760 }

    /** Default popup size used when nothing is stored. */
    const PANEL_DEFAULT = { width: 340, height: 460 }

    /**
     * Clamp one stored dimension.
     * @param {unknown} value - stored value.
     * @param {number} min - lower bound.
     * @param {number} max - upper bound.
     * @param {number} fallback - value used when the stored one is unusable.
     * @returns {number} a usable pixel size.
     */
    function clampSize(value, min, max, fallback) {
      const number = Number(value)
      if (!Number.isFinite(number)) return fallback
      return Math.min(max, Math.max(min, Math.round(number)))
    }

    /** @returns {{ prefs: Record<string, string>, recent: string[], showAll: boolean, panel: { width: number, height: number } }} */
    function readStore() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw === null || raw === '') {
          return { prefs: {}, recent: [], showAll: false, panel: { ...PANEL_DEFAULT } }
        }
        const value = JSON.parse(raw)
        const prefs = value !== null && typeof value === 'object' && value.prefs !== null && typeof value.prefs === 'object'
          ? Object.fromEntries(Object.entries(value.prefs).filter(([, v]) => typeof v === 'string'))
          : {}
        const recent = Array.isArray(value?.recent)
          ? value.recent.filter(item => typeof item === 'string').slice(0, 8)
          : []
        const panel = {
          width: clampSize(value?.panel?.width, PANEL_SIZE.minWidth, PANEL_SIZE.maxWidth, PANEL_DEFAULT.width),
          height: clampSize(value?.panel?.height, PANEL_SIZE.minHeight, PANEL_SIZE.maxHeight, PANEL_DEFAULT.height),
        }
        return { prefs, recent, showAll: value?.showAll === true, panel }
      } catch {
        return { prefs: {}, recent: [], showAll: false, panel: { ...PANEL_DEFAULT } }
      }
    }

    /** @param {ReturnType<typeof readStore>} value */
    function writeStore(value) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      } catch {
        // Storage may be unavailable or full; the panel still works in memory.
      }
    }

    let cachedStore = readStore()
    const storeListeners = new Set()
    const sharedStore = {
      subscribe(listener) {
        storeListeners.add(listener)
        return () => { storeListeners.delete(listener) }
      },
      getSnapshot: () => cachedStore,
      update(updater) {
        const next = updater(cachedStore)
        if (next === cachedStore) return
        cachedStore = next
        writeStore(next)
        for (const listener of storeListeners) listener()
      },
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', event => {
        if (event.key !== STORAGE_KEY) return
        cachedStore = readStore()
        for (const listener of storeListeners) listener()
      })
    }

    // ── Catalog shaping ────────────────────────────────────────────────────
    const WORD_CASE = {
      openai: 'OpenAI', gpt: 'GPT', deepseek: 'DeepSeek', claude: 'Claude', gemini: 'Gemini',
      qwen: 'Qwen', kiro: 'Kiro', pro: 'Pro', flash: 'Flash', sol: 'Sol', astra: 'Astra',
      terra: 'Terra', luna: 'Luna', opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku',
      fable: 'Fable', argon: 'Argon', carbon: 'Carbon', hydrogen: 'Hydrogen', neon: 'Neon',
      compact: 'Compact', reserve: 'Reserve', mini: 'Mini', max: 'Max', turbo: 'Turbo',
      chat: 'Chat', reasoner: 'Reasoner', coder: 'Coder', plus: 'Plus',
    }

    /**
     * A short human name for a catalog id, used only when the catalog supplies
     * no distinct display name.
     * @param {{ id: string, name: string }} model - catalog model.
     * @returns {string} human name.
     */
    function prettyModelName(model) {
      if (typeof model.name === 'string' && model.name !== '' && model.name !== model.id) return model.name
      let id = String(model.id)
      // An 8-digit release stamp (claude-opus-4-5-20251101) is metadata, not a
      // name token; a 4-digit date (deepseek-v4.1-flash-1017) is shown because
      // it is how those releases are distinguished.
      id = id.replace(/-\d{8}$/, '')
      let prefix = ''
      const lower = id.toLowerCase()
      if (lower.startsWith('claude-')) id = id.slice(7)
      else if (lower.startsWith('gemini-')) id = id.slice(7)
      else if (lower.startsWith('deepseek-')) id = id.slice(9)
      else if (lower.startsWith('kiro-')) id = id.slice(5)
      else if (lower.startsWith('gpt-')) {
        prefix = 'GPT-'
        id = id.slice(4)
      }
      const tokens = id.split(/[-_]/).filter(Boolean)
      const out = []
      for (let i = 0; i < tokens.length; i += 1) {
        const token = tokens[i]
        if (/^\d+$/.test(token) && i > 0 && /^\d+$/.test(tokens[i - 1])) {
          out[out.length - 1] = `${out[out.length - 1]}.${token}`
          continue
        }
        if (/^\d+(?:\.\d+)?$/.test(token)) {
          out.push(token)
          continue
        }
        out.push(WORD_CASE[token.toLowerCase()] ?? `${token.charAt(0).toUpperCase()}${token.slice(1)}`)
      }
      return `${prefix}${out.join(' ')}`
    }

    /**
     * First version-like number in an id, dash-normalized (`4-5` → `45`).
     * @param {string} id - model id.
     * @returns {number} comparable version score.
     */
    function versionScore(id) {
      const match = id.toLowerCase().match(/(\d+(?:[.-]\d+)?)/)
      if (match === null) return 0
      const numeric = Number.parseFloat(match[1].replace('-', '.'))
      return Number.isFinite(numeric) ? numeric : 0
    }

    /**
     * Recency of a dated release id. `-1017` means October 17; `-20251101` is
     * normalized to `25*10000 + 1101` so it sorts above older releases without
     * outweighing a named variant.
     * @param {string} id - model id.
     * @returns {number} sortable date score (0 when the id carries no date).
     */
    function releaseDateScore(id) {
      const stamp = id.toLowerCase().match(/-(\d{8})$/)
      if (stamp !== null) {
        const year = Number(stamp[1].slice(0, 4)) % 100
        const monthDay = Number(stamp[1].slice(4))
        return year * 10000 + monthDay
      }
      const short = id.toLowerCase().match(/-(\d{4})$/)
      return short === null ? 0 : Number(short[1])
    }

    /**
     * Family-first ordering: strength tier, then generation, then a named
     * variant, then release recency (a newer dated release wins inside the
     * same family).
     * @param {{ id: string }} model - catalog model.
     * @returns {number} sortable score.
     */
    function modelRank(model) {
      const id = model.id.toLowerCase()
      let tier = 0
      let variant = 0
      if (/(?:^|[-_])(fable|opus|sonnet|haiku)(?:[-_]|$)/.test(id)) {
        tier = /opus/.test(id) ? 4 : /fable/.test(id) ? 3.5 : /sonnet/.test(id) ? 3 : 2
      } else if (id.includes('gpt')) {
        variant = /astra/.test(id) ? 4 : /sol/.test(id) ? 3 : /terra/.test(id) ? 2 : /luna/.test(id) ? 1 : /compact/.test(id) ? -1 : /reserve/.test(id) ? -2 : 0
      } else if (id.includes('gemini')) {
        variant = /flash/.test(id) ? 5 : /argon/.test(id) ? 4 : /carbon/.test(id) ? 3 : /hydrogen/.test(id) ? 2 : /neon/.test(id) ? 1 : 0
      } else if (id.includes('deepseek')) {
        variant = /pro/.test(id) ? 5 : /flash/.test(id) ? 4 : /chat/.test(id) ? 3 : /reasoner/.test(id) ? 2 : 0
      }
      return tier * 1000000000 + versionScore(id) * 10000000 + variant * 100000 + releaseDateScore(id)
    }

    /**
     * Duplicate-spelling key for a model: `claude-opus-4.5` and
     * `claude-opus-4-5` share one row.
     * @param {string} id - model id.
     * @returns {string} alias key.
     */
    function aliasKey(id) {
      const lower = id.toLowerCase().replace(/^kiro-/, '')
      const match = lower.match(/(fable|opus|sonnet|haiku)[-_. ]?(\d+(?:[.-]\d+)?)?/)
      if (match !== null) {
        return `${match[1]}:${match[2] === undefined ? '' : match[2].replace(/[.-]/g, '.')}`
      }
      return lower
    }

    /** Provider display order: the answers the user reaches for first. */
    const PROVIDER_ORDER = ['deepseek-account', 'deepseek-official', 'deepseek', 'beidao-gpt', 'beidao-claude', 'beidao-gemini']

    /**
     * @param {string} id - provider id.
     * @returns {number} sort index.
     */
    function providerRank(id) {
      const index = PROVIDER_ORDER.indexOf(id)
      return index === -1 ? PROVIDER_ORDER.length : index
    }

    /**
     * Collapse variant ids and duplicate aliases, then order each provider.
     * Featured routes (from the plugin's Settings) sort first inside their
     * family, in the user's order; everything else keeps the curated rank.
     * @param {readonly { id: string, name: string, models: readonly any[] }[]} groups - catalog groups.
     * @param {string} accountName - localized account provider name.
     * @param {readonly string[]} featured - `provider/model` routes to promote.
     * @returns {{ groups: { id: string, name: string, entries: any[] }[], total: number }} shaped catalog.
     */
    function buildCatalog(groups, accountName, featured = []) {
      const featuredIndex = new Map()
      for (const route of featured) {
        if (typeof route !== 'string') continue
        const key = route.trim()
        if (key === '' || featuredIndex.has(key)) continue
        featuredIndex.set(key, featuredIndex.size)
      }
      const featuredRankOf = (providerId, model, variants) => {
        const direct = featuredIndex.get(`${providerId}/${model.id}`)
        if (direct !== undefined) return direct
        for (const variantId of Object.values(variants)) {
          const index = featuredIndex.get(`${providerId}/${variantId}`)
          if (index !== undefined) return index
        }
        return Number.POSITIVE_INFINITY
      }
      const out = []
      let total = 0
      for (const group of groups) {
        const byId = new Map(group.models.map(model => [model.id, model]))
        const variantsByBase = new Map()
        for (const model of group.models) {
          const match = String(model.id).match(/^(.*)-(low|medium|high|xhigh|minimal)$/)
          if (match === null || !byId.has(match[1])) continue
          if (!variantsByBase.has(match[1])) variantsByBase.set(match[1], {})
          variantsByBase.get(match[1])[match[2]] = model.id
        }
        const candidates = []
        for (const model of group.models) {
          const variantMatch = String(model.id).match(/^(.*)-(low|medium|high|xhigh|minimal)$/)
          if (variantMatch !== null && byId.has(variantMatch[1])) continue
          const variants = variantsByBase.get(model.id) ?? {}
          const levels = VARIANT_LEVELS.filter(level => variants[level] !== undefined)
          candidates.push({
            providerId: group.id,
            providerName: group.id === 'deepseek-account' ? accountName : group.name,
            model,
            displayName: prettyModelName(model),
            variants,
            variantLevels: levels,
            rank: modelRank(model),
            alias: aliasKey(model.id),
            featuredRank: featuredRankOf(group.id, model, variants),
            featured: featuredRankOf(group.id, model, variants) !== Number.POSITIVE_INFINITY,
          })
        }
        candidates.sort((left, right) => {
          if (left.featuredRank !== right.featuredRank) {
            return left.featuredRank < right.featuredRank ? -1 : 1
          }
          return right.rank - left.rank
        })
        const seen = new Set()
        const entries = []
        for (const candidate of candidates) {
          if (seen.has(candidate.alias)) continue
          seen.add(candidate.alias)
          entries.push(candidate)
        }
        if (entries.length === 0) continue
        out.push({
          id: group.id,
          name: group.id === 'deepseek-account' ? accountName : group.name,
          entries,
        })
        total += entries.length
      }
      out.sort((left, right) => providerRank(left.id) - providerRank(right.id))
      return { groups: out, total }
    }

    /**
     * @param {{ providerId: string, model: { id: string } }} entry - catalog row.
     * @returns {string} stable route key.
     */
    function routeKey(entry) {
      return `${entry.providerId}/${entry.model.id}`
    }

    /**
     * The effort control for one row.
     * @param {{ providerId: string, model: any, variants: Record<string, string>, variantLevels: string[] | null }} entry - catalog row.
     * @returns {{ kind: 'native'|'variant'|'prompt'|'none', options: { id: string|undefined, label?: string, labelKey?: string }[], defaultId: string|undefined, levels: string[]|null }} plan.
     */
    function effortPlan(entry) {
      const reasoning = entry.model.reasoning
      if (reasoning !== null && typeof reasoning === 'object'
        && Array.isArray(reasoning.efforts) && reasoning.efforts.length > 0) {
        return {
          kind: 'native',
          options: reasoning.efforts.map(effort => ({ id: effort.id, label: effort.name })),
          defaultId: reasoning.defaultEffort,
          levels: null,
        }
      }
      if (Array.isArray(entry.variantLevels) && entry.variantLevels.length > 0) {
        return {
          kind: 'variant',
          options: [
            { id: 'auto', labelKey: 'effort.auto' },
            ...entry.variantLevels.map(level => ({ id: level, labelKey: `effort.${level}` })),
          ],
          // A row click keeps the gateway's own default; explicit levels are
          // one chip away. This avoids silently swapping the model the user
          // saw for a hidden `-medium` id.
          defaultId: 'auto',
          levels: entry.variantLevels,
        }
      }
      // A gateway can omit native effort metadata for any model family.
      // Keep the provider default until the user explicitly opts in.
      return {
        kind: 'prompt',
        options: [
          { id: 'default', labelKey: 'effort.providerDefault' },
          { id: 'low', labelKey: 'effort.low' },
          { id: 'medium', labelKey: 'effort.medium' },
          { id: 'high', labelKey: 'effort.high' },
          { id: 'xhigh', labelKey: 'effort.xhigh' },
        ],
        defaultId: 'default',
        levels: ['default', 'low', 'medium', 'high', 'xhigh'],
      }
    }

    /**
     * @param {{ variants: Record<string, string> }} entry - catalog row.
     * @param {string|undefined} modelId - current catalog model id.
     * @returns {string|undefined} effort level represented by that variant id.
     */
    function variantLevelOf(entry, modelId) {
      if (modelId === undefined) return undefined
      for (const level of VARIANT_LEVELS) {
        if (entry.variants[level] === modelId) return level
      }
      return undefined
    }

    /**
     * The effort currently in force for a row.
     * @param {any} state - directory snapshot.
     * @param {any} entry - catalog row.
     * @param {ReturnType<typeof effortPlan>} plan - effort plan.
     * @param {Record<string, string>} prefs - remembered efforts.
     * @returns {string|undefined} active effort id.
     */
    function effectiveEffort(state, entry, plan, prefs) {
      if (plan.kind === 'native') return state.current?.reasoningEffort ?? plan.defaultId
      if (plan.kind === 'variant') {
        if (state.current?.model === entry.model.id) return 'auto'
        const level = variantLevelOf(entry, state.current?.model)
        if (level !== undefined) return level
        const remembered = prefs[routeKey(entry)]
        if (remembered === 'auto' || (remembered !== undefined && plan.levels.includes(remembered))) return remembered
        return plan.defaultId
      }
      if (plan.kind === 'prompt') {
        const remembered = prefs[routeKey(entry)]
        return remembered !== undefined && plan.levels.includes(remembered) ? remembered : plan.defaultId
      }
      return undefined
    }

    /**
     * The effort a row click should apply.
     * @param {any} entry - catalog row.
     * @param {ReturnType<typeof effortPlan>} plan - effort plan.
     * @param {Record<string, string>} prefs - remembered efforts.
     * @returns {string|undefined} preferred effort id.
     */
    function preferredEffort(entry, plan, prefs) {
      if (plan.kind === 'native') {
        const remembered = prefs[routeKey(entry)]
        if (remembered !== undefined && plan.options.some(option => option.id === remembered)) return remembered
        return plan.defaultId
      }
      if (plan.kind === 'variant') {
        const remembered = prefs[routeKey(entry)]
        if (remembered === 'auto') return 'auto'
        if (remembered !== undefined && plan.levels.includes(remembered)) return remembered
        return plan.defaultId
      }
      if (plan.kind === 'prompt') {
        const remembered = prefs[routeKey(entry)]
        if (remembered !== undefined && plan.levels.includes(remembered)) return remembered
        return plan.defaultId
      }
      return undefined
    }

    /**
     * @param {ReturnType<typeof effortPlan>} plan - effort plan.
     * @param {string|undefined} effortId - effort id or undefined for provider default.
     * @param {(key: string, params?: Record<string, string|number>) => string} t - translate.
     * @returns {string|undefined} visible effort label.
     */
    function effortLabel(plan, effortId, t) {
      if (plan.kind === 'none') return undefined
      if (effortId === undefined) return t('effort.providerDefault')
      const option = plan.options.find(item => item.id === effortId)
      if (option === undefined) return String(effortId)
      return option.labelKey !== undefined ? t(option.labelKey) : option.label
    }

    /**
     * @param {any} entry - catalog row.
     * @param {any} current - directory current selection.
     * @returns {boolean} whether the row represents the current selection, including
     * variant ids and the duplicate spellings folded into one row.
     */
    function entryMatchesCurrent(entry, current) {
      if (current === null || current === undefined || entry.providerId !== current.provider) return false
      if (entry.model.id === current.model) return true
      if (Object.values(entry.variants).includes(current.model)) return true
      return aliasKey(entry.model.id) === aliasKey(current.model)
    }

    /**
     * @param {{ groups: { entries: any[] }[] }} catalog - shaped catalog.
     * @param {any} current - directory current selection.
     * @returns {any} the entry representing the current selection.
     */
    function currentEntryOf(catalog, current) {
      if (current === null || current === undefined) return undefined
      for (const group of catalog.groups) {
        for (const entry of group.entries) {
          if (entryMatchesCurrent(entry, current)) return entry
        }
      }
      return undefined
    }

    /**
     * @param {{ groups: { entries: any[] }[] }} catalog - shaped catalog.
     * @param {string} key - provider/model route key.
     * @returns {any} the matching entry.
     */
    function entryByRoute(catalog, key) {
      for (const group of catalog.groups) {
        for (const entry of group.entries) {
          if (routeKey(entry) === key) return entry
        }
      }
      return undefined
    }

    /**
     * Send the prompt-level effort for this session, or clear it.
     * @param {string} sessionId - owning session.
     * @param {{ provider: string, model: string, effort: 'low'|'medium'|'high'|null }} payload - state.
     */
    let commands
    async function postEffort(sessionId, payload, explicit = false) {
      try {
        if (commands) {
          if (!explicit && payload.effort === null) return null
          const response = await commands.execute(sessionId, `/picker-effort ${JSON.stringify(payload)}`, [])
          const result = response?.value?.result ?? response?.result
          return result?.kind === 'success' ? null : response?.error?.message ?? result?.text ?? 'picker-effort unavailable'
        }
        const response = await fetch(new URL(ROUTE, document.baseURI).href, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId, ...payload }),
          keepalive: true,
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || body?.ok !== true) return body?.error ?? `HTTP ${response.status}`
        return null
      } catch (error) {
        return error instanceof Error ? error.message : String(error)
      }
    }

    /**
     * Normalize one settings payload returned by the Host.
     * @param {unknown} raw - settings object.
     * @returns {{ showRecent: boolean, hiddenProviders: string[], featured: string[], featuredOnly: boolean, collapsedPerFamily: number }}
     */
    function normalizeClientSettings(raw) {
      if (raw === null || typeof raw !== 'object') return DEFAULT_SETTINGS
      return {
        showRecent: raw.showRecent !== false,
        hiddenProviders: Array.isArray(raw.hiddenProviders)
          ? raw.hiddenProviders.filter(item => typeof item === 'string' && item !== '')
          : [],
        featured: Array.isArray(raw.featured)
          ? raw.featured.filter(item => typeof item === 'string')
          : [],
        featuredOnly: raw.featuredOnly === true,
        collapsedPerFamily: Number.isSafeInteger(raw.collapsedPerFamily)
          ? Math.min(6, Math.max(1, raw.collapsedPerFamily))
          : DEFAULT_SETTINGS.collapsedPerFamily,
      }
    }

    /**
     * Drop providers the user hid, recomputing the visible total.
     * @param {{ groups: { id: string, name: string, entries: any[] }[], total: number }} catalog - shaped catalog.
     * @param {readonly string[]} hiddenProviders - provider ids to hide.
     */
    function filterHiddenProviders(catalog, hiddenProviders) {
      if (!Array.isArray(hiddenProviders) || hiddenProviders.length === 0) return catalog
      const hidden = new Set(hiddenProviders)
      const groups = catalog.groups.filter(group => !hidden.has(group.id))
      if (groups.length === catalog.groups.length) return catalog
      let total = 0
      for (const group of groups) total += group.entries.length
      return { groups, total }
    }

    /**
     * Read the Host-rendered plugin options (which models the collapsed grid
     * features, and how many each family shows).
     * @returns {Promise<{ settings: { showRecent: boolean, featured: string[], featuredOnly: boolean, collapsedPerFamily: number }, writable: boolean } | null>}
     */
    async function fetchSettings() {
      if (typeof document === 'undefined' || typeof document.baseURI !== 'string' || document.baseURI === '') return null
      try {
        const url = new URL(SETTINGS_ROUTE, document.baseURI).href
        const response = await fetch(url, {
          method: 'GET',
          headers: { accept: 'application/json' },
          cache: 'no-store',
          credentials: 'same-origin',
        })
        if (!response.ok) return null
        const body = await response.json()
        if (body?.settings === null || typeof body?.settings !== 'object') return null
        return {
          writable: body.writable !== false,
          settings: normalizeClientSettings(body.settings),
        }
      } catch {
        return null
      }
    }

    /**
     * Save updated plugin options to the Host profile via configEditor.
     * @param {Partial<{ showRecent: boolean, featured: string[], featuredOnly: boolean, collapsedPerFamily: number }>} patch
     * @returns {Promise<{ ok: true, settings: ReturnType<typeof normalizeClientSettings>, writable: boolean } | { ok: false, error: string }>}
     */
    async function postSettings(patch) {
      if (typeof document === 'undefined' || typeof document.baseURI !== 'string' || document.baseURI === '') {
        return { ok: false, error: 'unavailable' }
      }
      try {
        const url = new URL(SETTINGS_ROUTE, document.baseURI).href
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(patch),
          credentials: 'same-origin',
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || body?.ok !== true) {
          return { ok: false, error: typeof body?.error === 'string' ? body.error : `HTTP ${response.status}` }
        }
        return {
          ok: true,
          writable: body.writable !== false,
          settings: normalizeClientSettings(body.settings),
        }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    }

    /**
     * Panel position from the trigger's viewport rectangle.
     * @param {DOMRect} rect - trigger rectangle.
     * @param {{ width: number, height: number }} [panel] - requested popup size.
     * @returns {{ left: number, width: number, top?: number, bottom?: number, maxHeight: number }} fixed position.
     */
    function panelPosition(rect, panel) {
      const size = panel ?? PANEL_DEFAULT
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const width = Math.max(240, Math.min(PANEL_SIZE.maxWidth, size.width, viewportWidth - 32))
      const left = Math.max(16, Math.min(rect.left, viewportWidth - width - 16))
      const preferred = Math.max(PANEL_SIZE.minHeight, Math.min(PANEL_SIZE.maxHeight, size.height))
      const above = rect.top - 12
      const below = viewportHeight - rect.bottom - 12
      // Never let the fixed chrome (search, effort, team, footer) sit outside
      // the viewport: the popup is capped by the measured space and by the
      // viewport itself.
      const ceiling = Math.max(0, viewportHeight - 24)
      if (above >= Math.min(preferred, 240) || above >= below) {
        return {
          left,
          width,
          bottom: viewportHeight - rect.top + 8,
          maxHeight: Math.max(0, Math.min(preferred, above - 8, ceiling)),
        }
      }
      return {
        left,
        width,
        top: rect.bottom + 8,
        maxHeight: Math.max(0, Math.min(preferred, below - 8, ceiling)),
      }
    }

    const CheckIcon = () => h('svg', {
      width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
    }, h('path', {
      d: 'M3.5 8.5 6.5 11.5 12.5 4.5', stroke: 'currentColor', strokeWidth: 1.8,
      strokeLinecap: 'round', strokeLinejoin: 'round',
    }))

    const SlidersIcon = () => h('svg', {
      width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
    },
    h('path', { d: 'M2.5 4.5h11M2.5 11.5h11', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
    h('circle', { cx: 10, cy: 4.5, r: 1.8, fill: 'currentColor' }),
    h('circle', { cx: 6, cy: 11.5, r: 1.8, fill: 'currentColor' }))

    const ChevronIcon = ({ open }) => h('svg', {
      className: `dmp-chevron${open ? ' dmp-chevron-open' : ''}`,
      width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
    }, h('path', {
      d: 'M4 6.5 8 10.5 12 6.5', stroke: 'currentColor', strokeWidth: 1.6,
      strokeLinecap: 'round', strokeLinejoin: 'round',
    }))

    const SearchIcon = () => h('svg', {
      width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
    }, h('circle', { cx: 7, cy: 7, r: 4.2, stroke: 'currentColor', strokeWidth: 1.4 }),
    h('path', { d: 'm10.2 10.2 3.1 3.1', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }))

    const PanelSidebarIcon = ({ size = 16 }) => h('svg', {
      width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
    },
    h('path', { d: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
    h('circle', { cx: 10.5, cy: 4.5, r: 1.6, fill: 'currentColor' }),
    h('circle', { cx: 5.5, cy: 8, r: 1.6, fill: 'currentColor' }),
    h('circle', { cx: 9.5, cy: 11.5, r: 1.6, fill: 'currentColor' }))

    /**
     * Brand accent for the effort slider's filled segment, keyed by the model
     * family so the control reads as "this provider" rather than one generic
     * blue. Unknown families fall back to the theme's brand primary.
     * @param {any} entry - current catalog row.
     * @returns {string} a CSS colour.
     */
    function providerAccent(entry) {
      if (entry === undefined || entry === null) return 'var(--dsw-alias-brand-primary)'
      const id = `${entry.providerId ?? ''} ${entry.providerName ?? ''}`.toLowerCase()
      // Provider identity colours: DeepSeek keeps the theme brand blue, GPT the
      // blue of the ChatGPT slider, Claude Anthropic's clay accent, Gemini its
      // four-colour gradient.
      if (/gpt|openai/.test(id)) return '#539af8'
      if (/claude|anthropic/.test(id)) return '#d97757'
      if (/gemini|google/.test(id)) {
        return 'linear-gradient(90deg, #4285f4 0%, #9b72cb 34%, #d96570 67%, #f9ab00 100%)'
      }
      // DeepSeek's own brand blue (the theme's brand token is the ink accent).
      return '#4d6bfe'
    }

    /**
     * Codex-style reasoning-effort slider: one continuous track with a snap
     * point per plan stop. The thumb follows the pointer through a damped
     * rAF step, settles onto the nearest stop on release (snapping), and only
     * then commits once — dragging never fires a request per pixel. Stops are
     * exactly the plan's options, so native effort, Gemini variant ids, and
     * Claude prompt-level effort keep their existing semantics.
     */
    function EffortSlider({ t, options, activeIndex, disabled, onPick, accent }) {
      const last = Math.max(0, options.length - 1)
      const trackRef = useRef(null)
      const frameRef = useRef(0)
      const valueRef = useRef(activeIndex)
      const targetRef = useRef(activeIndex)
      const pointerRef = useRef(null)
      const pendingRef = useRef(false)
      const settledRef = useRef(activeIndex)
      const activeRef = useRef(activeIndex)
      const pickRef = useRef(onPick)
      const optionsRef = useRef(options)
      pickRef.current = onPick
      optionsRef.current = options
      activeRef.current = activeIndex
      const [value, setValue] = useState(activeIndex)
      const [dragging, setDragging] = useState(false)
      const [particles, setParticles] = useState([])
      const particleIdRef = useRef(0)

      // Follow an effort chosen outside the slider (row click, a new catalog
      // snapshot) unless a drag or a commit is in flight.
      useEffect(() => {
        if (pointerRef.current !== null || pendingRef.current) return
        valueRef.current = activeIndex
        targetRef.current = activeIndex
        settledRef.current = activeIndex
        setValue(activeIndex)
      }, [activeIndex])

      useEffect(() => () => {
        if (frameRef.current !== 0) cancelAnimationFrame(frameRef.current)
      }, [])

      // Animation only. The commit happens synchronously at the settle points
      // below, so closing the panel can never drop a pending selection.
      const tick = () => {
        frameRef.current = 0
        const target = targetRef.current
        const next = valueRef.current + (target - valueRef.current) * 0.32
        valueRef.current = Math.abs(target - next) < 0.004 ? target : next
        setValue(valueRef.current)
        if (valueRef.current !== target) frameRef.current = requestAnimationFrame(tick)
      }

      const animateTo = next => {
        targetRef.current = Math.max(0, Math.min(last, next))
        if (frameRef.current === 0) frameRef.current = requestAnimationFrame(tick)
      }

      /** Put the thumb back on the effort that is actually in force. */
      const resync = () => {
        const index = activeRef.current
        settledRef.current = index
        valueRef.current = index
        targetRef.current = index
        setValue(index)
      }

      /**
       * Commit one stop and keep the control honest about the outcome.
       * @param {number} index - requested stop.
       */
      const commitAt = index => {
        const list = optionsRef.current
        const clamped = Math.max(0, Math.min(list.length - 1, index))
        if (clamped === settledRef.current) return
        const previousIndex = settledRef.current
        settledRef.current = clamped
        // Moving up the scale rewards the gesture with a spark burst.
        if (clamped > previousIndex && last > 0) spawnBoost(4, clamped / last)
        pendingRef.current = true
        const settle = ok => {
          pendingRef.current = false
          if (ok === false) resync()
        }
        Promise.resolve(pickRef.current(list[clamped]?.id)).then(settle, () => settle(false))
      }

      const valueAt = clientX => {
        const rect = trackRef.current?.getBoundingClientRect()
        if (rect === undefined || rect.width <= 0) return 0
        return Math.max(0, Math.min(last, ((clientX - rect.left) / rect.width) * last))
      }

      // Magnetic snap: inside a narrow band the target sits exactly on a stop,
      // so the thumb visibly sticks there and releases outside the band.
      const magnet = raw => {
        const nearest = Math.round(raw)
        return Math.abs(raw - nearest) < 0.16 ? nearest : raw
      }

      /**
       * Spawn the "boost" sparks: small white dots that drift right while they
       * fade in, only while the effort moves up. Positions are percentages of
       * the track, so they follow whatever popup size the user picked.
       * @param {number} count - how many dots.
       * @param {number} ratio - 0..1 position on the track.
       */
      const spawnBoost = (count, ratio) => {
        const now = Date.now()
        const batch = []
        for (let index = 0; index < count; index += 1) {
          particleIdRef.current += 1
          batch.push({
            id: particleIdRef.current,
            born: now,
            ratio: Math.max(0, Math.min(1, ratio)),
            dx: 14 + Math.random() * 26,
            dy: (Math.random() - 0.5) * 16,
            delay: Math.random() * 90,
            size: 3 + Math.random() * 3,
          })
        }
        setParticles(previous => [...previous, ...batch].slice(-28))
      }

      // Drop spent sparks so a long drag cannot grow the list.
      useEffect(() => {
        if (particles.length === 0) return undefined
        const timer = setTimeout(() => {
          const cutoff = Date.now() - 800
          setParticles(previous => {
            const next = previous.filter(item => item.born > cutoff)
            // Same reference when nothing expired, so this effect cannot loop.
            return next.length === previous.length ? previous : next
          })
        }, 820)
        return () => clearTimeout(timer)
      }, [particles])

      const onPointerDown = event => {
        if (disabled || pendingRef.current || (event.button !== undefined && event.button !== 0)) return
        pointerRef.current = event.pointerId
        setDragging(true)
        trackRef.current?.focus?.()
        try {
          trackRef.current?.setPointerCapture?.(event.pointerId)
        } catch {
          // A pointer that cannot be captured still drags over the track.
        }
        animateTo(magnet(valueAt(event.clientX)))
      }

      const onPointerMove = event => {
        if (pointerRef.current !== event.pointerId || pendingRef.current) return
        const next = magnet(valueAt(event.clientX))
        // Only a rightward move emits sparks: "boost" reads as raising effort.
        if (next > targetRef.current + 0.12 && last > 0) spawnBoost(1, next / last)
        targetRef.current = next
        if (frameRef.current === 0) frameRef.current = requestAnimationFrame(tick)
      }

      const release = event => {
        pointerRef.current = null
        setDragging(false)
        try {
          trackRef.current?.releasePointerCapture?.(event.pointerId)
        } catch {
          // Already released by the browser.
        }
      }

      const onPointerUp = event => {
        if (pointerRef.current !== event.pointerId) return
        release(event)
        const index = Math.round(valueAt(event.clientX))
        animateTo(index)
        commitAt(index)
      }

      // A cancelled gesture must not change the effort: snap back, no commit.
      const onPointerCancel = event => {
        if (pointerRef.current !== event.pointerId) return
        release(event)
        resync()
      }

      const onKeyDown = event => {
        if (disabled || pendingRef.current) return
        const current = Math.round(targetRef.current)
        let next = null
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + 1
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - 1
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = last
        if (next === null) return
        event.preventDefault()
        event.stopPropagation()
        const clamped = Math.max(0, Math.min(last, next))
        animateTo(clamped)
        commitAt(clamped)
      }

      const index = Math.max(0, Math.min(last, Math.round(value)))
      const ratio = last === 0 ? 0 : value / last
      const percentAt = position => last === 0 ? 0 : (position / last) * 100
      const labelOf = option => option === undefined
        ? ''
        : option.labelKey !== undefined ? t(option.labelKey) : option.label

      return h('div', {
        className: `dmp-slider${disabled ? ' dmp-slider-off' : ''}${dragging ? ' dmp-slider-dragging' : ''}`,
        style: { '--dmp-accent': accent ?? 'var(--dsw-alias-brand-primary)' },
      },
      h('div', { className: 'dmp-slider-value' }, labelOf(options[index])),
      h('div', {
        ref: trackRef,
        className: 'dmp-slider-track',
        role: 'slider',
        tabIndex: disabled ? -1 : 0,
        'aria-valuemin': 0,
        'aria-valuemax': last,
        'aria-valuenow': index,
        'aria-valuetext': labelOf(options[index]),
        'aria-label': t('effort.title'),
        'aria-disabled': disabled === true,
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel,
        onLostPointerCapture: onPointerCancel,
        onKeyDown,
      },
      h('div', { className: 'dmp-slider-rail' },
        h('div', { className: 'dmp-slider-fill', style: { width: `${ratio * 100}%` } })),
      options.map((option, position) => h('span', {
        key: `tick:${option.id === undefined ? '__default' : option.id}`,
        className: `dmp-slider-tick${position <= index ? '' : ' dmp-slider-tick-off'}`,
        style: { left: `${percentAt(position)}%` },
      })),
      particles.map(particle => h('span', {
        key: particle.id,
        className: 'dmp-boost',
        'aria-hidden': true,
        style: {
          left: `${particle.ratio * 100}%`,
          width: `${particle.size}px`,
          height: `${particle.size}px`,
          '--dmp-dx': `${particle.dx}px`,
          '--dmp-dy': `${particle.dy}px`,
          animationDelay: `${particle.delay}ms`,
        },
      })),
      h('span', {
        className: 'dmp-slider-thumb',
        style: { left: `${ratio * 100}%` },
      })))
    }

    /**
     * Session-scoped Agent teamwork switch inside the composer popup.
     *
     * The shipped model menu hosts its "Use Agent Teams" switch in the
     * `conversation.input.model.options` child list, which stops rendering
     * while this picker owns the whole `conversation.input.model` seat. This
     * control keeps the same contract — the `agentTeam` projection decides the
     * state, enabling saves directly, and disabling a session that already ran
     * a model request asks first — without declaring the seat's child slot
     * again, which this runtime rejects for a second seat registration.
     */
    function TeamControl({ t, useProjection, selectTeamMode, locked }) {
      const mode = useProjection('agentTeam')
      const modelSelection = useProjection('modelSelection')
      const [pending, setPending] = useState(false)
      const [confirming, setConfirming] = useState(false)
      const [error, setError] = useState(null)
      const switchRef = useRef(null)
      const cancelRef = useRef(null)

      useEffect(() => {
        if (confirming) cancelRef.current?.focus()
      }, [confirming])

      // No projection means the Host Agent Team plugin is not mounted.
      if (mode === undefined) return null
      const enabled = mode.enabled === true
      // While the model-selection projection is unknown, a disable cannot be
      // proven safe, so the switch waits like the shipped control does.
      const waiting = modelSelection === undefined

      const finish = () => {
        setPending(false)
        setConfirming(false)
        switchRef.current?.focus()
      }

      const apply = next => {
        if (pending) return
        setPending(true)
        setError(null)
        Promise.resolve()
          .then(() => selectTeamMode(next))
          .then(failure => {
            if (failure !== null && failure !== undefined) setError(String(failure))
          }, cause => { setError(cause instanceof Error ? cause.message : String(cause)) })
          .finally(finish)
      }

      const toggle = () => {
        if (pending || waiting) return
        if (!enabled) {
          apply(true)
          return
        }
        // A session that already ran a model request may have used team tools;
        // ask before hiding them from later steps (mirrors the shipped toggle).
        if (modelSelection.lastUsed !== null) {
          setConfirming(true)
          return
        }
        apply(false)
      }

      return h('div', { className: 'dmp-team' },
        h('div', { className: 'dmp-team-row' },
          h('div', { className: 'dmp-team-copy', title: t('team.desc') },
            h('span', { className: 'dmp-team-title' }, t('team.title')),
            h('span', { className: 'dmp-team-state' }, enabled ? t('team.on') : t('team.off'))),
          h('button', {
            ref: switchRef,
            type: 'button',
            role: 'switch',
            'data-ep-row': '',
            'aria-checked': enabled,
            'aria-label': t('team.title'),
            className: `dmp-switch${enabled ? ' dmp-switch-on' : ''}`,
            disabled: locked === true || pending || waiting,
            onClick: toggle,
          }, h('span', { className: 'dmp-switch-thumb' }))),
        confirming
          ? h('div', {
            className: 'dmp-team-confirm',
            role: 'group',
            'aria-live': 'assertive',
            onKeyDown: event => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              event.stopPropagation()
              setConfirming(false)
              switchRef.current?.focus()
            },
          },
          h('p', { className: 'dmp-team-confirm-text' }, t('team.confirm')),
          h('div', { className: 'dmp-team-actions' },
            h('button', {
              ref: cancelRef,
              type: 'button',
              className: 'dmp-team-btn',
              disabled: pending,
              onClick: () => {
                setConfirming(false)
                switchRef.current?.focus()
              },
            }, t('team.cancel')),
            h('button', {
              type: 'button',
              'data-ep-row': '',
              className: 'dmp-team-btn dmp-team-btn-danger',
              disabled: pending,
              onClick: () => { apply(false) },
            }, t('team.confirmYes'))))
          : null,
        error === null
          ? null
          : h('div', { className: 'dmp-alert', role: 'alert' },
            h('span', { className: 'dmp-alert-text' }, t('team.failed', { message: error }))))
    }

    /**
     * One shared picker body rendered either inside the composer popup or as a
     * full main panel launched from the left sidebar.
     */
    function PickerContent(props) {
      const {
        t, available, sessionId, directory, load, select, settings,
        store, setStore, query, setQuery, searchRef,
        menuRef, panelId, style, mode, onRequestClose, onAfterSelect,
      } = props
      const loadRef = useRef(load)
      loadRef.current = load
      const [actionError, setActionError] = useState(null)

      const activeDirectory = directory ?? EMPTY_DIRECTORY
      const subscribe = useCallback(callback => activeDirectory.subscribe(callback), [activeDirectory])
      const snapshot = useCallback(() => activeDirectory.getSnapshot(), [activeDirectory])
      const state = useSyncExternalStore(subscribe, snapshot)

      useEffect(() => {
        if (!available) return
        loadRef.current()
      }, [available, sessionId])

      const fullCatalog = buildCatalog(state.groups, t('provider.account'), settings.featured)
      const catalog = filterHiddenProviders(fullCatalog, settings.hiddenProviders)
      const current = currentEntryOf(fullCatalog, state.current)
      // Keep the effort control mounted while a selection settles: the directory
      // publishes the new selection before its catalog row resolves, and an
      // undefined row would unmount the slider on every model switch.
      const lastEntryRef = useRef(current)
      if (current !== undefined) lastEntryRef.current = current
      const effortEntry = current ?? lastEntryRef.current
      const plan = effortEntry === undefined
        ? effortPlan({ providerId: '', model: {}, variants: {}, variantLevels: null })
        : effortPlan(effortEntry)
      const activeEffort = effortEntry === undefined
        ? undefined
        : effectiveEffort(state, effortEntry, plan, store.prefs)
      const busy = state.status === 'selecting' || (state.pending !== null && state.pending !== undefined)

      // Keep the Host's prompt-level state aligned with the durable selection.
      const currentProvider = state.current?.provider
      const currentModel = state.current?.model
      useEffect(() => {
        if (!available || currentProvider === undefined || currentModel === undefined) return
        const matched = currentEntryOf(fullCatalog, state.current)
        if (matched === undefined) return
        const matchedPlan = effortPlan(matched)
        if (matchedPlan.kind === 'prompt') {
          const effort = effectiveEffort(state, matched, matchedPlan, store.prefs) ?? 'default'
          postEffort(sessionId, {
            provider: matched.providerId,
            model: matched.model.id,
            effort: effort === 'default' ? null : effort,
          })
        } else {
          postEffort(sessionId, { provider: matched.providerId, model: matched.model.id, effort: null })
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [available, sessionId, currentProvider, currentModel])

      // Keep keyboard focus inside the panel after a selection: the effort
      // slider when the current model has stops, otherwise the menu itself.
      const focusActiveChip = () => {
        setTimeout(() => {
          const scope = menuRef.current
          if (scope === null) return
          const slider = scope.querySelector('.dmp-slider-track:not([aria-disabled="true"])')
          if (slider instanceof HTMLElement) slider.focus()
          else if (mode === 'popup') scope.focus()
        }, 0)
      }

      const rememberRecent = entry => {
        const key = routeKey(entry)
        setStore(previous => {
          const next = {
            ...previous,
            recent: [key, ...previous.recent.filter(item => item !== key)].slice(0, 6),
          }
          writeStore(next)
          return next
        })
      }

      const rememberEffort = (entry, effort) => {
        const key = routeKey(entry)
        setStore(previous => {
          const prefs = { ...previous.prefs }
          if (effort === undefined) delete prefs[key]
          else prefs[key] = effort
          const next = { ...previous, prefs }
          writeStore(next)
          return next
        })
      }

      const commit = async (entry, entryPlan, effort, options = {}) => {
        const selection = { provider: entry.providerId, model: entry.model.id }
        if (entryPlan.kind === 'native') {
          if (effort !== undefined) selection.reasoningEffort = effort
        } else if (entryPlan.kind === 'variant') {
          if (effort !== undefined && effort !== 'auto') selection.model = entry.variants[effort]
        }
        let result
        try {
          result = entryPlan.kind === 'prompt' && entryMatchesCurrent(entry, state.current)
            ? { ok: true } : await select(selection)
        } catch (error) {
          setActionError(error instanceof Error ? `${error.name}: ${error.message}` : String(error))
          return false
        }
        if (result === undefined) return true
        if (result.ok !== true) {
          const failure = result.error
          setActionError(failure === undefined
            ? 'selection rejected'
            : failure.code === 'session/writer-held'
              ? t('sessionInUse')
              : `${failure.code}: ${failure.message}`)
          return false
        }
        if (entryPlan.kind === 'prompt') {
          const chosen = effort ?? entryPlan.defaultId
          const error = await postEffort(sessionId, {
            provider: entry.providerId,
            model: entry.model.id,
            effort: chosen === 'default' ? null : chosen,
          }, true)
          if (error !== null) {
            setActionError(t('error.action', { message: error }))
            return false
          }
        } else {
          postEffort(sessionId, { provider: entry.providerId, model: entry.model.id, effort: null })
        }
        setActionError(null)
        rememberEffort(entry, effort ?? entryPlan.defaultId)
        rememberRecent(entry)
        if (options.close === true) onRequestClose?.()
        else if (options.focusChips === true) focusActiveChip()
        onAfterSelect?.(entryPlan)
        return true
      }

      const chooseEntry = entry => {
        if (entryMatchesCurrent(entry, state.current)) {
          if (mode === 'popup') onRequestClose?.()
          return
        }
        const entryPlan = effortPlan(entry)
        const effort = preferredEffort(entry, entryPlan, store.prefs)
        void commit(entry, entryPlan, effort, {
          close: mode === 'popup' && entryPlan.kind === 'none',
          focusChips: entryPlan.kind !== 'none',
        })
      }

      const chooseEffort = effort => {
        if (effortEntry === undefined) return Promise.resolve(true)
        return commit(effortEntry, plan, effort, { close: false })
      }

      const onMenuKeyDown = event => {
        if (event.key === 'Escape' && mode === 'popup') {
          event.preventDefault()
          onRequestClose?.()
          return
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        const rows = Array.from(menuRef.current?.querySelectorAll('button[data-ep-row]:not(:disabled)') ?? [])
        if (rows.length === 0) return
        event.preventDefault()
        if (document.activeElement === searchRef.current) {
          ;(event.key === 'ArrowDown' ? rows[0] : rows[rows.length - 1]).focus()
          return
        }
        const index = rows.indexOf(document.activeElement)
        const step = event.key === 'ArrowDown' ? 1 : -1
        const next = index === -1
          ? (step > 0 ? 0 : rows.length - 1)
          : (index + step + rows.length) % rows.length
        rows[next].focus()
      }

      const triggerName = current !== undefined
        ? current.displayName
        : state.status === 'loading' && state.current === null
          ? t('loading')
          : state.current !== null
            ? state.current.model
            : t('fallback')

      const total = catalog.total
      const failures = Array.isArray(state.failures) ? state.failures : []
      const trimmed = query.trim().toLowerCase()
      const matches = entry => trimmed === ''
        || entry.displayName.toLowerCase().includes(trimmed)
        || String(entry.model.id).toLowerCase().includes(trimmed)
        || entry.providerName.toLowerCase().includes(trimmed)

      const sections = []
      const collapsed = trimmed === '' && store.showAll !== true
      const collapsedPerFamily = Math.min(6, Math.max(1, Number(settings.collapsedPerFamily) || 1))
      const cards = []
      if (collapsed) {
        for (const group of catalog.groups) {
          const head = settings.featuredOnly
            ? (group.entries.some(entry => entry.featured)
              ? group.entries.filter(entry => entry.featured)
              : group.entries.slice(0, 1))
            : group.entries.slice(0, collapsedPerFamily)
          if (current !== undefined && current.providerId === group.id && !head.includes(current)) head.push(current)
          if (head.length === 0) continue
          cards.push({ group, entries: head, more: Math.max(0, group.entries.length - head.length) })
        }
      } else {
        for (const group of catalog.groups) {
          const entries = group.entries.filter(matches)
          if (entries.length > 0) sections.push({ group, entries })
        }
      }
      const bodyEmpty = collapsed ? cards.length === 0 : sections.length === 0

      const recentEntries = []
      if (trimmed === '' && Array.isArray(store.recent)) {
        for (const key of store.recent) {
          const entry = entryByRoute(catalog, key)
          if (entry !== undefined) recentEntries.push(entry)
          if (recentEntries.length >= 3) break
        }
      }

      const renderRow = (entry, keyPrefix) => {
        const selected = entryMatchesCurrent(entry, state.current)
        const entryPlan = effortPlan(entry)
        const entryActive = selected ? effectiveEffort(state, entry, entryPlan, store.prefs) : undefined
        const meta = selected ? effortLabel(entryPlan, entryActive, t) : undefined
        const pendingHere = state.pending !== null && state.pending !== undefined
          && state.pending.provider === entry.providerId
          && (state.pending.model === entry.model.id
            || Object.values(entry.variants).includes(state.pending.model))
        return h('button', {
          key: `${keyPrefix}:${routeKey(entry)}`,
          type: 'button',
          role: mode === 'page' ? 'radio' : 'menuitemradio',
          'aria-checked': selected,
          'data-ep-row': '',
          tabIndex: selected ? 0 : -1,
          className: `dmp-row${selected ? ' dmp-row-on' : ''}`,
          disabled: busy,
          title: `${entry.providerName} · ${entry.model.id}`,
          onClick: () => { chooseEntry(entry) },
        },
        h('span', { className: 'dmp-row-main' },
          h('span', { className: 'dmp-row-name' }, entry.displayName),
          keyPrefix === 'recent' ? h('span', { className: 'dmp-row-provider' }, entry.providerName) : null),
        meta === undefined ? null : h('span', { className: 'dmp-row-effort' }, meta),
        h('span', { className: 'dmp-row-check' },
          pendingHere ? h('span', { className: 'dmp-spin' }) : selected ? h(CheckIcon) : null))
      }

      const options = plan.kind === 'none'
        ? []
        : plan.kind === 'native' && plan.defaultId === undefined
          ? [{ id: undefined, labelKey: 'effort.providerDefault' }, ...plan.options]
          : plan.options

      const hint = plan.kind === 'prompt'
        ? t('effort.promptHint')
        : plan.kind === 'variant'
          ? t('effort.variantHint')
          : undefined

      // Slider position of the effort in force; a provider default (undefined
      // id) only matches the synthetic leading stop of a native plan.
      const activeOptionIndex = (() => {
        const found = options.findIndex(option => option.id === activeEffort
          || (option.id === undefined && activeEffort === undefined))
        return found < 0 ? 0 : found
      })()

      const shownError = actionError ?? state.error

      return h('div', {
        ref: menuRef,
        id: panelId,
        className: mode === 'page' ? 'dmp-surface dmp-surface-page' : 'dmp-menu',
        role: mode === 'page' ? 'region' : 'menu',
        'aria-label': t('menu.aria'),
        'aria-busy': busy,
        tabIndex: -1,
        style,
        onKeyDown: onMenuKeyDown,
      },
      h('div', { className: 'dmp-search' },
        h(SearchIcon),
        h('input', {
          ref: searchRef,
          type: 'text',
          role: 'searchbox',
          'aria-label': t('search.placeholder'),
          placeholder: t('search.placeholder'),
          value: query,
          onChange: event => { setQuery(event.target.value) },
        }),
        query === '' ? null : h('button', {
          type: 'button',
          className: 'dmp-clear',
          'aria-label': t('search.clear'),
          onClick: () => { setQuery(''); searchRef.current?.focus() },
        }, '×')),
      settings.showRecent === false || recentEntries.length === 0 ? null : h('div', {
        className: 'dmp-recent',
        role: 'group',
        'aria-label': t('recent'),
      }, recentEntries.map(entry => h('button', {
        key: `recent-pill:${routeKey(entry)}`,
        type: 'button',
        className: 'dmp-pill',
        title: `${entry.providerName} · ${entry.model.id}`,
        disabled: busy,
        onClick: () => { chooseEntry(entry) },
      }, entry.displayName))),
      h('div', { className: collapsed ? (mode === 'page' ? 'dmp-families dmp-families-page' : 'dmp-families') : 'dmp-list' },
        collapsed
          ? cards.map(card => h('section', {
            className: 'dmp-family',
            key: card.group.id,
            role: 'group',
            'aria-label': card.group.name,
          },
          h('div', { className: 'dmp-family-head' },
            h('span', { className: 'dmp-family-name' }, card.group.name),
            card.more > 0 ? h('span', { className: 'dmp-family-more' }, `+${card.more}`) : null),
          card.entries.map(entry => renderRow(entry, card.group.id))))
          : sections.map(section => h('section', {
            className: 'dmp-group',
            key: section.group.id,
            role: 'group',
            'aria-label': section.group.name,
          },
          h('div', { className: 'dmp-group-head' }, section.group.name),
          section.entries.map(entry => renderRow(entry, section.group.id)))),
        bodyEmpty
          ? h('div', { className: 'dmp-empty' }, total === 0
            ? (state.status === 'ready' || state.status === 'error' ? t('noModels') : t('loading'))
            : t('empty'))
          : null),
      plan.kind === 'none' ? null : h('div', { className: 'dmp-effort' },
        h('div', { className: 'dmp-effort-head' },
          h('span', { className: 'dmp-effort-title' }, `${t('effort.title')} · ${triggerName}`),
          h('span', {
            className: 'dmp-effort-kind',
            title: hint,
          }, plan.kind === 'prompt'
            ? t('effort.promptMode')
            : plan.kind === 'variant'
              ? t('effort.variantMode')
              : t('effort.nativeMode'))),
        h(EffortSlider, {
          t,
          options,
          activeIndex: activeOptionIndex,
          // A pending selection must not dim the slider (`busy` dims to 55%,
          // which read as a flicker on every effort change).
          disabled: props.locked === true || effortEntry === undefined,
          onPick: chooseEffort,
          accent: providerAccent(effortEntry),
        })),
      props.team === null || props.team === undefined
        ? null
        : h(TeamControl, props.team),
      shownError === null || shownError === undefined
        ? null
        : h('div', { className: 'dmp-alert', role: 'alert' },
          h('span', { className: 'dmp-alert-text' }, actionError !== null
            ? actionError
            : t('error.action', { message: shownError })),
          actionError !== null ? null : h('button', {
            type: 'button',
            className: 'dmp-retry',
            onClick: () => { loadRef.current() },
          }, t('retry'))),
      failures.length === 0
        ? null
        : h('div', { className: 'dmp-alert dmp-alert-warn', role: 'status' },
          h('span', { className: 'dmp-alert-text' }, t('warning.groupLoad', {
            name: failures.map(failure => failure.name ?? failure.id).join(', '),
            message: failures[0]?.message ?? '',
          })),
          h('button', {
            type: 'button',
            className: 'dmp-retry',
            onClick: () => { loadRef.current() },
          }, t('retry'))),
      h('div', { className: 'dmp-foot' },
        trimmed === '' && total > 0
          ? h('button', {
            type: 'button',
            className: 'dmp-all',
            title: t('showAll', { n: total }),
            onClick: () => {
              setStore(previous => {
                const next = { ...previous, showAll: !previous.showAll }
                writeStore(next)
                return next
              })
            },
          }, store.showAll ? t('showLess') : t('showAll', { n: total }))
          : null,
        mode === 'popup'
          ? h('button', {
            type: 'button',
            className: 'dmp-done',
            onClick: () => { onRequestClose?.() },
          }, t('done'))
          : null))
    }

    /**
     * Find the active conversation id shown in the main view (`retainedBy.mainView > 0`).
     * Used by the global sidebar panel because `main` entries receive no Session binding.
     */
    function mainViewSessionId(sessions) {
      if (sessions === undefined || sessions === null) return undefined
      const list = sessions.list?.getSnapshot?.()
      const byId = list?.byId
      if (byId === undefined || byId === null) return undefined
      for (const id of Object.keys(byId)) {
        const row = byId[id]
        if ((row?.retainedBy?.mainView ?? 0) > 0) return id
      }
      return undefined
    }

    /**
     * The composer model seat.
     * @param {Record<string, any>} props - owner, injected, and locale props.
     * @returns {any} the trigger and, while open, the panel.
     */
    function ModelPicker(props) {
      const { locked, available, sessionId, directory, load, select, settingsStore, refreshSettings } = props
      const t = typeof props.t === 'function' ? props.t : key => key
      const store = useSyncExternalStore(sharedStore.subscribe, sharedStore.getSnapshot)
      const setStore = sharedStore.update
      const [query, setQuery] = useState('')
      const activeSettings = settingsStore ?? EMPTY_SETTINGS_STORE
      const settingsSubscribe = useCallback(fn => activeSettings.subscribe(fn), [activeSettings])
      const settingsSnapshot = useCallback(() => activeSettings.getSnapshot(), [activeSettings])
      const settings = useSyncExternalStore(settingsSubscribe, settingsSnapshot)
      const rootRef = useRef(null)
      const triggerRef = useRef(null)
      const menuRef = useRef(null)
      const searchRef = useRef(null)
      const loadRef = useRef(load)
      loadRef.current = load
      // The resize listener outlives a render, so it reads the size from a ref
      // instead of a stale closure.
      const panelSizeRef = useRef(store.panel)
      panelSizeRef.current = store.panel
      const panelId = `dmp-panel-${useId().replaceAll(':', '')}`

      // Sync the open-state across clicks cleanly; listen to storage events too
      // so the sidebar page and composer popup mirror store changes.
      const [open, setOpen] = useState(false)
      const [position, setPosition] = useState(null)

      const activeDirectory = directory ?? EMPTY_DIRECTORY
      const subscribe = useCallback(callback => activeDirectory.subscribe(callback), [activeDirectory])
      const snapshot = useCallback(() => activeDirectory.getSnapshot(), [activeDirectory])
      const state = useSyncExternalStore(subscribe, snapshot)

      useEffect(() => {
        if (!available) return
        loadRef.current()
      }, [available])

      const fullCatalog = buildCatalog(state.groups, t('provider.account'), settings.featured)
      const catalog = filterHiddenProviders(fullCatalog, settings.hiddenProviders)
      const current = currentEntryOf(fullCatalog, state.current)
      const plan = current === undefined ? effortPlan({ providerId: '', model: {}, variants: {}, variantLevels: null }) : effortPlan(current)
      const activeEffort = current === undefined ? undefined : effectiveEffort(state, current, plan, store.prefs)
      const activeLabel = current === undefined ? undefined : effortLabel(plan, activeEffort, t)
      const busy = state.status === 'selecting' || (state.pending !== null && state.pending !== undefined)

      useEffect(() => {
        if (!open) return
        const onPointerDown = event => {
          if (rootRef.current !== null && rootRef.current.contains(event.target)) return
          if (menuRef.current !== null && menuRef.current.contains(event.target)) return
          setOpen(false)
        }
        const onResize = () => {
          const rect = triggerRef.current?.getBoundingClientRect()
          if (rect !== undefined) setPosition(panelPosition(rect, panelSizeRef.current))
        }
        let scrollFrame = 0
        const onScroll = event => {
          if (menuRef.current !== null && event.target instanceof Node
            && menuRef.current.contains(event.target)) return
          if (scrollFrame !== 0) return
          scrollFrame = requestAnimationFrame(() => {
            scrollFrame = 0
            onResize()
          })
        }
        document.addEventListener('mousedown', onPointerDown, true)
        window.addEventListener('resize', onResize)
        window.addEventListener('scroll', onScroll, true)
        return () => {
          document.removeEventListener('mousedown', onPointerDown, true)
          window.removeEventListener('resize', onResize)
          window.removeEventListener('scroll', onScroll, true)
          if (scrollFrame !== 0) cancelAnimationFrame(scrollFrame)
        }
      }, [open])

      useEffect(() => {
        if (!open) return
        const isCoarse = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(pointer: coarse)').matches
        const timer = setTimeout(() => {
          if (isCoarse) menuRef.current?.focus()
          else searchRef.current?.focus()
        }, 0)
        return () => { clearTimeout(timer) }
      }, [open])

      // Re-anchor when the stored popup size changes (sidebar page → composer),
      // so an open panel never keeps the previous width or height.
      useEffect(() => {
        if (!open) return
        const rect = triggerRef.current?.getBoundingClientRect()
        if (rect !== undefined) setPosition(panelPosition(rect, store.panel))
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [open, store.panel?.width, store.panel?.height])

      // Keep prompt-level effort synced even if the composer trigger is hidden
      // (`showComposerSeat === false`), so switching from the sidebar page or
      // reloading the app still keeps the Host's prompt section aligned.
      const currentProvider = state.current?.provider
      const currentModel = state.current?.model
      useEffect(() => {
        if (!available || currentProvider === undefined || currentModel === undefined) return
        const matched = currentEntryOf(catalog, state.current)
        if (matched === undefined) return
        const matchedPlan = effortPlan(matched)
        if (matchedPlan.kind === 'prompt') {
          const effort = effectiveEffort(state, matched, matchedPlan, store.prefs) ?? 'default'
          postEffort(sessionId, {
            provider: matched.providerId,
            model: matched.model.id,
            effort: effort === 'default' ? null : effort,
          })
        } else {
          postEffort(sessionId, { provider: matched.providerId, model: matched.model.id, effort: null })
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [available, sessionId, currentProvider, currentModel])

      if (!available) return null

      const openPanel = () => {
        if (locked) return
        const rect = triggerRef.current?.getBoundingClientRect()
        if (rect === undefined) return
        setPosition(panelPosition(rect, store.panel))
        setQuery('')
        setStore(previous => {
          if (!previous.showAll) return previous
          const next = { ...previous, showAll: false }
          writeStore(next)
          return next
        })
        load()
        setOpen(true)
        refreshSettings?.()
      }

      const closePanel = restoreFocus => {
        setOpen(false)
        if (restoreFocus) queueMicrotask(() => { triggerRef.current?.focus() })
      }

      const triggerName = current !== undefined
        ? current.displayName
        : state.status === 'loading' && state.current === null
          ? t('loading')
          : state.current !== null
            ? state.current.model
            : t('fallback')
      const triggerEffortLabel = activeLabel ?? (current === undefined ? state.retainedEffort : undefined)
      const triggerText = triggerEffortLabel === undefined ? triggerName : `${triggerName} · ${triggerEffortLabel}`
      const triggerAria = state.current === null
        ? t('fallback')
        : triggerEffortLabel === undefined
          ? t('aria', { model: triggerName })
          : t('ariaEffort', { model: triggerName, effort: triggerEffortLabel })

      const panel = position === null ? null : h(PickerContent, {
        t, available, sessionId, directory, load, select, settings,
        store, setStore, query, setQuery, searchRef, locked,
        menuRef, panelId, style: position, mode: 'popup',
        // The team switch needs the slot runtime's projection hook; without it
        // the panel omits the row instead of throwing.
        team: props.team === null || props.team === undefined || typeof props.useProjection !== 'function'
          ? null
          : {
            t,
            useProjection: props.useProjection,
            selectTeamMode: props.team.selectTeamMode,
            locked: props.locked === true || busy,
          },
        onRequestClose: () => { closePanel(true) },
      })

      return h('div', {
        ref: rootRef,
        className: 'dmp-root',
      },
      h('button', {
        ref: triggerRef,
        type: 'button',
        className: 'dmp-trigger',
        'aria-label': triggerAria,
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': open ? panelId : undefined,
        'aria-busy': busy,
        title: triggerText,
        disabled: locked,
        onClick: () => { open ? closePanel(true) : openPanel() },
      },
      h(SlidersIcon),
      h('span', { className: 'dmp-trigger-label' }, triggerName),
      triggerEffortLabel === undefined ? null : h('span', { className: 'dmp-trigger-effort' }, triggerEffortLabel),
      busy ? h('span', { className: 'dmp-dot', 'aria-hidden': true }) : null,
      h(ChevronIcon, { open })),
      open && panel !== null
        ? (createPortal !== null ? createPortal(panel, document.body) : panel)
        : null)
    }

    /**
     * Global settings page opened from `sidebar.panellist` (below `dsh-context`).
     * Configures what the composer popup shows at first glance:
     * 1. Whether to show "Recent" model pills.
     * 2. Which models appear first in each family card (and how many per family).
     * Never changes the active session's model.
     */
    function makeSidebarPage(ctx, t, settingsStore, refreshSettings, saveSettings) {
      return function SidebarModelConfigPage() {
        const remote = ctx.get('remote')
        const layout = ctx.get('layout')
        const settingsSubscribe = useCallback(fn => settingsStore.subscribe(fn), [settingsStore])
        const settingsSnapshot = useCallback(() => settingsStore.getSnapshot(), [settingsStore])
        const settings = useSyncExternalStore(settingsSubscribe, settingsSnapshot)
        const writable = settings.writable !== false
        const store = useSyncExternalStore(sharedStore.subscribe, sharedStore.getSnapshot)
        const panelSize = store.panel ?? PANEL_DEFAULT
        /**
         * Save one or both popup dimensions.
         * @param {{ width?: number, height?: number }} patch - requested size.
         */
        const setPanelSize = patch => {
          sharedStore.update(previous => {
            const current = previous.panel ?? PANEL_DEFAULT
            return {
              ...previous,
              panel: {
                width: clampSize(patch.width ?? current.width, PANEL_SIZE.minWidth, PANEL_SIZE.maxWidth, PANEL_DEFAULT.width),
                height: clampSize(patch.height ?? current.height, PANEL_SIZE.minHeight, PANEL_SIZE.maxHeight, PANEL_DEFAULT.height),
              },
            }
          })
        }
        const sizePresets = [
          { key: 'compact', width: 300, height: 380 },
          { key: 'standard', width: 340, height: 460 },
          { key: 'wide', width: 480, height: 420 },
        ]

        const [groups, setGroups] = useState([])
        const [catalogStatus, setCatalogStatus] = useState('loading')
        const [catalogError, setCatalogError] = useState(null)
        const [query, setQuery] = useState('')
        const [saveState, setSaveState] = useState({ phase: 'idle', error: null })
        const mountedRef = useRef(true)
        const catalogGenRef = useRef(0)
        const savedTimerRef = useRef(0)

        const loadCatalog = useCallback(() => {
          const gen = ++catalogGenRef.current
          setCatalogStatus('loading')
          setCatalogError(null)
          void Promise.resolve().then(() => {
            if (typeof catalogModels?.catalog === 'function') return catalogModels.catalog()
            if (typeof remote?.session?.modelCatalog === 'function') return remote.session.modelCatalog()
            throw new Error('models.catalog unavailable')
          }).then(response => {
            if (!mountedRef.current || gen !== catalogGenRef.current) return
            if (!response || response.ok !== true) {
              setCatalogStatus('error')
              setCatalogError(response?.error ? `${response.error.code}: ${response.error.message}` : 'catalog failed')
              return
            }
            setGroups(Array.isArray(response.value?.groups) ? response.value.groups : [])
            setCatalogStatus('ready')
          }).catch(error => {
            if (!mountedRef.current || gen !== catalogGenRef.current) return
            setCatalogStatus('error')
            setCatalogError(error instanceof Error ? error.message : String(error))
          })
        }, [remote])

        useEffect(() => {
          mountedRef.current = true
          loadCatalog()
          void refreshSettings()
          return () => {
            mountedRef.current = false
            catalogGenRef.current += 1
            if (savedTimerRef.current !== 0) {
              clearTimeout(savedTimerRef.current)
              savedTimerRef.current = 0
            }
          }
        }, [loadCatalog])

        const commitPatch = async patch => {
          if (savedTimerRef.current !== 0) {
            clearTimeout(savedTimerRef.current)
            savedTimerRef.current = 0
          }
          setSaveState({ phase: 'saving', error: null })
          const result = await saveSettings(patch)
          if (!mountedRef.current) return
          if (result.ok) {
            setSaveState({ phase: 'saved', error: null })
            savedTimerRef.current = setTimeout(() => {
              savedTimerRef.current = 0
              if (!mountedRef.current) return
              setSaveState(prev => prev.phase === 'saved' ? { phase: 'idle', error: null } : prev)
            }, 1800)
          } else {
            setSaveState({ phase: 'error', error: result.error })
          }
        }

        const catalog = buildCatalog(groups, t('provider.account'), settings.featured)
        const hiddenProviders = Array.isArray(settings.hiddenProviders) ? settings.hiddenProviders : []
        const hiddenSet = new Set(hiddenProviders)
        const toggleProvider = group => {
          const next = hiddenSet.has(group.id)
            ? hiddenProviders.filter(id => id !== group.id)
            : [...hiddenProviders, group.id]
          void commitPatch({ hiddenProviders: next })
        }
        const featuredList = Array.isArray(settings.featured) ? settings.featured : []
        const featuredSet = new Set(featuredList)
        const isEntryFeatured = entry => {
          if (featuredSet.has(routeKey(entry))) return true
          for (const variantId of Object.values(entry.variants)) {
            if (featuredSet.has(`${entry.providerId}/${variantId}`)) return true
          }
          return false
        }

        const toggleFeatured = entry => {
          const key = routeKey(entry)
          const variantKeys = new Set([key, ...Object.values(entry.variants).map(v => `${entry.providerId}/${v}`)])
          const next = isEntryFeatured(entry)
            ? featuredList.filter(item => !variantKeys.has(item))
            : [...featuredList, key]
          void commitPatch({ featured: next })
        }

        const moveFeatured = (group, entry, delta) => {
          const key = routeKey(entry)
          const pinnedInGroup = group.entries.filter(isEntryFeatured).map(routeKey)
          const index = pinnedInGroup.indexOf(key)
          const target = index + delta
          if (index < 0 || target < 0 || target >= pinnedInGroup.length) return
          const reorderedGroup = [...pinnedInGroup]
          const [moved] = reorderedGroup.splice(index, 1)
          reorderedGroup.splice(target, 0, moved)
          const groupKeys = new Set(group.entries.flatMap(e => [
            routeKey(e),
            ...Object.values(e.variants).map(v => `${e.providerId}/${v}`),
          ]))
          const others = featuredList.filter(item => !groupKeys.has(item))
          void commitPatch({ featured: [...others, ...reorderedGroup] })
        }

        const backToChat = () => {
          if (layout !== undefined && typeof layout.selectPanel === 'function') layout.selectPanel(null)
        }

        const trimmed = query.trim().toLowerCase()
        const matches = entry => trimmed === ''
          || entry.displayName.toLowerCase().includes(trimmed)
          || String(entry.model.id).toLowerCase().includes(trimmed)
          || entry.providerName.toLowerCase().includes(trimmed)

        const collapsedPerFamily = Math.min(6, Math.max(1, Number(settings.collapsedPerFamily) || 1))
        const previewCatalog = filterHiddenProviders(catalog, hiddenProviders)
        const previewCards = previewCatalog.groups.map(group => {
          const head = settings.featuredOnly
            ? (group.entries.some(entry => entry.featured)
              ? group.entries.filter(entry => entry.featured)
              : group.entries.slice(0, 1))
            : group.entries.slice(0, collapsedPerFamily)
          return { group, entries: head, more: Math.max(0, group.entries.length - head.length) }
        }).filter(card => card.entries.length > 0)

        const recentPreview = []
        if (settings.showRecent !== false && Array.isArray(store.recent)) {
          for (const key of store.recent) {
            const entry = entryByRoute(previewCatalog, key)
            if (entry !== undefined) recentPreview.push(entry)
            if (recentPreview.length >= 3) break
          }
        }

        const statusBadge = saveState.phase === 'saving'
          ? h('span', { className: 'dmp-cfg-status' }, t('panel.saving'))
          : saveState.phase === 'saved'
            ? h('span', { className: 'dmp-cfg-status dmp-cfg-status-ok' }, t('panel.saved'))
            : saveState.phase === 'error'
              ? h('span', { className: 'dmp-cfg-status dmp-cfg-status-err', role: 'alert' },
                t('panel.saveFailed', { message: saveState.error ?? '' }))
              : null

        return h('div', { className: 'dmp-page' },
          h('div', { className: 'dmp-page-head' },
            h('div', { className: 'dmp-page-titles' },
              h('h2', { className: 'dmp-page-title' }, t('panel.title')),
              h('p', { className: 'dmp-page-sub' }, t('panel.subtitle'))),
            h('div', { className: 'dmp-page-head-actions' },
              statusBadge,
              h('button', {
                type: 'button',
                className: 'dmp-page-back',
                onClick: backToChat,
              }, t('panel.back')))),
          !writable ? h('div', { className: 'dmp-alert dmp-alert-warn', role: 'status' },
            h('span', { className: 'dmp-alert-text' }, t('panel.readOnly'))) : null,
          h('div', { className: 'dmp-cfg-body' },
            h('div', { className: 'dmp-cfg-main' },
              // Toggle card: showRecent, collapsedPerFamily, featuredOnly
              h('section', { className: 'dmp-cfg-card' },
                h('div', { className: 'dmp-cfg-row' },
                  h('div', { className: 'dmp-cfg-row-copy' },
                    h('div', { className: 'dmp-cfg-row-title' }, t('panel.showRecent')),
                    h('div', { className: 'dmp-cfg-row-desc' }, t('panel.showRecentDesc'))),
                  h('button', {
                    type: 'button',
                    role: 'switch',
                    'aria-checked': settings.showRecent !== false,
                    'aria-label': t('panel.showRecent'),
                    className: `dmp-switch${settings.showRecent !== false ? ' dmp-switch-on' : ''}`,
                    disabled: !writable || saveState.phase === 'saving',
                    onClick: () => { void commitPatch({ showRecent: !(settings.showRecent !== false) }) },
                  }, h('span', { className: 'dmp-switch-thumb' }))),
                h('div', { className: `dmp-cfg-row${settings.featuredOnly === true ? ' dmp-cfg-row-muted' : ''}` },
                  h('div', { className: 'dmp-cfg-row-copy' },
                    h('div', { className: 'dmp-cfg-row-title' }, t('panel.perFamily')),
                    h('div', { className: 'dmp-cfg-row-desc' }, settings.featuredOnly === true
                      ? t('panel.perFamilyIgnored')
                      : t('panel.perFamilyDesc'))),
                  h('div', { className: 'dmp-seg', role: 'group', 'aria-label': t('panel.perFamily') },
                    [1, 2, 3, 4, 5, 6].map(count => h('button', {
                      key: count,
                      type: 'button',
                      className: `dmp-seg-btn${collapsedPerFamily === count ? ' dmp-seg-btn-on' : ''}`,
                      'aria-pressed': collapsedPerFamily === count,
                      // Picking a count is always allowed: while "pin only" is on it
                      // turns that off, which is the only way the count matters.
                      disabled: !writable || saveState.phase === 'saving',
                      onClick: () => {
                        void commitPatch(settings.featuredOnly === true
                          ? { collapsedPerFamily: count, featuredOnly: false }
                          : { collapsedPerFamily: count })
                      },
                    }, String(count))))),
                h('div', { className: 'dmp-cfg-row' },
                  h('div', { className: 'dmp-cfg-row-copy' },
                    h('div', { className: 'dmp-cfg-row-title' }, t('panel.featuredOnly')),
                    h('div', { className: 'dmp-cfg-row-desc' }, t('panel.featuredOnlyDesc'))),
                  h('button', {
                    type: 'button',
                    role: 'switch',
                    'aria-checked': settings.featuredOnly === true,
                    'aria-label': t('panel.featuredOnly'),
                    className: `dmp-switch${settings.featuredOnly === true ? ' dmp-switch-on' : ''}`,
                    disabled: !writable || saveState.phase === 'saving',
                    onClick: () => { void commitPatch({ featuredOnly: !(settings.featuredOnly === true) }) },
                  }, h('span', { className: 'dmp-switch-thumb' })))),
              // Popup size card
              h('section', { className: 'dmp-cfg-card' },
                h('div', { className: 'dmp-cfg-row' },
                  h('div', { className: 'dmp-cfg-row-copy' },
                    h('div', { className: 'dmp-cfg-row-title' }, t('panel.size')),
                    h('div', { className: 'dmp-cfg-row-desc' }, t('panel.sizeDesc'))),
                  h('span', { className: 'dmp-cfg-size-value' }, `${panelSize.width} × ${panelSize.height}`)),
                h('label', { className: 'dmp-cfg-slider' },
                  h('span', { className: 'dmp-cfg-slider-label' }, t('panel.width')),
                  h('input', {
                    type: 'range',
                    min: PANEL_SIZE.minWidth,
                    max: PANEL_SIZE.maxWidth,
                    step: 10,
                    value: panelSize.width,
                    'aria-label': t('panel.width'),
                    onChange: event => { setPanelSize({ width: Number(event.target.value) }) },
                  }),
                  h('span', { className: 'dmp-cfg-slider-value' }, `${panelSize.width}`)),
                h('label', { className: 'dmp-cfg-slider' },
                  h('span', { className: 'dmp-cfg-slider-label' }, t('panel.height')),
                  h('input', {
                    type: 'range',
                    min: PANEL_SIZE.minHeight,
                    max: PANEL_SIZE.maxHeight,
                    step: 10,
                    value: panelSize.height,
                    'aria-label': t('panel.height'),
                    onChange: event => { setPanelSize({ height: Number(event.target.value) }) },
                  }),
                  h('span', { className: 'dmp-cfg-slider-value' }, `${panelSize.height}`)),
                h('div', { className: 'dmp-seg', role: 'group', 'aria-label': t('panel.size') },
                  sizePresets.map(preset => h('button', {
                    key: preset.key,
                    type: 'button',
                    className: `dmp-seg-btn${panelSize.width === preset.width && panelSize.height === preset.height ? ' dmp-seg-btn-on' : ''}`,
                    'aria-pressed': panelSize.width === preset.width && panelSize.height === preset.height,
                    onClick: () => { setPanelSize({ width: preset.width, height: preset.height }) },
                  }, t(`panel.preset.${preset.key}`))))),
              // Provider visibility card
              h('section', { className: 'dmp-cfg-card' },
                h('div', { className: 'dmp-cfg-row-copy' },
                  h('div', { className: 'dmp-cfg-row-title' }, t('panel.providers')),
                  h('div', { className: 'dmp-cfg-row-desc' }, t('panel.providersDesc'))),
                catalog.groups.length === 0
                  ? null
                  : h('div', { className: 'dmp-prov-grid', role: 'group', 'aria-label': t('panel.providers') },
                    catalog.groups.map(group => {
                      const hidden = hiddenSet.has(group.id)
                      return h('div', { className: `dmp-prov${hidden ? ' dmp-prov-off' : ''}`, key: group.id },
                        h('div', { className: 'dmp-prov-copy' },
                          h('span', { className: 'dmp-prov-name', title: group.id }, group.name),
                          h('span', { className: 'dmp-prov-count' }, t('panel.providerCount', { n: group.entries.length }))),
                        h('button', {
                          type: 'button',
                          role: 'switch',
                          'aria-checked': !hidden,
                          'aria-label': `${group.name} · ${hidden ? t('panel.providerHidden') : t('panel.providerShown')}`,
                          title: hidden ? t('panel.providerHidden') : t('panel.providerShown'),
                          className: `dmp-switch${hidden ? '' : ' dmp-switch-on'}`,
                          disabled: !writable || saveState.phase === 'saving',
                          onClick: () => { toggleProvider(group) },
                        }, h('span', { className: 'dmp-switch-thumb' })))
                    })),
                hiddenProviders.length > 0 && hiddenProviders.length >= catalog.groups.length
                  ? h('div', { className: 'dmp-alert dmp-alert-warn', role: 'status' },
                    h('span', { className: 'dmp-alert-text' }, t('panel.allProvidersHidden')))
                  : null),
              // First-glance model selector card
              h('section', { className: 'dmp-cfg-card dmp-cfg-models' },
                h('div', { className: 'dmp-cfg-models-head' },
                  h('div', { className: 'dmp-cfg-row-copy' },
                    h('div', { className: 'dmp-cfg-row-title' },
                      t('panel.modelsHeading'),
                      ' ',
                      h('span', { className: 'dmp-cfg-count' }, t('panel.selectedCount', { n: featuredList.length }))),
                    h('div', { className: 'dmp-cfg-row-desc' }, t('panel.modelsHint'))),
                  featuredList.length === 0 ? null : h('button', {
                    type: 'button',
                    className: 'dmp-cfg-reset',
                    disabled: !writable || saveState.phase === 'saving',
                    onClick: () => { void commitPatch({ featured: [] }) },
                  }, t('panel.clearFeatured'))),
                h('div', { className: 'dmp-search' },
                  h(SearchIcon),
                  h('input', {
                    type: 'text',
                    role: 'searchbox',
                    'aria-label': t('search.placeholder'),
                    placeholder: t('search.placeholder'),
                    value: query,
                    onChange: event => { setQuery(event.target.value) },
                  }),
                  query === '' ? null : h('button', {
                    type: 'button',
                    className: 'dmp-clear',
                    'aria-label': t('search.clear'),
                    onClick: () => { setQuery('') },
                  }, '×')),
                catalogStatus === 'loading' && catalog.groups.length === 0
                  ? h('div', { className: 'dmp-empty' }, t('panel.catalogLoading'))
                  : catalogStatus === 'error' && catalog.groups.length === 0
                    ? h('div', { className: 'dmp-alert', role: 'alert' },
                      h('span', { className: 'dmp-alert-text' }, t('panel.catalogError', { message: catalogError ?? '' })),
                      h('button', { type: 'button', className: 'dmp-retry', onClick: loadCatalog }, t('retry')))
                    : h('div', { className: 'dmp-cfg-groups' },
                      catalog.groups.map(group => {
                        const visible = group.entries.filter(matches)
                        if (visible.length === 0) return null
                        const pinnedInGroup = group.entries.filter(isEntryFeatured)
                        const providerHidden = hiddenSet.has(group.id)
                        return h('div', { className: `dmp-cfg-group${providerHidden ? ' dmp-cfg-group-hidden' : ''}`, key: group.id },
                          h('div', { className: 'dmp-cfg-group-head' },
                            h('span', null, group.name),
                            providerHidden
                              ? h('span', { className: 'dmp-cfg-group-count dmp-cfg-group-hidden-tag' }, t('panel.providerHidden'))
                              : pinnedInGroup.length > 0
                                ? h('span', { className: 'dmp-cfg-group-count' }, t('panel.selectedCount', { n: pinnedInGroup.length }))
                                : null),
                          h('div', { className: 'dmp-cfg-grid' },
                            visible.map(entry => {
                              const pinned = isEntryFeatured(entry)
                              const pinIdx = pinnedInGroup.indexOf(entry)
                              return h('div', {
                                key: routeKey(entry),
                                className: `dmp-cfg-item${pinned ? ' dmp-cfg-item-on' : ''}`,
                              },
                              h('button', {
                                type: 'button',
                                className: 'dmp-cfg-item-btn',
                                'aria-pressed': pinned,
                                disabled: !writable || saveState.phase === 'saving',
                                title: `${entry.providerName} · ${entry.model.id}`,
                                onClick: () => { toggleFeatured(entry) },
                              },
                              h('span', { className: `dmp-cfg-check${pinned ? ' dmp-cfg-check-on' : ''}`, 'aria-hidden': true },
                                pinned ? h(CheckIcon) : null),
                              h('span', { className: 'dmp-cfg-item-name' }, entry.displayName)),
                              pinned && pinnedInGroup.length > 1
                                ? h('span', { className: 'dmp-cfg-order' },
                                  h('button', {
                                    type: 'button',
                                    className: 'dmp-cfg-ord-btn',
                                    'aria-label': t('panel.moveUp'),
                                    title: t('panel.moveUp'),
                                    disabled: !writable || saveState.phase === 'saving' || pinIdx <= 0,
                                    onClick: () => { moveFeatured(group, entry, -1) },
                                  }, '↑'),
                                  h('button', {
                                    type: 'button',
                                    className: 'dmp-cfg-ord-btn',
                                    'aria-label': t('panel.moveDown'),
                                    title: t('panel.moveDown'),
                                    disabled: !writable || saveState.phase === 'saving' || pinIdx >= pinnedInGroup.length - 1,
                                    onClick: () => { moveFeatured(group, entry, 1) },
                                  }, '↓'))
                                : null)
                            })))
                      })))),
            // Live preview of the collapsed composer popup
            h('aside', { className: 'dmp-cfg-preview', 'aria-label': t('panel.preview') },
              h('div', { className: 'dmp-cfg-preview-title' }, t('panel.preview')),
              h('div', { className: 'dmp-cfg-preview-box' },
                settings.showRecent !== false && recentPreview.length > 0
                  ? h('div', { className: 'dmp-recent' },
                    recentPreview.map(entry => h('span', {
                      key: `prev-rec:${routeKey(entry)}`,
                      className: 'dmp-pill dmp-pill-static',
                    }, entry.displayName)))
                  : null,
                h('div', { className: 'dmp-families' },
                  previewCards.map(card => h('section', { className: 'dmp-family', key: `prev:${card.group.id}` },
                    h('div', { className: 'dmp-family-head' },
                      h('span', { className: 'dmp-family-name' }, card.group.name),
                      card.more > 0 ? h('span', { className: 'dmp-family-more' }, `+${card.more}`) : null),
                    card.entries.map(entry => h('div', {
                      key: `prev-row:${routeKey(entry)}`,
                      className: 'dmp-row dmp-row-static',
                    }, h('span', { className: 'dmp-row-name' }, entry.displayName))))))))))
      }
    }

    const CSS = `
.dmp-root { position: relative; min-width: 0; }
.dmp-page {
  box-sizing: border-box;
  display: flex; flex-direction: column; gap: 10px;
  height: 100%; min-height: 0;
  padding: max(16px, var(--dsh-frame-top-clearance, 0px)) 20px 20px;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  font-family: inherit; font-size: 13px;
}
.dmp-page-head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  flex: 0 0 auto; padding-bottom: 10px; border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dmp-page-titles { min-width: 0; }
.dmp-page-title { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; }
.dmp-page-sub {
  margin: 2px 0 0; color: var(--dsw-alias-label-secondary);
  font-size: 12px; line-height: 17px;
}
.dmp-page-back {
  flex: 0 0 auto; height: 28px; padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font-family: inherit; font-size: 12px; cursor: pointer;
}
@media (hover: hover) { .dmp-page-back:hover { background: var(--dsw-alias-bg-layer-2); } }
.dmp-page-empty {
  padding: 32px 16px; color: var(--dsw-alias-label-secondary);
  font-size: 13px; text-align: center;
}
.dmp-surface-page {
  flex: 1 1 auto; min-height: 0; width: 100%; max-width: 820px; margin: 0 auto;
  display: flex; flex-direction: column; overflow: hidden;
  padding: 10px; border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px; background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 13px;
}
.dmp-families-page { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
.dmp-trigger {
  display: flex; align-items: center; gap: 4px; min-width: 0;
  max-width: 360px; height: 28px; padding: 0 4px 0 8px;
  border: none; border-radius: 8px; outline: none; background: transparent;
  color: var(--dsw-alias-label-secondary); font-family: inherit; font-size: 13px;
  line-height: 20px; font-weight: 400; cursor: pointer;
}
@media (hover: hover) { .dmp-trigger:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, transparent); } }
.dmp-trigger:focus-visible { box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.dmp-trigger:disabled { color: var(--dsw-alias-label-dimmed, var(--dsw-alias-label-tertiary)); cursor: default; }
.dmp-trigger-label {
  display: var(--dsh-composer-model-text-display, block);
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.dmp-trigger-effort {
  display: var(--dsh-composer-model-text-display, block);
  flex-shrink: 1000; min-width: 0; overflow: hidden; text-overflow: ellipsis;
  white-space: nowrap; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
}
.dmp-trigger > svg:first-child { display: var(--dsh-composer-model-icon-display, none); flex: 0 0 auto; }
.dmp-chevron { flex: 0 0 auto; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); transition: transform 120ms ease; }
.dmp-chevron-open { transform: rotate(180deg); }
.dmp-dot {
  flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%;
  background: var(--dsw-alias-brand-primary); animation: dmp-pulse 1s ease-in-out infinite;
}
@keyframes dmp-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.dmp-menu {
  position: fixed; z-index: 1100; box-sizing: border-box;
  display: flex; flex-direction: column; min-height: 0; overflow: hidden;
  padding: 4px; border: 0;
  overscroll-behavior: contain;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  border-radius: 12px; background: var(--dsw-alias-bg-overlay);
  box-shadow: var(--dsw-elevation-prominent, 0 16px 48px rgba(0, 0, 0, 0.22));
  color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 13px;
}
/* Every child may shrink to nothing, so a long catalogue can never push the
   footer (Show all / Done) outside the rounded panel. */
.dmp-menu > * { min-height: 0; }
.dmp-search {
  display: flex; align-items: center; gap: 6px; flex: 0 0 auto;
  margin: 1px 1px 4px; padding: 5px 8px; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-tertiary);
}
.dmp-search input {
  flex: 1 1 auto; min-width: 0; padding: 0; border: none; outline: none;
  background: transparent; color: var(--dsw-alias-label-primary);
  font-family: inherit; font-size: 12px; line-height: 18px;
}
.dmp-search input::placeholder { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); }
@media (pointer: coarse) { .dmp-search input { font-size: 16px; } }
.dmp-clear {
  flex: 0 0 auto; width: 18px; height: 18px; padding: 0; border: none; border-radius: 50%;
  background: transparent; color: var(--dsw-alias-label-tertiary); font-size: 15px;
  line-height: 18px; cursor: pointer;
}
@media (hover: hover) { .dmp-clear:hover { background: var(--dsw-alias-interactive-bg-hover, transparent); } }
.dmp-recent { display: flex; flex-wrap: wrap; gap: 4px; flex: 0 0 auto; padding: 1px 2px 3px; }
.dmp-pill {
  max-width: 100%; height: 24px; padding: 0 9px; border: none; border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary);
  font-family: inherit; font-size: 11px; line-height: 24px; cursor: pointer;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
@media (hover: hover) { .dmp-pill:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-1)); } }
.dmp-pill:disabled { color: var(--dsw-alias-label-dimmed, var(--dsw-alias-label-tertiary)); cursor: default; }
.dmp-effort {
  flex: 0 0 auto; margin: 6px 0 0; padding: 10px 4px 6px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dmp-effort-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dmp-effort-head {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 0 2px 9px; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 11px; line-height: 16px; letter-spacing: 0.01em;
}
.dmp-effort-kind {
  flex: 0 0 auto; padding: 1px 6px; border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-tertiary);
  font-size: 10px; line-height: 14px; letter-spacing: 0.02em; cursor: help;
}
.dmp-slider { display: flex; flex-direction: column; gap: 6px; padding: 0 2px 2px; user-select: none; -webkit-user-select: none; }
.dmp-slider-value {
  text-align: center; font-size: 13px; font-weight: 600; line-height: 18px;
  color: var(--dsw-alias-label-primary); letter-spacing: 0.01em;
}
.dmp-slider-track {
  position: relative; height: 22px; margin: 0 2px; border-radius: 999px;
  cursor: pointer; touch-action: none; outline: none;
}
.dmp-slider-track:focus-visible {
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
}
.dmp-slider-rail {
  position: absolute; inset: 0; border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
}
.dmp-slider-fill {
  position: absolute; left: 0; top: 0; bottom: 0; border-radius: 999px;
  background: var(--dmp-accent, var(--dsw-alias-brand-primary));
  transition: background-color 160ms ease;
}
.dmp-slider-tick {
  position: absolute; top: 50%; width: 4px; height: 4px; margin: -2px 0 0 -2px;
  border-radius: 50%; background: #ffffff; opacity: 0.5;
  pointer-events: none;
}
.dmp-slider-tick-off { background: var(--dsw-alias-label-tertiary); opacity: 0.25; }
.dmp-slider-thumb {
  position: absolute; top: 50%; width: 24px; height: 24px; z-index: 2;
  transform: translate(-50%, -50%);
  border-radius: 50%; background: #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28), 0 0 0 0.5px rgba(0, 0, 0, 0.04);
  pointer-events: none;
  transition: transform 160ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.dmp-slider-dragging .dmp-slider-thumb { transform: translate(-50%, -50%) scale(1.08); }
.dmp-boost {
  position: absolute; top: 50%; z-index: 1;
  border-radius: 50%; background: #ffffff;
  pointer-events: none; opacity: 0;
  transform: translate(-50%, -50%);
  box-shadow: 0 0 4px rgba(255, 255, 255, 0.85);
  animation: dmp-boost 640ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
@keyframes dmp-boost {
  0% { opacity: 0; transform: translate(-50%, -50%) translate(0, 0) scale(0.5); }
  30% { opacity: 0.95; }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) translate(var(--dmp-dx, 22px), var(--dmp-dy, 0px)) scale(1);
  }
}
.dmp-slider-off { opacity: 0.55; }
.dmp-slider-off .dmp-slider-track { cursor: default; }
@media (prefers-reduced-motion: reduce) {
  .dmp-slider-thumb { transition: none; }
  .dmp-boost { animation: none; opacity: 0; }
}
.dmp-list {
  flex: 1 1 auto; min-height: 0; overflow-x: hidden; overflow-y: auto; padding: 2px 0;
  scrollbar-width: thin;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
.dmp-families {
  flex: 1 1 auto; min-height: 0; overflow-x: hidden; overflow-y: auto;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(142px, 1fr));
  align-content: start; gap: 4px; padding: 2px;
  scrollbar-width: thin;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
.dmp-family {
  min-width: 0; padding: 1px 2px 3px; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
}
.dmp-family-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 4px;
  padding: 4px 5px 2px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 11px; font-weight: 600; line-height: 15px; letter-spacing: 0.03em; text-transform: uppercase;
}
.dmp-family-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dmp-family-more {
  flex: 0 0 auto; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 10px; font-weight: 400;
}
.dmp-family .dmp-row { min-height: 30px; padding: 3px 5px; border-radius: 6px; }
.dmp-family .dmp-row-name { font-size: 12px; line-height: 17px; }
.dmp-families .dmp-empty { grid-column: 1 / -1; }
.dmp-group { padding: 1px 0 2px; }
.dmp-group-head {
  position: sticky; top: 0; z-index: 1; padding: 6px 8px 3px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 11px; font-weight: 600; line-height: 15px; letter-spacing: 0.04em; text-transform: uppercase;
}
.dmp-row {
  display: flex; align-items: center; gap: 6px; width: 100%; min-height: 34px;
  padding: 5px 8px; border: none; border-radius: 8px; outline: none;
  background: transparent; color: inherit; text-align: left; font-family: inherit;
  font-size: 13px; cursor: pointer;
}
.dmp-row:focus-visible { background: var(--dsw-alias-interactive-bg-hover, transparent); }
@media (hover: hover) { .dmp-row:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, transparent); } }
.dmp-row:disabled { color: var(--dsw-alias-label-dimmed, var(--dsw-alias-label-tertiary)); cursor: default; }
.dmp-row-main { display: flex; align-items: baseline; gap: 6px; flex: 1 1 auto; min-width: 0; }
.dmp-row-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; line-height: 18px; }
.dmp-row-provider { flex: 0 0 auto; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 11px; }
.dmp-row-effort { flex: 0 0 auto; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 11px; }
.dmp-row-check { display: grid; place-items: center; flex: 0 0 14px; color: var(--dsw-alias-label-primary); }
.dmp-spin {
  width: 12px; height: 12px; border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
  animation: dmp-rotate 0.7s linear infinite;
}
@keyframes dmp-rotate { to { transform: rotate(360deg); } }
.dmp-empty { padding: 16px 10px; color: var(--dsw-alias-label-tertiary); font-size: 12px; text-align: center; }
.dmp-alert {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 6px;
  margin: 2px 1px; padding: 6px 7px; border-radius: 8px;
  background: var(--dsw-alias-interactive-bg-hover-danger, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-state-error-primary); font-size: 11px; line-height: 16px;
}
.dmp-alert-warn {
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary));
}
.dmp-alert-text { min-width: 0; overflow-wrap: anywhere; }
.dmp-retry {
  flex: 0 0 auto; padding: 0; border: none; background: transparent;
  color: inherit; font-family: inherit; font-size: 11px; font-weight: 600; cursor: pointer;
}
.dmp-foot {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; flex: 0 0 auto;
  padding: 4px 4px 1px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 11px;
}
.dmp-all {
  padding: 2px 4px; border: none; border-radius: 4px; background: transparent;
  color: var(--dsw-alias-brand-primary); font-family: inherit; font-size: 11px; cursor: pointer;
}
@media (hover: hover) { .dmp-all:hover { background: var(--dsw-alias-interactive-bg-hover, transparent); } }
.dmp-done {
  margin-left: auto;
  padding: 2px 6px; border: none; border-radius: 4px; background: transparent;
  color: var(--dsw-alias-label-secondary); font-family: inherit; font-size: 11px; cursor: pointer;
}
@media (hover: hover) { .dmp-done:hover { background: var(--dsw-alias-interactive-bg-hover, transparent); } }
.dmp-team {
  display: flex; flex-direction: column; gap: 6px; flex: 0 0 auto;
  margin: 0; padding: 8px 4px 0; border-top: 1px solid var(--dsw-alias-border-l1);
}
.dmp-team-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.dmp-team-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.dmp-team-title { font-size: 12px; font-weight: 500; line-height: 17px; color: var(--dsw-alias-label-primary); }
.dmp-team-state { font-size: 11px; line-height: 15px; color: var(--dsw-alias-label-tertiary); }
.dmp-team-confirm {
  display: flex; flex-direction: column; gap: 6px; padding-top: 6px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dmp-team-confirm-text { margin: 0; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
.dmp-team-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
.dmp-team-btn {
  height: 24px; padding: 0 9px; border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary);
  font-family: inherit; font-size: 11px; cursor: pointer;
}
.dmp-team-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
@media (hover: hover) { .dmp-team-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); } }
.dmp-team-btn:disabled { opacity: 0.5; cursor: default; }
.dmp-team-btn-danger { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
@media (hover: hover) { .dmp-team-btn-danger:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover-danger, var(--dsw-alias-bg-layer-1)); } }
.dmp-page-head-actions { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; }
.dmp-cfg-status { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dmp-cfg-status-ok { color: var(--dsw-alias-state-success-primary); }
.dmp-cfg-status-err { color: var(--dsw-alias-state-error-primary); }
.dmp-cfg-body {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
  grid-template-rows: minmax(0, 1fr);
  gap: 16px; flex: 1 1 auto; min-height: 0; overflow: hidden;
}
.dmp-cfg-main {
  display: flex; flex-direction: column; gap: 12px;
  min-width: 0; min-height: 0; overflow-y: auto; padding-right: 4px;
}
.dmp-cfg-row-muted .dmp-cfg-row-title { color: var(--dsw-alias-label-secondary); }
@media (max-width: 860px) {
  .dmp-cfg-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto; overflow-y: auto; }
  .dmp-cfg-main { overflow: visible; padding-right: 0; }
  .dmp-cfg-preview { max-height: none; overflow: visible; }
}
.dmp-cfg-card {
  display: flex; flex-direction: column; gap: 10px;
  padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px; background: var(--dsw-alias-bg-layer-1);
}
.dmp-cfg-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.dmp-cfg-row + .dmp-cfg-row { padding-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dmp-cfg-row-copy { min-width: 0; flex: 1 1 auto; }
.dmp-cfg-row-title { font-size: 13px; font-weight: 500; line-height: 19px; color: var(--dsw-alias-label-primary); }
.dmp-cfg-row-desc { font-size: 12px; line-height: 17px; color: var(--dsw-alias-label-secondary); margin-top: 1px; }
.dmp-cfg-slider { display: flex; align-items: center; gap: 10px; }
.dmp-cfg-slider-label { flex: 0 0 38px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dmp-cfg-slider input[type="range"] { flex: 1 1 auto; min-width: 0; accent-color: var(--dsw-alias-brand-primary); }
.dmp-cfg-slider-value {
  flex: 0 0 auto; min-width: 34px; text-align: right;
  font-size: 12px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums;
}
.dmp-cfg-size-value {
  font-size: 12px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums;
}
.dmp-cfg-count { font-size: 11px; font-weight: 400; color: var(--dsw-alias-brand-primary); margin-left: 6px; }
.dmp-cfg-models { flex: 1 1 auto; min-height: 0; }
.dmp-cfg-models-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.dmp-cfg-reset {
  flex: 0 0 auto; height: 26px; padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 7px;
  background: transparent; color: var(--dsw-alias-label-secondary);
  font-family: inherit; font-size: 12px; cursor: pointer;
}
@media (hover: hover) { .dmp-cfg-reset:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); } }
.dmp-cfg-reset:disabled { opacity: 0.5; cursor: default; }
.dmp-switch {
  position: relative; flex: 0 0 auto; width: 38px; height: 22px; padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2); cursor: pointer; transition: background 140ms ease, border-color 140ms ease;
}
.dmp-switch-on { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
.dmp-switch:disabled { opacity: 0.5; cursor: default; }
.dmp-switch-thumb {
  display: block; width: 16px; height: 16px; border-radius: 50%;
  background: var(--dsw-alias-bg-base); transition: transform 140ms ease;
}
.dmp-switch-on .dmp-switch-thumb { transform: translateX(16px); }
.dmp-seg {
  display: inline-flex; gap: 2px; padding: 2px; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2); flex: 0 0 auto;
}
.dmp-seg-btn {
  min-width: 28px; height: 24px; padding: 0 6px; border: none; border-radius: 6px;
  background: transparent; color: var(--dsw-alias-label-secondary);
  font-family: inherit; font-size: 12px; cursor: pointer;
}
.dmp-seg-btn-on {
  background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary);
  font-weight: 600; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}
.dmp-seg-btn:disabled { opacity: 0.5; cursor: default; }
.dmp-cfg-groups { display: flex; flex-direction: column; gap: 12px; }
.dmp-cfg-group-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
  margin-bottom: 6px; font-size: 11px; font-weight: 600; letter-spacing: 0.04em;
  text-transform: uppercase; color: var(--dsw-alias-label-secondary);
}
.dmp-cfg-group-count { font-weight: 400; text-transform: none; color: var(--dsw-alias-brand-primary); }
.dmp-cfg-group-hidden { opacity: 0.55; }
.dmp-cfg-group-hidden-tag { color: var(--dsw-alias-state-warn-primary); }
.dmp-prov-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 6px;
}
.dmp-prov {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  min-width: 0; padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px;
  background: var(--dsw-alias-bg-base);
}
.dmp-prov-off { background: var(--dsw-alias-bg-layer-2); }
.dmp-prov-copy { display: flex; flex-direction: column; min-width: 0; gap: 1px; }
.dmp-prov-name {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 12.5px; line-height: 18px; color: var(--dsw-alias-label-primary);
}
.dmp-prov-off .dmp-prov-name { color: var(--dsw-alias-label-secondary); }
.dmp-prov-count { font-size: 11px; line-height: 15px; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); }
.dmp-cfg-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 6px;
}
.dmp-cfg-item {
  display: flex; align-items: center; gap: 2px; min-width: 0;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px;
  background: var(--dsw-alias-bg-base); transition: border-color 120ms ease, background 120ms ease;
}
.dmp-cfg-item-on {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-bg-layer-2);
}
.dmp-cfg-item-btn {
  flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 7px;
  padding: 6px 8px; border: none; background: transparent; color: var(--dsw-alias-label-primary);
  font-family: inherit; font-size: 12.5px; line-height: 18px; text-align: left; cursor: pointer;
}
.dmp-cfg-item-btn:disabled { opacity: 0.6; cursor: default; }
.dmp-cfg-check {
  flex: 0 0 15px; width: 15px; height: 15px; border-radius: 4px;
  border: 1px solid var(--dsw-alias-border-l2); display: inline-grid; place-items: center;
  color: var(--dsw-alias-bg-base);
}
.dmp-cfg-check-on { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
.dmp-cfg-item-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dmp-cfg-order { display: inline-flex; gap: 1px; padding-right: 4px; flex: 0 0 auto; }
.dmp-cfg-ord-btn {
  width: 20px; height: 22px; padding: 0; border: none; border-radius: 4px;
  background: transparent; color: var(--dsw-alias-label-secondary); font-size: 11px; cursor: pointer;
}
@media (hover: hover) { .dmp-cfg-ord-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); } }
.dmp-cfg-ord-btn:disabled { opacity: 0.3; cursor: default; }
.dmp-cfg-preview {
  display: flex; flex-direction: column; gap: 8px; min-width: 0; min-height: 0;
  max-height: 100%; align-self: start; overflow-y: auto;
  padding: 12px; border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px; background: var(--dsw-alias-bg-layer-1);
}
.dmp-cfg-preview-title {
  font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary);
}
.dmp-cfg-preview-box {
  padding: 6px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px;
  background: var(--dsw-alias-bg-overlay); display: flex; flex-direction: column; gap: 4px;
}
.dmp-pill-static { cursor: default; }
.dmp-row-static { cursor: default; min-height: 28px; }
.dmp-switch:focus-visible, .dmp-seg-btn:focus-visible, .dmp-cfg-reset:focus-visible,
.dmp-cfg-item-btn:focus-visible, .dmp-cfg-ord-btn:focus-visible, .dmp-page-back:focus-visible {
  outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
}
`

    let catalogModels
    return {
      inject: ['slots', 'sessions', 'locale', 'modelDirectories', 'layout', 'remote', 'remote.session'],
      // Pure helpers exposed for the workspace check; the client loader ignores
      // unknown exports.
        __test: {
        prettyModelName, modelRank, aliasKey, buildCatalog, effortPlan,
        effectiveEffort, preferredEffort, effortLabel, currentEntryOf, entryMatchesCurrent,
        ModelPicker, makeSidebarPage, mainViewSessionId, sharedStore,
      },
      apply(ctx) {
        ctx.inject(['remote', 'remote.commands'], scope => {
          commands = scope.remote.commands
          return () => { commands = undefined }
        })
        ctx.inject(['remote', 'remote.models'], scope => {
          catalogModels = scope.remote.models
          return () => { catalogModels = undefined }
        })
        const locale = ctx.get('locale')
        if (locale !== undefined) {
          ctx.effect(() => locale.register(NS, { zh, en }), 'dsh-model-picker: dictionaries')
        }
        const t = locale !== undefined && typeof locale.bind === 'function'
          ? locale.bind(NS)
          : key => (zh[key] ?? key)

        // `remote.agentTeams` is a scoped Remote namespace: Cordis exposes it
        // only to a context that injected it, and a Host without Agent Team
        // never provides it. Track it through a scoped injection so the picker
        // still loads where the capability is absent.
        let agentTeams
        ctx.inject(['remote', 'remote.agentTeams'], (scope) => {
          agentTeams = scope.remote.agentTeams
          return () => { agentTeams = undefined }
        })

        let settingsSnapshot = DEFAULT_SETTINGS
        let settingsGen = 0
        const settingsListeners = new Set()
        const publishSettings = next => {
          if (JSON.stringify(next) === JSON.stringify(settingsSnapshot)) return
          settingsSnapshot = next
          for (const listener of settingsListeners) listener()
        }
        const settingsStore = {
          subscribe(listener) {
            settingsListeners.add(listener)
            return () => { settingsListeners.delete(listener) }
          },
          getSnapshot: () => settingsSnapshot,
        }
        const refreshSettings = async () => {
          const gen = ++settingsGen
          const result = await fetchSettings()
          if (result === null || gen !== settingsGen) return
          publishSettings({ ...result.settings, writable: result.writable })
        }
        const saveSettings = async patch => {
          const gen = ++settingsGen
          const result = await postSettings(patch)
          if (result.ok && gen === settingsGen) {
            publishSettings({ ...result.settings, writable: result.writable })
          }
          return result
        }
        void refreshSettings()
        const remote = ctx.get('remote')
        if (remote !== undefined && typeof remote.$on === 'function') {
          ctx.effect(() => remote.$on('settings/document-updated', () => { void refreshSettings() }), 'dsh-model-picker: settings watch')
        }
        ctx.effect(() => ctx.on('connection/reset', () => { void refreshSettings() }), 'dsh-model-picker: reconnect settings')

        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.dshPlugin = 'dsh-model-picker'
          style.textContent = CSS
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'dsh-model-picker: stylesheet')

        const SidebarPage = makeSidebarPage(ctx, t, settingsStore, refreshSettings, saveSettings)
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, SidebarPage))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          // dsh-context sits at order 20; 25 places Model Display directly below it.
          order: 25,
          label: () => t('panel.title'),
          locale: NS,
        }, owner => h(PanelSidebarIcon, { size: typeof owner?.size === 'number' ? owner.size : 16 })))

        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({
          name: 'conversation.input.model',
          // A dynamically registered single-slot entry outranks the shipped
          // occupant by taking a lower priority, so this replaces the shipped
          // model seat without touching its declaration.
          priority: -1,
          locale: NS,
          inject: (sessionId) => {
            const sessions = ctx.get('sessions')
            const models = ctx.get('modelDirectories')
            const addressed = sessions !== undefined && typeof sessions.subagentAddress === 'function'
              ? sessions.subagentAddress(sessionId) !== undefined
              : false
            // Team mode belongs to the root of a subagent tree; a listed child
            // Session keeps the seat but gets no switch.
            const listedChild = sessions !== undefined && sessions.list !== undefined
              && sessions.list.getSnapshot?.()?.byId?.[sessionId]?.origin === 'subagent'
            /**
             * Save the team selection for this Session.
             * @param {boolean} enabled - requested team mode.
             * @returns {Promise<string|null>} null on success, otherwise the reason.
             */
            const selectTeamMode = async (enabled) => {
              const teams = agentTeams
              if (teams === undefined || typeof teams.setEnabled !== 'function') return t('team.unavailable')
              try {
                const response = await teams.setEnabled(sessionId, enabled)
                if (response === undefined || response.ok === true) return null
                return response.error === undefined ? 'failed' : response.error.message
              } catch (error) {
                return error instanceof Error ? error.message : String(error)
              }
            }
            if (addressed || models === undefined) {
              return {
                available: false, sessionId, directory: null,
                settingsStore, refreshSettings,
                load: () => {}, select: async () => undefined,
              }
            }
            let directory
            try {
              directory = models.directoryFor(sessionId)
            } catch {
              return {
                available: false, sessionId, directory: null,
                settingsStore, refreshSettings,
                load: () => {}, select: async () => undefined,
              }
            }
            return {
              available: true,
              sessionId,
              directory: directory.store,
              settingsStore,
              refreshSettings,
              team: listedChild ? null : { selectTeamMode },
              load: () => { directory.load().catch(() => { /* surfaced on the store */ }) },
              select: selection => directory.select(selection),
            }
          },
        }, ModelPicker))
      },
    }
  },
})
