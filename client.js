window.__ModuleLoader__.load({
  id: '@local/private-assistant',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect } = React
    const NS = 'private-assistant'
    const API = '/private-assistant/workbench'
    // Bump this key to force a fresh assistant session after upgrading the plugin.
    const SESSION_KEY = 'private-assistant:orchestrator:sessionId:v2'

    const zh = {
      panel: '助理模式',
      title: '私人助理',
      opening: '正在打开你的私人助理…',
      openFailed: '打开私人助理失败：{message}',
      retry: '重试',
    }
    const en = {
      panel: 'Assistant mode',
      title: 'Private assistant',
      opening: 'Opening your private assistant…',
      openFailed: 'Could not open the private assistant: {message}',
      retry: 'Retry',
    }

    const CSS = `
      .pa-root { height: 100%; display: flex; align-items: center; justify-content: center;
        background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
      .pa-loading { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 32px; max-width: 520px; text-align: center; }
      .pa-logo { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center;
        background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-brand-primary); }
      .pa-title { font-size: 22px; font-weight: 650; margin: 0; letter-spacing: -0.02em; }
      .pa-sub { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.6; white-space: pre-wrap; }
      .pa-error { color: var(--dsw-alias-state-error-primary); }
      .pa-btn { border: 1px solid var(--dsw-alias-brand-primary); background: transparent; color: var(--dsw-alias-brand-primary);
        border-radius: 10px; padding: 7px 16px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
      .pa-btn:hover { background: var(--dsw-alias-bg-layer-2); }
    `

    function PanelIcon(props) {
      const size = props && props.size ? props.size : 16
      const active = props && props.active
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: active ? 2.1 : 1.8,
        strokeLinecap: 'round', strokeLinejoin: 'round', style: { display: 'block' },
      },
        h('path', { d: 'M4 6.5C4 5.12 5.12 4 6.5 4h11C18.88 4 20 5.12 20 6.5v7c0 1.38-1.12 2.5-2.5 2.5H11l-4.2 3.3V16H6.5C5.12 16 4 14.88 4 13.5v-7z' }),
        h('circle', { cx: 9.2, cy: 10, r: 1, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 14.8, cy: 10, r: 1, fill: 'currentColor', stroke: 'none' })
      )
    }

    function HeroLogo() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 28, height: 28, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
        h('path', { d: 'M4 6.5C4 5.12 5.12 4 6.5 4h11C18.88 4 20 5.12 20 6.5v7c0 1.38-1.12 2.5-2.5 2.5H11l-4.2 3.3V16H6.5C5.12 16 4 14.88 4 13.5v-7z' }),
        h('path', { d: 'M8.5 10.5h7' }),
        h('path', { d: 'M8.5 13.2h4.5' })
      )
    }

    // Ask the server for one exact session id; never infer validity from the
    // workbench's capped recent-session list.
    async function sessionExists(id) {
      const res = await fetch(API + '?sessionId=' + encodeURIComponent(id), { headers: { accept: 'application/json' } })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const data = await res.json()
      const session = data && data.assistantSession
      return !!(session && session.id === id)
    }

    function rememberSession(id) {
      try { window.localStorage.setItem(SESSION_KEY, id) } catch { /* storage is optional */ }
    }

    // One shared in-flight resolution so a repeated mount never creates two sessions.
    let resolving = null

    function resolveAssistantSession(ctx) {
      if (resolving) return resolving
      resolving = (async () => {
        let saved = ''
        try { saved = window.localStorage.getItem(SESSION_KEY) || '' } catch { /* storage is optional */ }
        if (saved && await sessionExists(saved)) return { id: saved, fresh: false }

        // No saved (or stale) session: start a fresh one. Old sessions stay in history,
        // but the entry no longer reopens them - this is the reset path after an upgrade.
        // Persist the fresh id only after the host has actually opened it.
        const opts = { agentPreset: 'private-assistant' }
        let workspaces = []
        try {
          const snap = ctx.workspaces && ctx.workspaces.list ? ctx.workspaces.list.getSnapshot() : null
          if (snap && Array.isArray(snap.items)) workspaces = snap.items
        } catch { /* workspace selection is optional */ }
        const sorted = workspaces.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        if (sorted.length && sorted[0].workspaceId) opts.workspaceId = sorted[0].workspaceId
        const id = await ctx.sessions.create(opts)
        return { id, fresh: true }
      })().finally(() => { resolving = null })
      return resolving
    }

    function AssistantLauncher({ ctx, t }) {
      const [err, setErr] = useState('')
      const [attempt, setAttempt] = useState(0)

      useEffect(() => {
        let cancelled = false
        setErr('')
        resolveAssistantSession(ctx)
          .then(async ({ id, fresh }) => {
            if (cancelled) return
            await ctx.uiWorkspace.openSession(id)
            // The open succeeded: now (and only now) it is safe to remember a
            // fresh session. Later unmounts caused by opening must not lose it.
            if (fresh) rememberSession(id)
          })
          .catch((e) => { if (!cancelled) setErr(e && e.message ? e.message : String(e)) })
        return () => { cancelled = true }
      }, [ctx, attempt])

      return h('div', { className: 'pa-root' },
        h('style', null, CSS),
        h('div', { className: 'pa-loading' },
          h('div', { className: 'pa-logo' }, h(HeroLogo)),
          h('h1', { className: 'pa-title' }, t('title')),
          h('p', { className: 'pa-sub' + (err ? ' pa-error' : '') },
            err ? t('openFailed').replace('{message}', err) : t('opening')),
          err
            ? h('button', { type: 'button', className: 'pa-btn', onClick: () => setAttempt((n) => n + 1) }, t('retry'))
            : null
        )
      )
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'workspaces'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'private-assistant: dictionaries')
        const t = ctx.locale.bind(NS)
        const Page = () => h(AssistantLauncher, { ctx, t })

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'private-assistant',
          order: -100,
          label: () => t('panel'),
          locale: NS,
        }, PanelIcon))

        // The panel exists only as a shortcut: mounting it opens the persistent assistant chat
        // through the host's own conversation view, then the main panel returns to null.
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'private-assistant',
          locale: NS,
        }, Page))
      },
    }
  },
})
