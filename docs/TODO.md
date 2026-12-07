# Markdown Babel TODO

## 待修复

- [x] 支持取消正在运行的 Rust 进程。
  - 现状：仅有 10 秒超时，没有用户主动取消入口。
  - 影响：死循环程序最多运行 10 秒，用户无法立即停止。
  - 建议方案：引入 `ChildProcess` 句柄和 `CancellationToken` 或状态栏取消按钮。

- [x] 防止同一代码块并发重复执行。
  - 现状：可以连续点击 Run，多次编译运行。
  - 影响：同一块可能产生多个子进程，输出交错。
  - 建议方案：按 `document.uri + fenceLine` 维护运行中状态，或全局单任务队列。

## runCell 重构遗留（2026-12-07）

- [ ] 错误统一收敛到 `ExecutionResult.babelerrs`（string[]）。
  - 现状：`RunContext` 构造失败（无编辑器）直接 throw，且 `new RunContext` 位于 runCell 的 try 块之外，异常无人捕获；executor 报错散落在 showErrorMessage 与 babelerrs 两处。
  - 方案：所有失败路径都构造带 babelerrs 的 ExecutionResult，走统一出口（hooks / Output 面板），命令链路不依赖未捕获异常。
  - 参考：`src/languages/common/childProcess.ts` 的 `processErrorMessage` 已返回 string[]，形状可沿用。
  - 附（评审 2026-12-07）：编译失败时 errors 段的 "Command failed: rustc..." 与 stderr 段的 rustc 详细信息重叠，收敛时一并去重。

- [x] Output 摘要空段可读性：stdout/stderr 为空时打印 `stdout:\n` 空标题，可标注 `(空)` 或跳过空段。
  - 落地记录（2026-12-07）：`outputChannelHook` 空段标注 `(空)`，详见 `docs/reviews/2026-12-07-runCell-refactor.md` 增量清理节。

- [x] Output 面板运行摘要（用时 / stdout / stderr / exit code）。
  - 落地记录（2026-12-07）：初版在 runCell 内联实现；后按「输出呈现行为归位 hook 链」重构为 `OutputChannelHook`（POST_RUN_HOOKS 首位，先于 OpenChannelHook 写入摘要）。

- [x] 取消功能（token / registerProcess / cancelled）在 runCell 重构中有意移除。
  - 说明：原实现为早期 AI 辅助添加，当前规划暂不需要；恢复时可参考 git 历史中 RunContext 闭包版 token 与 RustExecutor.registerProcess。

## Java 运行核心（2026-12-07）

首期仅落地执行能力（单文件源码启动），以下为遗留项：

- [ ] `javac` + `java` 两步执行模式。
  - 现状：当前使用 JDK 11+ 单文件源码启动（`java MdBabelMain.java`），编译与运行在同一进程，无独立编译步。
  - 说明：两步模式与单文件源码启动并存，供用户选择；「最低要求 JDK 11+」仅针对单文件模式。

- [ ] `JavaMainHook`：main 自动包裹，对齐 `RustMainHook` 体验。
  - 转义口沿用同一参数名 `md-babel.main=false`，避免各语言各起一名。
  - 约束（JEP 330）：`java X.java` 执行的是源文件**第一个顶层类**，且该类**必须**含 `public static void main(String[])`；不是跳过无 main 的类去找下一个。因此包裹生成的类必须位于文件第一位且含 main。

- [ ] 解析代码块类名，动态命名临时文件。
  - 现状：临时文件固定命名为 `MdBabelMain.java`，约定代码块中 `MdBabelMain` 为第一个类且含 main，不做校验/改写。
  - 说明：源码模式豁免 public 类名与文件名匹配，单个任意类名 + main 也能运行；但多类且第一个类无 main 时启动失败（错误经 stderr 可见，不会静默）。

- [ ] 未安装 JDK 时的报错可读性。
  - 现状：execFile 报 `Error: spawn java ENOENT`，可用但不友好。
  - 方案：给出「请确认 java 在 PATH 中（java -version 验证）」类提示。

- 说明：当前 10 秒超时覆盖「编译 + 运行 + JVM 冷启动」总时长，与 Rust「编译不限时、运行 10 秒」语义不同。

## 录屏

- [ ] README 录屏：点击 `▶ Run rust`，在 Output 面板查看 stdout/stderr。
- [ ] README 录屏：`write-back=true` 首次写回结果，再次运行时替换旧输出块。
- [ ] README 录屏：`capture-output=false` 写回空输出块。
- [ ] README 录屏：编译失败时自动打开 Output 面板显示错误。
- [ ] README 录屏：未支持语言代码块不显示 Run 按钮。


