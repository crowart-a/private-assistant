window.__ModuleLoader__.load({
  id: '@local/private-assistant',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback } = React
    const NS = 'private-assistant'
    const API = 'private-assistant/workbench'

    const zh = {
      panel: '助理模式',
      title: '私人助理',
      subtitle: '助理模式 · 目标你定，拆解、并行执行、验证和汇报交给它',
      placeholder: '交办一个任务，例如：给这个项目加上权限管理，先参考之前的方案，能复用的复用，需要调整的列出来。',
      hint: '独立子任务会自动并行推进，你可以在产生活动后继续交办下一件事。',
      start: '开始任务',
      starting: '正在创建助理会话…',
      workspace: '工作区',
      workspaceGlobal: '全局（默认工作区）',
      sessions: '最近助理会话',
      sessionsEmpty: '还没有助理会话。交办第一个任务后，它会出现在这里。',
      tasks: '最近任务',
      tasksEmpty: '还没有任务记录。',
      projects: '已登记项目',
      projectsEmpty: '还没有登记项目。让助理在某个项目里开始工作后会自动登记。',
      loadFailed: '工作台数据读取失败：{message}',
      sendFailed: '任务发送失败',
      sample1: '梳理这个项目的结构和待办',
      sample2: '把上次的方案继续做完',
      sample3: '加一个功能并跑测试',
      'status.pending': '待办',
      'status.in_progress': '进行中',
      'status.blocked': '阻塞',
      'status.done': '完成',
      'status.cancelled': '已取消',
    }
    const en = {
      panel: 'Assistant mode',
      title: 'Private assistant',
      subtitle: 'Assistant mode · you set the goal; it plans, runs tasks in parallel, verifies, and reports',
      placeholder: 'Describe a task, for example: add permission management to this project using the earlier plan where it still fits, and list what needs to change.',
      hint: 'Independent subtasks run in parallel. Keep assigning new work while earlier tasks continue.',
      start: 'Start task',
      starting: 'Starting assistant session…',
      workspace: 'Workspace',
      workspaceGlobal: 'Global (default workspace)',
      sessions: 'Recent assistant sessions',
      sessionsEmpty: 'No assistant sessions yet. Start a task and it will appear here.',
      tasks: 'Recent tasks',
      tasksEmpty: 'No tasks yet.',
      projects: 'Projects',
      projectsEmpty: 'No projects yet. They are registered once the assistant works in them.',
      loadFailed: 'Could not load workbench data: {message}',
      sendFailed: 'Could not send the task',
      sample1: 'Outline this project and its open items',
      sample2: 'Continue the earlier plan',
      sample3: 'Add a feature and run the tests',
      'status.pending': 'Pending',
      'status.in_progress': 'In progress',
      'status.blocked': 'Blocked',
      'status.done': 'Done',
      'status.cancelled': 'Cancelled',
    }

    const CSS = `
      .pa-root { height: 100%; overflow: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
      .pa-inner { max-width: 980px; margin: 0 auto; padding: 40px 40px 72px; box-sizing: border-box; }
      .pa-hero { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; }
      .pa-logo { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; flex: none;
        background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-brand-primary); }
      .pa-title { font-size: 26px; font-weight: 650; margin: 0; letter-spacing: -0.02em; }
      .pa-sub { margin: 6px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.55; }
      .pa-card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; padding: 16px; box-sizing: border-box; }
      .pa-composer { display: flex; flex-direction: column; gap: 12px; }
      .pa-textarea { width: 100%; box-sizing: border-box; min-height: 116px; resize: vertical; background: transparent;
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 12px 14px; color: var(--dsw-alias-label-primary);
        font: inherit; font-size: 14px; line-height: 1.6; outline: none; }
      .pa-textarea:focus { border-color: var(--dsw-alias-brand-primary); }
      .pa-textarea::placeholder { color: var(--dsw-alias-label-secondary); opacity: .85; }
      .pa-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
      .pa-hint { font-size: 12px; color: var(--dsw-alias-label-secondary); line-height: 1.5; }
      .pa-select { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 8px; padding: 6px 8px; font: inherit; font-size: 12px; max-width: 300px; }
      .pa-btn { border: 1px solid var(--dsw-alias-brand-primary); background: transparent; color: var(--dsw-alias-brand-primary);
        border-radius: 10px; padding: 8px 16px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
      .pa-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
      .pa-btn:disabled { opacity: .5; cursor: default; }
      .pa-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; white-space: pre-wrap; }
      .pa-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px; }
      .pa-chip { border: 1px solid var(--dsw-alias-border-l1); background: transparent; color: var(--dsw-alias-label-secondary);
        border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 12px; cursor: pointer; }
      .pa-chip:hover { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary); }
      .pa-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 20px; }
      .pa-section-title { font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase;
        color: var(--dsw-alias-label-secondary); margin: 0 0 10px; }
      .pa-list { display: flex; flex-direction: column; gap: 6px; }
      .pa-item { display: block; width: 100%; text-align: left; border: 1px solid transparent; background: transparent; color: inherit;
        border-radius: 10px; padding: 8px 10px; cursor: pointer; font: inherit; box-sizing: border-box; }
      .pa-item:hover { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); }
      .pa-item-static { cursor: default; }
      .pa-item-static:hover { background: transparent; border-color: transparent; }
      .pa-item-title { font-size: 13px; line-height: 1.45; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .pa-item-meta { font-size: 11px; color: var(--dsw-alias-label-secondary); margin: 3px 0 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .pa-empty { font-size: 12px; color: var(--dsw-alias-label-secondary); line-height: 1.6; }
      .pa-badge { display: inline-block; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1);
        font-size: 11px; color: var(--dsw-alias-label-secondary); margin-left: 6px; vertical-align: 1px; }
      .pa-projects { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
      .pa-project { display: flex; flex-direction: column; gap: 5px; padding: 10px; border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 12px; background: var(--dsw-alias-bg-layer-2); min-width: 0; }
      .pa-project-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .pa-path { font-size: 11px; color: var(--dsw-alias-label-secondary); word-break: break-all; line-height: 1.45; }
      .pa-foot { margin-top: 16px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
    `

    function baseName(p) {
      const parts = String(p || '').split(/[\\/]/).filter(Boolean)
      return parts.length ? parts[parts.length - 1] : String(p || '')
    }

    function timeText(ms) {
      if (!ms) return ''
      const d = new Date(ms)
      if (Number.isNaN(d.getTime())) return ''
      return d.toLocaleString()
    }

    function statusText(t, status) {
      const key = 'status.' + status
      const value = t(key)
      return value === key ? String(status || '') : value
    }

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

    function AssistantPage({ ctx, t }) {
      const [text, setText] = useState('')
      const [busy, setBusy] = useState(false)
      const [err, setErr] = useState('')
      const [data, setData] = useState(null)
      const [loadErr, setLoadErr] = useState('')
      const [wsId, setWsId] = useState(null)

      let wsItems = []
      try {
        const snap = ctx.workspaces && ctx.workspaces.list ? ctx.workspaces.list.getSnapshot() : null
        if (snap && Array.isArray(snap.items)) wsItems = snap.items
      } catch { /* workspaces are optional for rendering */ }
      const sortedWs = wsItems.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      const defaultWsId = sortedWs.length ? sortedWs[0].workspaceId : ''
      const selectedWs = wsId === null ? defaultWsId : wsId

      const load = useCallback(async () => {
        try {
          const res = await fetch(API, { headers: { accept: 'application/json' } })
          if (!res.ok) throw new Error('HTTP ' + res.status)
          const json = await res.json()
          setData(json)
          setLoadErr('')
        } catch (e) {
          setLoadErr(e && e.message ? e.message : String(e))
        }
      }, [])

      useEffect(() => {
        void load()
        const timer = setInterval(() => { void load() }, 15000)
        return () => clearInterval(timer)
      }, [load])

      const launch = useCallback(async () => {
        const value = text.trim()
        if (!value || busy) return
        setBusy(true)
        setErr('')
        try {
          const opts = { agentPreset: 'private-assistant' }
          if (selectedWs) opts.workspaceId = selectedWs
          const id = await ctx.sessions.create(opts)
          const result = await ctx.sessions.using(id, { source: 'gateway' }, async (reference) => {
            const binding = await reference.ready
            return binding.session.prompt([{ type: 'text', text: value }], 'queue')
          })
          if (!result || result.ok !== true) {
            throw new Error((result && result.error && result.error.message) || t('sendFailed'))
          }
          setText('')
          ctx.uiWorkspace.openSession(id)
        } catch (e) {
          setErr(e && e.message ? e.message : String(e))
        } finally {
          setBusy(false)
        }
      }, [text, busy, selectedWs, ctx, t])

      const sessions = data && Array.isArray(data.assistantSessions) ? data.assistantSessions : []
      const recentTasks = data && Array.isArray(data.recentTasks) ? data.recentTasks : []
      const projects = data && Array.isArray(data.projects) ? data.projects : []

      const samples = [
        h('button', { key: 's1', type: 'button', className: 'pa-chip', onClick: () => setText(t('sample1')) }, t('sample1')),
        h('button', { key: 's2', type: 'button', className: 'pa-chip', onClick: () => setText(t('sample2')) }, t('sample2')),
        h('button', { key: 's3', type: 'button', className: 'pa-chip', onClick: () => setText(t('sample3')) }, t('sample3')),
      ]

      const composer = h('section', { className: 'pa-card pa-composer' },
        h('textarea', {
          className: 'pa-textarea',
          value: text,
          placeholder: t('placeholder'),
          spellCheck: false,
          onChange: (event) => setText(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              void launch()
            }
          },
        }),
        h('div', { className: 'pa-row' },
          h('div', { className: 'pa-row', style: { justifyContent: 'flex-start' } },
            h('span', { className: 'pa-hint' }, t('workspace')),
            h('select', {
              className: 'pa-select',
              value: selectedWs,
              onChange: (event) => setWsId(event.target.value),
              'aria-label': t('workspace'),
            },
              h('option', { key: 'global', value: '' }, t('workspaceGlobal')),
              ...sortedWs.map((ws) => h('option', { key: ws.workspaceId, value: ws.workspaceId }, (ws.title || baseName(ws.path)) + ' — ' + ws.path))
            )
          ),
          h('button', { type: 'button', className: 'pa-btn', disabled: busy || !text.trim(), onClick: () => { void launch() } },
            busy ? t('starting') : t('start'))
        ),
        h('div', { className: 'pa-hint' }, t('hint')),
        h('div', { className: 'pa-chips' }, ...samples),
        err ? h('div', { className: 'pa-error' }, err) : null
      )

      const sessionsCard = h('section', { className: 'pa-card' },
        h('h2', { className: 'pa-section-title' }, t('sessions')),
        sessions.length
          ? h('div', { className: 'pa-list' }, ...sessions.map((s) => h('button', {
              key: s.id, type: 'button', className: 'pa-item',
              onClick: () => { try { ctx.uiWorkspace.openSession(s.id) } catch { /* ignore */ } },
              title: s.cwd || s.title,
            },
              h('p', { className: 'pa-item-title' }, s.title || '(无标题)'),
              h('p', { className: 'pa-item-meta' }, [baseName(s.cwd), timeText(s.createdAt)].filter(Boolean).join(' · '))
            )))
          : h('p', { className: 'pa-empty' }, t('sessionsEmpty'))
      )

      const tasksCard = h('section', { className: 'pa-card' },
        h('h2', { className: 'pa-section-title' }, t('tasks')),
        recentTasks.length
          ? h('div', { className: 'pa-list' }, ...recentTasks.map((task) => h('div', { key: task.project.id + ':' + task.id, className: 'pa-item pa-item-static' },
              h('p', { className: 'pa-item-title' },
                (task.title || '') + '',
                h('span', { className: 'pa-badge' }, statusText(t, task.status))
              ),
              h('p', { className: 'pa-item-meta' }, [task.project.name, timeText(task.updatedAt ? Date.parse(task.updatedAt) : 0)].filter(Boolean).join(' · '))
            )))
          : h('p', { className: 'pa-empty' }, t('tasksEmpty'))
      )

      const projectsCard = h('section', { className: 'pa-card', style: { marginTop: '20px' } },
        h('h2', { className: 'pa-section-title' }, t('projects')),
        projects.length
          ? h('div', { className: 'pa-projects' }, ...projects.map((p) => h('div', { key: p.id, className: 'pa-project', title: p.path },
              h('div', { className: 'pa-project-name' }, p.name || baseName(p.path)),
              h('div', { className: 'pa-path' }, p.path),
              h('div', { className: 'pa-hint' }, [String(p.stats?.open ?? 0) + ' ' + t('status.in_progress') + ' / ' + String(p.stats?.done ?? 0) + ' ' + t('status.done')].join(' · ')),
              p.memory ? h('div', { className: 'pa-item-meta' }, p.memory) : null
            )))
          : h('p', { className: 'pa-empty' }, t('projectsEmpty'))
      )

      return h('div', { className: 'pa-root' },
        h('style', null, CSS),
        h('div', { className: 'pa-inner' },
          h('header', { className: 'pa-hero' },
            h('div', { className: 'pa-logo' }, h(HeroLogo)),
            h('div', null,
              h('h1', { className: 'pa-title' }, t('title')),
              h('p', { className: 'pa-sub' }, t('subtitle'))
            )
          ),
          composer,
          loadErr ? h('p', { className: 'pa-error', style: { marginTop: '12px' } }, t('loadFailed').replace('{message}', loadErr)) : null,
          h('div', { className: 'pa-grid' }, sessionsCard, tasksCard),
          projectsCard,
          h('p', { className: 'pa-foot' }, data && data.generatedAt ? timeText(Date.parse(data.generatedAt)) : '')
        )
      )
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'workspaces'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'private-assistant: dictionaries')
        const t = ctx.locale.bind(NS)
        const Page = () => h(AssistantPage, { ctx, t })
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'private-assistant',
          order: -100,
          label: () => t('panel'),
          locale: NS,
        }, PanelIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'private-assistant',
          locale: NS,
        }, Page))
      },
    }
  },
})
