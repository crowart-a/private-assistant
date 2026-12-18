import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

export const inject = ['tools']

// ---------------------------------------------------------------------------
// Storage helpers
// ---------------------------------------------------------------------------

function dshHome() {
  return process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
}

function assistantRoot() {
  return process.env.PRIVATE_ASSISTANT_HOME || path.join(dshHome(), 'private-assistant')
}

function nowIso() {
  return new Date().toISOString()
}

function stamp() {
  return new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
}

function norm(p) {
  const abs = path.resolve(p)
  return process.platform === 'win32' ? abs.toLowerCase() : abs
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function readText(file, fallback = '') {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return fallback
  }
}

function writeTextAtomic(file, text) {
  ensureDir(path.dirname(file))
  const tmp = file + '.tmp-' + process.pid + '-' + Math.random().toString(36).slice(2, 8)
  fs.writeFileSync(tmp, text, 'utf8')
  try {
    fs.renameSync(tmp, file)
  } catch {
    fs.writeFileSync(file, text, 'utf8')
    try { fs.unlinkSync(tmp) } catch { /* ignore */ }
  }
}

function readJson(file, fallback) {
  const text = readText(file)
  if (!text.trim()) return fallback
  try {
    return JSON.parse(text)
  } catch {
    return fallback
  }
}

function writeJson(file, value) {
  writeTextAtomic(file, JSON.stringify(value, null, 2) + '\n')
}

function oneLine(text, max = 200) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim()
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}

function truncate(text, max) {
  const s = String(text ?? '')
  if (s.length <= max) return s
  return s.slice(0, max) + `\n…(已截断，原文 ${s.length} 字符)`
}

// ---------------------------------------------------------------------------
// Projects registry
// ---------------------------------------------------------------------------

function registryFile() {
  return path.join(assistantRoot(), 'projects.json')
}

function loadRegistry() {
  const list = readJson(registryFile(), [])
  return Array.isArray(list) ? list : []
}

function saveRegistry(list) {
  writeJson(registryFile(), list)
}

function projectIdFor(absPath) {
  return crypto.createHash('sha1').update(norm(absPath)).digest('hex').slice(0, 12)
}

function projectDir(entry) {
  return path.join(assistantRoot(), 'projects', entry.id)
}

function projectMemoryFile(entry) {
  return path.join(projectDir(entry), 'memory.md')
}

function projectTasksFile(entry) {
  return path.join(projectDir(entry), 'tasks.json')
}

function ensureProject(absPath, name) {
  const abs = path.resolve(absPath)
  const list = loadRegistry()
  let entry = list.find((e) => norm(e.path) === norm(abs))
  if (!entry) {
    entry = {
      id: projectIdFor(abs),
      name: name || path.basename(abs) || abs,
      path: abs,
      createdAt: nowIso(),
      lastActiveAt: nowIso(),
    }
    list.push(entry)
    saveRegistry(list)
  } else if (name && name !== entry.name) {
    entry.name = name
    saveRegistry(list)
  }
  return entry
}

function touchProject(entry) {
  const list = loadRegistry()
  const hit = list.find((e) => e.id === entry.id)
  if (hit) {
    hit.lastActiveAt = nowIso()
    saveRegistry(list)
  }
}

function currentCwd(ctx, exec) {
  try {
    const wd = getService(ctx, 'workingDirectory')
    if (wd && exec?.agent?.session) {
      const dir = wd.get(exec.agent.session)
      if (dir) return dir
    }
  } catch { /* fall through */ }
  const fromAgent = exec?.agent?.session?.header?.cwd
  if (fromAgent) return fromAgent
  return process.cwd()
}