## 运行会话上下文（RunContext）

- [x] 引入贯穿"输入→执行→输出"的单一会话上下文，承载运行期横切状态（取消、计时、并发去重、状态展示）。
  - 动机：取消进程、防并发重复执行、计算任务用时、错误写回等 TODO 共同缺失的载体。
  - 形状：
    - `RunContext`：`key`（`document.uri + fenceLine`，并发去重）、`codeBlock`、`startedAt`、`durationMs`、`token`（CancellationToken）、`registerProcess(child)`、`cancel()`。
    - 生命周期：一次点击 = 一次 run，由命令层（composition root）创建并持有，参数传递，不做全局单例。
    - 链路：`runCodeCommand` 创建 `CancellationTokenSource + RunContext` → `executor.execute(code, options, ctx)` → `OutputHookContext` 增加 `runContext` 字段传入 hooks。
    - UI 闭环：状态栏 `× Stop` 按钮 → `source.cancel()` → executor 在 `token.onCancellationRequested` 时 kill 已注册的子进程。
  - 纪律：只放"这次 run 的横切状态"；语言专属参数（edition、venv 等）走 `LanguageOptions`，两条线分离，签名 `execute(code, options, ctx)`。
  - 时机：与"执行器接收语言专属参数"（见下）一起改，一次改完所有调用点。
  - 落地记录（2026-12-03）：已按 `execute(code, runContext)` 落地取消/计时/去重/状态栏；`LanguageOptions` 并入签名留待"执行器接收语言专属参数"项。

## 体验反馈（2026-12-03）

来源：`docs/开发手记/20261203.md`。逐条评估均成立，按用户设定分为近期与暂缓：

- [x] 默认执行快捷键（如 Cmd/Ctrl+Enter）。
  - 现状：`md-babel.runCode` 只能点击 CodeLens 触发，命令签名依赖 CodeLens 传入 `languageId + fenceLine`。
  - 方案：`package.json` 增加 `contributes.keybindings`；同时命令层支持无参调用路径——从当前光标/选区定位包含它的代码块（复用 `parseCodeBlocks` 查找）。
  - 说明：核心改动在命令层（无参定位），键位声明本身只是一行配置。
  - 落地记录（2026-12-07）：方案经 review-bot 两轮评审定稿；实现为 keybindings（when 含自定义上下文键 `mdBabel.cursorInCodeBlock`）+ `cursorContext` 模块维护上下文键 + `findBlockAt` 光标定位 + 命令层无参路径。教学手记见 `docs/开发手记/20261207-光标感知快捷键.md`。13 项 F5 冒烟人工验收通过。

- [x] 执行前源码钩子（pre-execute hook），Rust 实现 `fn main` 自动拼接。
  - 动机：每个代码块手写 `fn main() {}` 反直觉，org-mode 无此负担。
  - 方案：与 `outputHooks` 对称新增源码变换钩子链（通用 hooks + 语言 hooks）；Rust 规则：代码已含 `fn main` 则原样执行，否则包一层 `fn main() { ... }`（Rust 允许嵌套 `fn`/`use`，多数场景可行）。
  - 边界：顶层外层属性（`#![...]`、`#![allow]` 等）不能出现在 `fn` 内，拼接前需提取或降级为不拼接。
  - 逃逸口：提供参数（如 `md-babel.main=false`，命名待定）关闭拼接。

- [ ] 简化输出围栏。
  - 现状：```` ```md-babel-output md-babel.outputOn=2026-12-03T08:00:00.000Z ```` 名称、键名、时间格式都过长。
  - 方案：短语言名 + 纯数字时间戳，例如 ```` ```md-out ts=1733220000 ````。
  - 约束：新围栏前缀必须保持唯一可识别（`WriteBackHook.findOutputBlockRange` 靠 `startsWith` 匹配），且不得进入 `supportedLanguages`（避免输出块自己渲染 Run 按钮）。

- [ ] 优化报错展示（与"后续功能"的错误写回、错误分离两项联动，不重复展开）。
  - 现状：非零退出码仅强制弹出 Output 面板，无写回、无编译/运行错误区分。

- [ ] 快捷插入受支持语言的代码块（暂缓）。
  - 方案：Markdown 补全（CompletionItemProvider，输入 `md-babel` 触发）或编辑器 snippet。

- [ ] 代码提示与校验（长期，暂缓）。
  - 评估：需要为临时文件挂 rust-analyzer 虚拟文档代理（类似 Jupyter kernel 与 LSP 的桥接），工程量大，单独排期。

## 架构演进

