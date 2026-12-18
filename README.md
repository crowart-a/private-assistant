# 私人助理 · private-assistant

给 DeepSeek Harness（DSH）用的私人助理技能 / 插件，像 TRAE 宝一样工作：在左侧栏点开「助理模式」，目标由你定——跨项目记忆、拆解任务、分派子代理并行推进、验证并汇报。

## 功能特性

- **常驻对话入口**：左侧栏顶部新增「助理模式」，点击直接进入一个 `private-assistant` 预设的常驻会话。可以闲聊，也可以随时交办任务。
- **只对话、不亲自干活**：主助理预设不挂载文件、终端、网页、Office 等执行工具，只保留对话、记忆/任务板/工作台/历史、`subagent` 等协调工具；读写文件、跑命令、搜索、改代码、验证等所有动手工作都由 `standard` 子代理完成。
- **会话复用与重置**：首次使用时自动创建一个私人助理会话并记住它的 ID（浏览器 localStorage），之后每次都打开同一个；包升级时更换存储键会再建一个新会话作为重置，旧会话保留在历史里。
- **跨项目记忆**：区分全局记忆与项目记忆，支持读取、覆盖、追加；项目可按绝对路径、名称或 id 定位。
- **项目任务板**：按项目维护任务，支持 `pending / in_progress / blocked / done / cancelled` 状态、负责人、结果和产物路径。
- **工作台与历史**：`assistant_workbench` 汇总全局记忆、项目列表、任务和最近活跃情况；`assistant_history` 检索、读取 DSH 历史会话。
- **并行子任务（dispatch）**：主助理用 `subagent` 把独立子任务交给 `standard` 子代理并行执行；预设配置为 `provider=spawn`、`agentPreset=standard`、`allowedAgentPresets=[standard]`、`maxDepth=1`，主助理负责整合与验证。分派遵循 dispatch 规范：任务能拆成 2–5 个互不重叠、各有可验证产物的步骤才拆；先列每个子任务的写入集合，有交集就串行，无交集才并行（同时最多 3 个）；每个子任务一个独立工作目录、自包含指令，只回收 `log.txt` 末尾的 `SUMMARY` 并核对声明的产物；失败最多重试一次，仍失败就停后续步骤并如实汇报。
- **工作流内置**：预设提示词规定了恢复背景 → 判断项目 → 建任务 → 拆解派活 → 更新任务板 → 集成验证 → 汇报 → 沉淀记忆的流程；日常聊天和问答会直接回答，不强制建任务。预设只挂载协调工具，执行工具在子代理侧，从能力上保证“只对话与分派”。

## 安装（DSH Desktop）

1. 打开 DSH Desktop，进入左侧栏「插件」。
2. 选择「添加插件」，选中本目录（包含 `package.json` 的 `private-assistant` 目录）。
3. 安装完成后，左侧栏顶部出现「助理模式」入口。

插件包名为 `@local/private-assistant`（`private: true`），以本目录方式安装即可。

## 使用方式

1. 点击左侧栏「助理模式」。
2. 插件请求同源的 `GET /private-assistant/workbench`，读取已保存的常驻会话 ID 并打开它；没有保存（或保存的会话已不在列表里）时创建一个新的 `private-assistant` 会话并保存 ID。
3. 直接在对话里说话：
   - 闲聊、提问、澄清、问进度：正常回答；
   - 交办实际任务：主助理会读取记忆、工作台和必要的会话历史，拆解任务并写入任务板。
4. 所有需要动手的工作由主助理按 dispatch 规范通过 `subagent` 分派给子代理执行（写入集合无交集、独立工作目录、只收摘要），结果以通知返回；主助理负责整合摘要、核对产物路径并给出结论、验证结果和交付物。

## 作为 Agent Skill 使用

本仓库以 Agent Skill 形式发布。根目录的 `SKILL.md` 采用标准 Agent Skill 格式（YAML frontmatter 含 `name`、`description` 等，后接工作方式说明）。

DSH 会扫描以下技能根目录（仅识别根目录下直接存在的 `<name>/SKILL.md` 或 `<name>.md`）：

- 项目级：`<项目根>/.dsh/skills`、`<项目根>/.agents/skills`
- 用户级：`~/.dsh/skills`、`~/.agents/skills`

安装技能时把本目录整个复制到技能根目录下，保证 `SKILL.md` 位于该技能目录顶层：

```text
~/.dsh/skills/private-assistant/
├─ SKILL.md
├─ index.js
├─ client.js
└─ ...
```