function resolveProject(ctx, exec, ref) {
  const cwd = currentCwd(ctx, exec)
  const list = loadRegistry()
  const refStr = ref === undefined || ref === null ? '' : String(ref).trim()

  if (!refStr) {
    return ensureProject(cwd)
  }

  // exact id / name / path
  let hit = list.find((e) => e.id === refStr || norm(e.path) === norm(refStr) || e.name.toLowerCase() === refStr.toLowerCase())
  if (hit) return hit

  // treat as path, absolute or relative to current cwd
  const candidate = path.isAbsolute(refStr) ? path.resolve(refStr) : path.resolve(cwd, refStr)
  try {
    if (fs.statSync(candidate).isDirectory()) return ensureProject(candidate)
  } catch { /* not a directory */ }

  // fuzzy name / path contains
  const q = refStr.toLowerCase()
  hit = list.find((e) => e.name.toLowerCase().includes(q) || e.path.toLowerCase().includes(q))
  if (hit) return hit

  throw new Error('未找到项目：' + refStr + '。先用 assistant_workbench(view="projects") 查看已登记项目。')
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

const TASK_STATUSES = new Set(['pending', 'in_progress', 'blocked', 'done', 'cancelled'])

function loadTasks(entry) {
  const list = readJson(projectTasksFile(entry), [])
  return Array.isArray(list) ? list : []
}

function saveTasks(entry, tasks) {
  writeJson(projectTasksFile(entry), tasks)
}

function taskStats(entry) {
  const tasks = loadTasks(entry)
  const open = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress' || t.status === 'blocked').length
  const done = tasks.filter((t) => t.status === 'done').length
  return { total: tasks.length, open, done }
}

function formatTask(task) {
  const parts = [`- [${task.status}] ${task.id} · ${task.title}`]
  if (task.owner) parts.push(`  负责人: ${task.owner}`)
  if (task.details) parts.push(`  详情: ${oneLine(task.details, 400)}`)
  if (task.result) parts.push(`  结果: ${oneLine(task.result, 300)}`)
  if (Array.isArray(task.artifacts) && task.artifacts.length) parts.push(`  产物: ${task.artifacts.join(', ')}`)
  parts.push(`  更新: ${task.updatedAt}`)
  return parts.join('\n')
}

function formatProjectLine(entry) {
  const stats = taskStats(entry)
  return `- ${entry.name} (${entry.id})\n  路径: ${entry.path}\n  任务: 进行/待办 ${stats.open} · 完成 ${stats.done} · 总计 ${stats.total}\n  最近活跃: ${entry.lastActiveAt}`
}

function recentTasksAcrossProjects(limit) {
  const rows = []
  for (const entry of loadRegistry()) {
    for (const task of loadTasks(entry)) {
      rows.push({ project: entry, task })
    }
  }
  rows.sort((a, b) => String(b.task.updatedAt).localeCompare(String(a.task.updatedAt)))
  return rows.slice(0, limit)
}

// ---------------------------------------------------------------------------
// Session history
// ---------------------------------------------------------------------------

function formatSession(header, title, extra = '') {
  const when = header.createdAt ? new Date(header.createdAt).toISOString() : ''
  const lines = [
    `- ${title || '(无标题)'}`,
    `  id: ${header.id}`,
    `  项目: ${header.cwd || '(未知)'}`,
    `  创建: ${when}`,
  ]
  if (extra) lines.push('  ' + extra)
  return lines.join('\n')
}

async function historyList(sq, projectRef, ctx, exec, limit) {
  let sessions = await sq.listSessions()
  if (projectRef) {
    try {
      const p = resolveProject(ctx, exec, projectRef)
      sessions = sessions.filter((s) => s.header.cwd && norm(s.header.cwd) === norm(p.path))
    } catch {
      const q = String(projectRef).toLowerCase()
      sessions = sessions.filter((s) => String(s.header.cwd || '').toLowerCase().includes(q))
    }
  }
  sessions.sort((a, b) => b.header.createdAt - a.header.createdAt)
  const top = sessions.slice(0, limit)
  if (!top.length) return '没有匹配的历史会话。'
  const rows = []
  for (const s of top) {
    let title = ''
    try {
      const t = await sq.readTitle(s.header.id)
      title = t?.title || ''
    } catch { /* ignore */ }
    rows.push(formatSession(s.header, title, `live: ${s.live ? 'yes' : 'no'}`))
  }
  return rows.join('\n')
}

async function historySearch(sq, query, projectRef, ctx, exec, limit) {
  if (!query) throw new Error('search 需要 query 参数。')
  const request = { query, limit }
  if (projectRef) {
    try {
      const p = resolveProject(ctx, exec, projectRef)
      request.sessionFilters = [{ kind: 'cwd', values: [p.path] }]
    } catch { /* ignore filter */ }
  }
  const page = await sq.searchSessions(request, { signal: exec?.signal })
  const items = page?.items || []
  if (!items.length) return '没有找到相关历史会话。'
  const rows = []
  for (const hit of items) {
    let title = ''
    try {
      const t = await sq.readTitle(hit.header.id)
      title = t?.title || ''
    } catch { /* ignore */ }
    const snippet = oneLine(hit.bestMatch?.snippet || '', 300)
    rows.push(formatSession(hit.header, title, `匹配: ${snippet}`))
  }
  return rows.join('\n')
}

async function historyRead(sq, sessionId) {
  if (!sessionId) throw new Error('read 需要 sessionId 参数。')
  const snap = await sq.readSession(sessionId)
  let title = ''
  try {
    const t = await sq.readTitle(sessionId)
    title = t?.title || ''
  } catch { /* ignore */ }
  const lines = []
  for (const ev of snap.events || []) {
    let role = ''
    let content
    if (ev.type === 'user/message') {
      role = '用户'
      content = ev.data?.content
    } else if (ev.type === 'assistant/message') {
      role = '助理'
      content = ev.data?.message?.content
    } else {
      continue
    }
    const text = (content || [])
      .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('\n')
      .trim()
    if (!text) continue
    lines.push(`【${role}】${text}`)
  }
  let body = lines.join('\n\n')
  if (!body) body = '(该会话没有可显示的文本消息)'
  const max = 8000
  if (body.length > max) body = '(仅显示尾部)\n' + body.slice(-max)
  const head = `会话: ${title || '(无标题)'} (${sessionId})\n项目: ${snap.session?.cwd || '(未知)'}\n\n`
  return head + body
}

// ---------------------------------------------------------------------------
// Service helper and tool output helper
// ---------------------------------------------------------------------------

function getService(ctx, name) {
  try {
    if (typeof ctx.get === 'function') return ctx.get(name)
  } catch { /* ignore */ }
  return undefined
}

const OUTPUT = {
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: { text: { type: 'string' } },
    required: ['text'],
  },
  render: (_args, value) => [{ type: 'text', text: String(value?.text ?? '') }],
}

