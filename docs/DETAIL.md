# 私人助理 · 工作模式说明

## 你看到的

- 插件显示名：**私人助理**
- 左侧栏最上方新增入口：**助理模式**
- 点击后直接进入常驻的私人助理对话界面（标准会话视图，可以聊天、追问、交办任务）
- 第一次点击时自动创建一个 `private-assistant` 预设会话，把会话 ID 记在浏览器 localStorage；之后每次都打开同一个。升级后更换存储键会自动新建会话作为重置，旧会话保留在历史里
- 主助理是**对话与编排层**：预设不挂载文件/终端/网页/Office 等执行工具，只保留对话、记忆/任务板/工作台/历史、`subagent` 等协调工具；所有动手工作由 `standard` 子代理完成

## 工作流程

- 日常聊天、提问、澄清、问进度：直接回答，不强制读记忆、看工作台或建任务。
- 实际任务：
  1. 恢复背景：读全局记忆、项目记忆、工作台总览；需要历史方案时搜索历史会话。
  2. 判断项目：当前会话目录或工作台里已登记的项目；跨项目任务传递 `project=项目路径/名称/id`。
  3. 拆解与建任务：任务写入任务板。
  4. 分派执行：按 dispatch 规范把需要动手的工作交给 `subagent`（standard 子代理）执行，主助理不亲自执行。
  5. 整合与汇报：核对子代理的 `SUMMARY` 与产物路径，给出结论、验证结果、交付物和需要用户决定的事项。
  6. 记忆：长期决策写入项目记忆，跨项目事实写全局记忆。

## 子任务分发（dispatch）

- 能拆成 2–5 个互不重叠、各有可验证产物的步骤才拆；同一批文件、强依赖、一步能做完则不拆。
- 拆分后主助理是编排层：判断边界、写指令、派发、收摘要；不亲自改文件、不读子任务日志正文。
- 每个子任务一个独立工作目录（`subagent` 的 `cwd`）、指令自包含（目标、范围、约束、验收、输出 `SUMMARY` 行）；先列写入集合，有交集串行，无交集并行且同时最多 3 个。
- 原始输出落盘到子任务自己的 `log.txt`，主助理只读最后一行 `SUMMARY`（≤200 字）。失败判定：`SUMMARY` 以失败/未能开头、日志出现凭据/权限/路径不存在类硬错误、声明的产物不存在，任一即失败。
- 单步失败保留已完成产物、最多重试一次；仍失败就停后续步骤并汇报已完成清单与卡点。完整规则见 [SKILL.md](../SKILL.md) 的“子任务分发（dispatch）”。

## 工具

| 工具 | 作用 |
|---|---|
| `assistant_memory` | `global` / `project` 记忆的读、写、追加 |
| `assistant_task` | 项目任务板：create / update / list / get |
| `assistant_workbench` | 项目、任务、记忆摘要、最近任务总览 |
| `assistant_history` | 历史会话 list / search / read |

## 左侧栏入口与常驻会话

- 通过 Web 客户端插槽 `sidebar.panellist` 注册，`id: private-assistant`，`order: -100`，显示在「插件」(order 0) 之上。
- `main` 插槽的 `private-assistant` 页面只做跳转：读取同源路由 `GET /private-assistant/workbench`，用 localStorage 中保存的会话 ID（键 `private-assistant:orchestrator:sessionId`）确认它仍在最近的 `private-assistant` 会话列表中，然后调用 `uiWorkspace.openSession(id)`；没有保存或已失效时创建一个新的私人助理会话并保存 ID（`agentPreset: 'private-assistant'`，默认工作区为最近使用的 workspace）。
- 路由由宿主侧 `connection.requestRejection` 做同源与认证检查；只有 GET。
- 任务、记忆、项目等管理数据仍通过上面的四个工具在对话中读写。

## 与 TRAE 宝 2.0 的对应

| TRAE 宝 2.0 | 本实现 |
|---|---|
| 全局助理 | 一个私人助理预设内的跨项目视角 + 全局记忆 + 历史检索 |
| 项目助理 | 同一预设内的项目执行视角 + 项目记忆 + 任务板 |
| 常驻对话 | 左侧栏「助理模式」直接打开同一个常驻助理会话 |
| 并行子任务 / 主-子 Agent | 原生 `subagent` 并行 + 任务板 |
| 定时任务回传 | 原生 `schedule_*` 工具；结果写回任务板，在工作台查看 |
| 云端电脑 / 手机 / IM | 依赖 DSH 宿主或其他插件（如云电脑、IM 桥接） |

## 数据位置

`~/.dsh/private-assistant/`（可用 `DSH_HOME`、`PRIVATE_ASSISTANT_HOME` 覆盖）。
