# 私人助理

左侧栏顶部的 **助理模式**：像 TRAE 宝一样交办目标，私人助理负责跨项目记忆、拆解任务、并行执行、验证与汇报。

## 安装后在哪里

左侧栏最上面会多出一行 **助理模式**，顺序在「插件」「自动化任务」「purge」之上：

1. 助理模式
2. 插件
3. 自动化任务
4. purge

点 **助理模式** 进入工作台：输入目标、选择工作区、点「开始任务」；它会创建一个私人助理会话并立即开始干活，然后切到对话界面显示思考和结果。

## 它怎么工作

- 读跨项目长期记忆 + 当前项目记忆 + 历史会话。
- 自动拆解任务、建任务板、并行派子代理，集成验证后汇报。
- 任务和产物写进 `$DSH_HOME/private-assistant/`，下次会话继续接上。
- 内部只有一个 Agent Preset `private-assistant`（显示名「私人助理」），不需要手动切换全局/项目角色。

## 数据

默认在 `~/.dsh/private-assistant/`：

- `global-memory.md`：跨项目记忆
- `projects.json`：已登记项目
- `projects/<id>/memory.md`：项目记忆
- `projects/<id>/tasks.json`：项目任务板

## 工具

- `assistant_memory`
- `assistant_task`
- `assistant_workbench`
- `assistant_history`

## 范围

云端电脑、手机端、飞书/微信入口属于额外的产品设施，可按需另装插件接入。