- [ ] 语言专属参数解析。
  - 目标：通用 parser 只负责解析 `md-babel.*` 键值对，不理解参数语义。
  - 方案：每种语言在 `src/languages/<language>/` 下定义自己的 options schema，并把 raw options 转成强类型参数。
  - 示例：
    - Rust：`md-babel.edition=2021`、`md-babel.profile=release`
    - Python：`md-babel.venv=.venv`、`md-babel.python-path=python3`
  - 说明：`write-back`、`output-format`、`capture-output` 等全局行为仍由通用层处理。

- [ ] 文档级默认配置（对应 org-mode buffer 级 `header-args`）。
  - 动机：在文档开头声明一次配置，作用于全文代码块，避免逐块重复写 `md-babel.*` 参数。
  - 载体：优先考虑 YAML front-matter（`---` 块，Markdown 原生惯例，GitHub 等渲染器会隐藏）；若不想引入 YAML 解析依赖，可退化为 front-matter 内的 `md-babel.key=value` 简单键值行。
  - 优先级语义（从低到高）：VS Code 全局设置（当前尚不存在，预留）< 文档头默认 < 块围栏参数，块级胜出。
  - 语言作用域：支持 `md-babel.rust.*` 之类的语言前缀键（对应 org 的 `header-args:rust`），与语言专属参数解析联动。
  - 实现位置：`parseCodeBlocks` 预扫描文档头得到 raw 默认值，与块级 raw options 合并（`{...docDefaults, ...blockRaw}`）后再走 `parseCodeBlockOptions`；纯解析层改动，executor 与 hooks 无感知。
  - 边界：文档头扫描不得产出可执行代码块（front-matter 天然不在 `supportedLanguages` 内）；front-matter 不存在时行为完全退回现状。

- [ ] 语言专属输出钩子。
  - 目标：在全局输出钩子基础上，允许每种语言追加或覆盖自己的 hooks。
  - 方案：`CodeLanguage` 增加可选的 `outputHooks`，缺省使用全局钩子链。
  - 组合方式：
    1. 全局 hooks 提供通用行为，例如 Output 面板展示、stdout 写回。
    2. 语言 hooks 处理语言差异，例如 rustc 错误转换、Python traceback 格式化。
    3. 执行时按“全局 hooks + 语言 hooks”的顺序调用，或由语言提供组合器决定顺序。
  - 约束：避免每种语言重复实现 WriteBackHook、OutputChannelHook 等通用能力。

- [ ] 语言内容统一收敛到 `languages` 目录。
  - 目标：与具体语言相关的解析、参数、执行器、hooks 和配置都放在 `src/languages/<language>/`。
  - 建议结构：
    ```text
    src/languages/
    ├── codeLanguage.ts
    ├── createCodeLanguages.ts
    ├── rust/
    │   ├── rustLanguage.ts
    │   ├── rustExecutor.ts
    │   ├── rustOptions.ts
    │   └── outputHooks/
    └── python/
        ├── pythonLanguage.ts
        ├── pythonExecutor.ts
        ├── pythonOptions.ts
        └── outputHooks/
    ```
  - 说明：`src/executors/rust/` 后续可迁移到 `src/languages/rust/`，保持语言相关实现内聚。

- [ ] 执行器接收语言专属参数。
  - 目标：`CodeExecutor` 不再只接收源码，而是接收 `code + languageOptions`。
  - 方案：`execute(code: string, options: LanguageOptions): Promise<ExecutionResult>`。
  - 说明：LanguageOptions 需要区分全局 options 和语言专属 options，避免类型污染。

## 后续功能

- [ ] 支持编译错误和运行错误写回文档。
  - 现状：仅 stdout 会写回 `md-babel-output`，错误只显示在 Output 面板。
  - 建议方案：为错误结果提供独立的输出围栏或状态标记，例如 `md-babel-error`，避免把 stderr 混入正常输出。

- [ ] 支持代码块传参并捕获返回结果。
  - 现状：执行器只接收源码，不接收用户参数；返回结果通过 stdout/exit code 体现。
  - 可选方案：
    1. `md-babel.argv-json=["1","2"]`：把 JSON 数组解析为子进程 argv。
    2. `md-babel.env-json={"KEY":"value"}`：把 JSON 对象注入子进程环境变量。
    3. `md-babel.stdin=text`：向子进程 stdin 写入内容。
  - 返回结果：stdout 已可写回文档；后续可增加 `exit-code`、`stderr` 的结构化写回。

- [ ] 优化错误输出展示，将 rustc 编译错误和运行时 stderr 分开显示。
- [ ] 支持通过配置选择 `rustc` 或 `cargo` 执行方式。
- [ ] 支持更多语言的 `CodeExecutor` 策略接口。
- [ ] 完善单元测试和集成测试。