其他 Agent Skills 宿主不做特殊适配，放入各自约定的技能目录即可。**完整体验需要同时安装 DSH 插件**：左侧栏入口、常驻会话、`assistant_*` 工具、`private-assistant` 预设和 `subagent` 委派都由 DSH 提供。没有安装插件的宿主只能按 `SKILL.md` 获得工作方式说明，不会自动获得任务板、记忆与 DSH 历史会话的读写能力。

## 工具

| 工具 | 作用 | 主要参数 |
|---|---|---|
| `assistant_memory` | 读取、覆盖或追加长期记忆 | `action`: `read` / `write` / `append`；`scope`: `global` / `project`；`project`、`content`、`heading` |
| `assistant_task` | 项目任务板 | `action`: `create` / `update` / `list` / `get`；`project`、`id`、`title`、`details`、`status`、`owner`、`result`、`artifacts`、`limit` |
| `assistant_workbench` | 工作台总览 | `view`: `overview` / `projects` / `project` / `recent`；`project`、`limit` |
| `assistant_history` | DSH 历史会话检索 | `action`: `list` / `search` / `read`；`query`、`project`、`sessionId`、`limit` |

补充说明：

- `assistant_memory` 省略 `project` 时作用于当前会话所在项目；单次写入最多 50000 字符，记忆文件上限 300000 字符，读取输出超过 20000 字符会截断。记忆内容不应写入密钥或令牌。
- `assistant_task` 的 `limit` 取值为 1–100（默认 30）；`project` 省略时为当前项目。
- `assistant_workbench` 的 `limit` 取值为 1–100（默认 10）。
- `assistant_history` 依赖宿主的 `sessionQuery` 服务；`read` 只提取会话中的文本消息，长会话仅保留末尾约 8000 字符。

## 数据位置

默认数据目录为 `~/.dsh/private-assistant/`（Windows 下即 `%USERPROFILE%\.dsh\private-assistant\`），可用环境变量覆盖：

- `PRIVATE_ASSISTANT_HOME`：直接指定数据目录（优先级最高）；
- `DSH_HOME`：改变 DSH 主目录，数据随之落到 `$DSH_HOME/private-assistant/`。

```text
~/.dsh/private-assistant/
├─ global-memory.md              # 跨项目记忆
├─ projects.json                 # 已登记项目（路径、名称、最近活跃时间）
└─ projects/
   └─ <id>/
      ├─ memory.md               # 项目记忆
      └─ tasks.json              # 项目任务板
```

`<id>` 为项目已规范化绝对路径的 SHA-1 前 12 位十六进制。项目在首次被工具使用时会自动登记。

## 目录结构

```text
private-assistant/
├─ index.js                 # 4 个工具 + GET /private-assistant/workbench 路由
├─ client.js                # 左侧栏「助理模式」入口与常驻会话跳转
├─ cordis.patch.yml         # 插件注册项 + private-assistant Agent Preset
├─ package.json             # DSH bundle / client 清单
├─ icon.svg                 # 插件图标
├─ locale/
│  ├─ zh.json               # 插件详情文案
│  └─ en.json
├─ docs/
│  └─ DETAIL.md             # 工作模式说明
├─ SKILL.md                 # Agent Skill 定义（工作方式与数据约定）
├─ README.md                # 项目说明
├─ LICENSE                  # MIT License
└─ .gitignore
```

`SKILL.md` 位于仓库根目录，可直接作为 Agent Skill 使用。

## 兼容性与已知限制

- 仅在 **DSH Desktop 0.2.2-rc.2** 上验证过；插件客户端平台为 `web`。其他 DSH 版本与宿主未验证。
- 预设内置终端工具按平台切换：Windows 使用 `tool-pwsh`，其他平台使用 `tool-bash`。
- 没有自动 selftest；仓库内的自测脚本不入库（见 `.gitignore` 中的 `selftest*.mjs`）。
- 没有并发锁：单个 JSON / Markdown 文件采用“临时文件 + 替换”写入，但读-改-写过程不加锁；多个子代理同时修改同一项目的任务板或记忆时可能互相覆盖，需要主助理协调写入。
- `assistant_history` 需要宿主启用 `sessionQuery`；缺失时工具会返回提示文本。
- 工作台路由仅接受 GET，并通过宿主 `connection.requestRejection` 做同源与认证检查。
- 云端电脑、手机端、飞书/微信桥接不在本仓库内；需要另装插件或由宿主提供。

## License

本项目采用 [MIT License](LICENSE) 开源。