function register(ctx, tools, definition) {
  const registerTool = () => ctx.tools.register(definition)
  if (typeof ctx.effect === 'function') ctx.effect(registerTool)
  else registerTool()
}

// ---------------------------------------------------------------------------
// Workbench data (shared by the tool view and the sidebar page route)
// ---------------------------------------------------------------------------

function taskBrief(task) {
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    owner: task.owner || '',
    updatedAt: task.updatedAt || '',
    details: oneLine(task.details || '', 180),
    artifacts: Array.isArray(task.artifacts) ? task.artifacts.slice(0, 8) : [],
  }
}

async function buildWorkbenchData(ctx) {
  const registry = loadRegistry()
  const projects = registry.slice(0, 50).map((entry) => {
    const tasks = loadTasks(entry)
    const recent = tasks
      .slice()
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, 3)
      .map(taskBrief)
    return {
      id: entry.id,
      name: entry.name,
      path: entry.path,
      lastActiveAt: entry.lastActiveAt || '',
      stats: taskStats(entry),
      memory: oneLine(readText(projectMemoryFile(entry)), 260),
      recentTasks: recent,
    }
  })
  const recentTasks = recentTasksAcrossProjects(12).map(({ project, task }) => ({
    project: { id: project.id, name: project.name, path: project.path },
    ...taskBrief(task),
  }))
  let assistantSessions = []
  const sq = getService(ctx, 'sessionQuery')
  if (sq) {
    try {
      const all = await sq.listSessions()
      const mine = all
        .filter((s) => s.header?.agentPreset === 'private-assistant')
        .sort((a, b) => b.header.createdAt - a.header.createdAt)
        .slice(0, 8)
      for (const s of mine) {
        let title = ''
        try {
          const t = await sq.readTitle(s.header.id)
          title = t?.title || ''
        } catch { /* ignore title failure */ }
        assistantSessions.push({
          id: s.header.id,
          title: title || '(无标题)',
          cwd: s.header.cwd || '',
          createdAt: s.header.createdAt || 0,
          live: !!s.live,
        })
      }
    } catch { /* sessions are optional for the workbench */ }
  }
  return {
    generatedAt: nowIso(),
    globalMemory: truncate(readText(path.join(assistantRoot(), 'global-memory.md')), 1200),
    projects,
    recentTasks,
    assistantSessions,
  }
}

