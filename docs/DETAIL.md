# 私人助理 · 工作模式说明

## 你看到的

- 插件显示名：**私人助理**
- 左侧栏最上方新增入口：**助理模式**
- 点击后进入工作台页面：输入目标 → 选择工作区 → 开始任务
- 开始任务会创建一个 `private-assistant` 预设的会话并把任务发送出去，随后切到对话界面

## 工作流程

1. 恢复背景：读全局记忆、项目记忆、工作台总览；需要历史方案时搜索历史会话。
2. 判断项目：当前会话目录或工作台里已登记的项目；跨项目任务传递 `project=项目路径/名称/id`。
3. 拆解与建任务：任务写入任务板。
4. 并行执行：独立子任务交给 `subagent`（standard 子代理）并行推进；主助理负责整合与验证。
5. 汇报：给出结论、验证结果、产物路径和需要用户决定的事项。
6. 记忆：长期决策写入项目记忆，跨项目事实写全局记忆。

## 工具

| 工具 | 作用 |
|---|---|
| `assistant_memory` | `global` / `project` 记忆的读、写、追加 |
| `assistant_task` | 项目任务板：create / update / list / get |
| `assistant_workbench` | 项目、任务、记忆摘要、最近任务总览 |
| `assistant_history` | 历史会话 list / search / read |

## 左侧栏入口

- 通过 Web 客户端插槽 `sidebar.panellist` 注册，`id: private-assistant`，`order: -100`，显示在「插件」(order 0) 之上。
- 对应页面注册在 `main` 键控插槽的 `private-assistant` 键下。
- 工作台页面数据来自同源只读路由 `GET /private-assistant/workbench`，由宿主侧 `connection.requestRejection` 做同源与认证检查。

## 与 TRAE 宝 2.0 的对应

| TRAE 宝 2.0 | 本实现 |
|---|---|
| 全局助理 | 一个私人助理预设内的跨项目视角 + 全局记忆 + 历史检索 |
| 项目助理 | 同一预设内的项目执行视角 + 项目记忆 + 任务板 |
| 并行子任务 / 主-子 Agent | 原生 `subagent` 并行 + 任务板 |
| 工作台 | 左侧栏「助理模式」页面 + `assistant_workbench` |
| 定时任务回传 | 原生 `schedule_*` 工具；结果写回任务板，在工作台查看 |
| 云端电脑 / 手机 / IM | 依赖 DSH 宿主或其他插件（如云电脑、IM 桥接） |

## 数据位置

`~/.dsh/private-assistant/`（可用 `DSH_HOME`、`PRIVATE_ASSISTANT_HOME` 覆盖）。