// ---------------------------------------------------------------------------
// Plugin entry
// ---------------------------------------------------------------------------

export function apply(ctx) {
  // ---- assistant_memory -----------------------------------------------------
  register(ctx, ctx.tools, {
    name: 'assistant_memory',
    description:
      '读取、覆盖或追加私人助理的长期记忆。scope="global" 是跨项目共享记忆；scope="project" 是当前或指定项目的记忆（项目可用路径、名称或 id 指定）。只保存长期有效的偏好、决策、约束和背景，不保存密钥。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['read', 'write', 'append'], default: 'read', description: 'read 读取；write 覆盖；append 追加一段带标题的记录。' },
        scope: { type: 'string', enum: ['global', 'project'], default: 'project', description: 'global 跨项目；project 项目内。' },
        project: { type: 'string', description: '仅 scope="project" 时有效：项目路径、名称或 id；省略为当前会话项目。' },
        content: { type: 'string', description: 'write/append 的内容。' },
        heading: { type: 'string', description: 'append 时的段落标题；省略用当前 UTC 时间。' },
      },
      required: ['action'],
    },
    output: OUTPUT,
    async execute(rawArgs, exec) {
      const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {}
      const action = args.action || 'read'
      const scope = args.scope === 'global' ? 'global' : 'project'
      let file
      let entry
      if (scope === 'global') {
        file = path.join(assistantRoot(), 'global-memory.md')
      } else {
        entry = resolveProject(ctx, exec, args.project)
        file = projectMemoryFile(entry)
      }
      if (action === 'read') {
        const text = readText(file)
        return { text: text.trim() ? truncate(text, 20000) : (scope === 'global' ? '(全局记忆为空)' : '(项目记忆为空)') }
      }
      if (action !== 'write' && action !== 'append') throw new Error('未知 action：' + action)
      const content = String(args.content ?? '')
      if (!content.trim()) throw new Error('write/append 需要非空 content。')
      if (content.length > 50000) throw new Error('content 过长（上限 50000 字符），请分几次追加。')
      let next
      if (action === 'write') {
        next = content.endsWith('\n') ? content : content + '\n'
      } else {
        const current = readText(file)
        const title = content.startsWith('# ') ? '\n' : `\n## ${oneLine(args.heading || stamp(), 120)}\n\n`
        let base = current
        if (!base.trim()) base = scope === 'global' ? '# 全局记忆\n' : `# 项目记忆 · ${entry.name}\n`
        next = base + title + content.replace(/\s+$/, '') + '\n'
      }
      if (next.length > 300000) throw new Error('记忆文件超过 300000 字符上限，请先整理或覆盖。')
      writeTextAtomic(file, next)
      if (entry) touchProject(entry)
      return { text: `已${action === 'write' ? '写入' : '追加'}${scope === 'global' ? '全局' : '项目'}记忆：${file}（${next.length} 字符）` }
    },
  })

  // ---- assistant_task -------------------------------------------------------
  register(ctx, ctx.tools, {
    name: 'assistant_task',
    description:
      '私人助理的任务板。管理可并行的项目工作项：create 新建、update 更新状态/负责人/结果/产物、list 列表、get 单条。project 参数可选，省略为当前会话项目；处理其他项目时传项目路径或名称。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['create', 'update', 'list', 'get'], default: 'list' },
        project: { type: 'string', description: '项目路径、名称或 id；省略为当前项目。' },
        id: { type: 'string', description: '任务 id（update/get 必填）。' },
        title: { type: 'string', description: 'create 必填；update 可选改标题。' },
        details: { type: 'string', description: '任务详情或验收标准。' },
        status: { type: 'string', enum: ['pending', 'in_progress', 'blocked', 'done', 'cancelled'], description: '任务状态。' },
        owner: { type: 'string', description: '负责人（子代理名称、会话或角色）。' },
        result: { type: 'string', description: '结果摘要。' },
        artifacts: { type: 'array', items: { type: 'string' }, description: '产物路径列表。' },
        limit: { type: 'number', description: 'list 返回上限（1-100，默认 30）。' },
      },
    },
    output: OUTPUT,
    async execute(rawArgs, exec) {
      const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {}
      const action = args.action || 'list'
      const entry = resolveProject(ctx, exec, args.project)
      const tasks = loadTasks(entry)
      const limit = Math.max(1, Math.min(100, Number(args.limit) || 30))

      if (action === 'list') {
        let rows = tasks
        if (args.status) rows = rows.filter((t) => t.status === args.status)
        rows = rows.slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, limit)
        if (!rows.length) return { text: `项目「${entry.name}」暂无任务。` }
        return { text: `项目「${entry.name}」任务（${rows.length}/${tasks.length}）：\n` + rows.map(formatTask).join('\n') }
      }
      if (action === 'get') {
        if (!args.id) throw new Error('get 需要 id。')
        const hit = tasks.find((t) => t.id === args.id)
        if (!hit) throw new Error('未找到任务：' + args.id)
        return { text: formatProjectLine(entry) + '\n\n' + formatTask(hit) }
      }
      if (action === 'create') {
        const title = String(args.title ?? '').trim()
        if (!title) throw new Error('create 需要 title。')
        const status = args.status && TASK_STATUSES.has(args.status) ? args.status : 'pending'
        const task = {
          id: 't-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
          title,
          details: String(args.details ?? ''),
          status,
          owner: String(args.owner ?? ''),
          result: '',
          artifacts: Array.isArray(args.artifacts) ? args.artifacts.map(String) : [],
          createdAt: nowIso(),
          updatedAt: nowIso(),
        }
        if (status === 'done') task.completedAt = task.updatedAt
        tasks.push(task)
        saveTasks(entry, tasks)
        touchProject(entry)
        return { text: `已创建任务：${task.id}\n` + formatProjectLine(entry) + '\n\n' + formatTask(task) }
      }
      if (action === 'update') {
        if (!args.id) throw new Error('update 需要 id。')
        const hit = tasks.find((t) => t.id === args.id)
        if (!hit) throw new Error('未找到任务：' + args.id)
        for (const key of ['title', 'details', 'owner', 'result']) {
          if (args[key] !== undefined) hit[key] = String(args[key])
        }
        if (args.status !== undefined) {
          if (!TASK_STATUSES.has(args.status)) throw new Error('非法 status：' + args.status)
          hit.status = args.status
          if (args.status === 'done') hit.completedAt = nowIso()
        }
        if (args.artifacts !== undefined) {
          if (!Array.isArray(args.artifacts)) throw new Error('artifacts 必须是字符串数组。')
          hit.artifacts = args.artifacts.map(String)
        }
        hit.updatedAt = nowIso()
        saveTasks(entry, tasks)
        touchProject(entry)
        return { text: '已更新任务：' + hit.id + '\n' + formatTask(hit) }
      }
      throw new Error('未知 action：' + action)
    },
  })

  // ---- assistant_workbench --------------------------------------------------
  register(ctx, ctx.tools, {
    name: 'assistant_workbench',
    description:
      '私人助理的工作台总览。view="overview" 看全局记忆摘要、项目列表和最近任务；"projects" 看全部项目；"project" 看指定/当前项目的记忆与任务；"recent" 看跨项目最近任务。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        view: { type: 'string', enum: ['overview', 'projects', 'project', 'recent'], default: 'overview' },
        project: { type: 'string', description: 'view="project" 时的项目路径、名称或 id；省略为当前项目。' },
        limit: { type: 'number', description: '任务/项目返回上限（默认 10 或 15）。' },
      },
    },
    output: OUTPUT,
    async execute(rawArgs, exec) {
      const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {}
      const view = args.view || 'overview'
      const limit = Math.max(1, Math.min(100, Number(args.limit) || 10))
      const registry = loadRegistry()

      if (view === 'projects') {
        if (!registry.length) return { text: '还没有登记任何项目。在某个项目里创建会话或让私人助理开始工作后会自动登记。' }
        return { text: `已登记项目（${registry.length}）：\n` + registry.slice().sort((a, b) => String(b.lastActiveAt).localeCompare(String(a.lastActiveAt))).slice(0, limit).map(formatProjectLine).join('\n') }
      }

      if (view === 'recent') {
        const rows = recentTasksAcrossProjects(limit)
        if (!rows.length) return { text: '还没有任务。' }
        return { text: '最近任务：\n' + rows.map((r) => `[${r.project.name}] ${formatTask(r.task)}`).join('\n') }
      }

      if (view === 'project') {
        const entry = resolveProject(ctx, exec, args.project)
        const memory = readText(projectMemoryFile(entry))
        const tasks = loadTasks(entry).slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, limit)
        const parts = [formatProjectLine(entry), '', '## 项目记忆摘要', memory.trim() ? truncate(memory, 2500) : '(空)', '', '## 最近任务']
        parts.push(tasks.length ? tasks.map(formatTask).join('\n') : '(暂无任务)')
        return { text: parts.join('\n') }
      }

      // overview
      const globalMemory = readText(path.join(assistantRoot(), 'global-memory.md'))
      const parts = ['# 私人助理工作台', '', '## 全局记忆摘要', globalMemory.trim() ? truncate(globalMemory, 1500) : '(空)', '', `## 已登记项目（${registry.length}）`]
      parts.push(registry.length ? registry.slice(0, limit).map(formatProjectLine).join('\n') : '(暂无项目)')
      const recent = recentTasksAcrossProjects(limit)
      parts.push('', '## 最近任务')
      parts.push(recent.length ? recent.map((r) => `[${r.project.name}] ${formatTask(r.task)}`).join('\n') : '(暂无任务)')
      return { text: parts.join('\n') }
    },
  })

  // ---- assistant_history ----------------------------------------------------
  register(ctx, ctx.tools, {
    name: 'assistant_history',
    description:
      '查询 DSH 历史会话。list 列最近会话；search 全文搜索跨会话历史（可按 project 限定）；read 读取某个会话的文本对话。用于找回过去的方案、约束和决策。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['list', 'search', 'read'], default: 'list' },
        query: { type: 'string', description: 'search 的搜索词（必填）。' },
        project: { type: 'string', description: '可选：按项目路径、名称或 id 过滤。' },
        sessionId: { type: 'string', description: 'read 必填，会话 id。' },
        limit: { type: 'number', description: '返回数量上限（1-50；list 默认 20，search 默认 10）。' },
      },
    },
    output: OUTPUT,
    async execute(rawArgs, exec) {
      const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {}
      const sq = getService(ctx, 'sessionQuery')
      if (!sq) return { text: '当前 profile 未启用 sessionQuery，无法检索历史会话。' }
      const action = args.action || 'list'
      const limit = Math.max(1, Math.min(50, Number(args.limit) || (action === 'search' ? 10 : 20)))
      try {
        if (action === 'list') return { text: await historyList(sq, args.project, ctx, exec, limit) }
        if (action === 'search') return { text: await historySearch(sq, args.query, args.project, ctx, exec, limit) }
        if (action === 'read') return { text: await historyRead(sq, args.sessionId) }
        throw new Error('未知 action：' + action)
      } catch (err) {
        return { text: '历史查询失败：' + (err?.message || String(err)) }
      }
    },
  })

  // ---- Web workbench data route (same-origin, auth checked) ---------------
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer', 'connection'], (hostCtx) => {
      hostCtx.effect(() => hostCtx.webServer.register({
        kind: 'exact',
        path: '/private-assistant/workbench',
        handler: async (req, res) => {
          try {
            const rejection = hostCtx.connection.requestRejection(req)
            if (rejection) {
              res.statusCode = rejection
              res.end()
              return
            }
            if (req.method !== 'GET') {
              res.statusCode = 405
              res.setHeader('allow', 'GET')
              res.end()
              return
            }
            const data = await buildWorkbenchData(hostCtx)
            res.statusCode = 200
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.setHeader('cache-control', 'no-store')
            res.end(JSON.stringify(data))
          } catch (err) {
            res.statusCode = 500
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: err?.message || String(err) }))
          }
        },
      }), 'private-assistant: GET /private-assistant/workbench')
    })
  }
}
