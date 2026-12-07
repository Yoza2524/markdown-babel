# Markdown Babel TODO

> 已完成与冻结条目已归档至 `docs/archive/TODO-2026-12.md`（原文冻结）；如无特殊情况不用关注归档，各文档职责见 `docs/Context.md` 文档地图。

## runCell 重构遗留（2026-12-07）

- [ ] 错误统一收敛到 `ExecutionResult.babelerrs`（string[]）。
  - 现状：`RunContext` 构造失败（无编辑器）直接 throw，且 `new RunContext` 位于 runCell 的 try 块之外，异常无人捕获；executor 报错散落在 showErrorMessage 与 babelerrs 两处。
  - 方案：所有失败路径都构造带 babelerrs 的 ExecutionResult，走统一出口（hooks / Output 面板），命令链路不依赖未捕获异常。
  - 参考：`src/languages/common/childProcess.ts` 的 `processErrorMessage` 已返回 string[]，形状可沿用。
  - 附（评审 2026-12-07）：编译失败时 errors 段的 "Command failed: rustc..." 与 stderr 段的 rustc 详细信息重叠，收敛时一并去重。

## Java 运行核心（2026-12-07）

首期落地单文件源码启动（JDK 11+，10s）；2026-12-07 追加 `//DEPS` + jbang 智能分流（块内含 `//DEPS` 经 jbang 执行、超时 30s，否则维持单文件路径零改动；分流在 `JavaExecutor` 内，`detectDeps` 具名导出）。以下为遗留项：

- [ ] `javac` + `java` 两步执行模式。
  - 现状：当前使用 JDK 11+ 单文件源码启动（`java MdBabelMain.java`），编译与运行在同一进程，无独立编译步。
  - 说明：两步模式与单文件源码启动并存，供用户选择；「最低要求 JDK 11+」仅针对单文件模式。

- [ ] `JavaMainHook`：main 自动包裹，对齐 `RustMainHook` 体验。
  - 转义口沿用同一参数名 `md-babel.main=false`，避免各语言各起一名。
  - 约束（JEP 330）：`java X.java` 执行的是源文件**第一个顶层类**，且该类**必须**含 `public static void main(String[])`；不是跳过无 main 的类去找下一个。因此包裹生成的类必须位于文件第一位且含 main。

- [ ] 解析代码块类名，动态命名临时文件。
  - 现状：临时文件固定命名为 `MdBabelMain.java`，约定代码块中 `MdBabelMain` 为第一个类且含 main，不做校验/改写。
  - 说明：源码模式豁免 public 类名与文件名匹配，单个任意类名 + main 也能运行；但多类且第一个类无 main 时启动失败（错误经 stderr 可见，不会静默）。
  - jbang 路径下为硬约束（2026-12-07 实测）：jbang 内部走 javac，强制 public 类名与文件名一致，不享受 JEP 330 豁免——即单文件路径任意类名可跑，`//DEPS` 路径类必须叫 `MdBabelMain`。

- [ ] 未安装 JDK 时的报错可读性。
  - 现状：execFile 报 `Error: spawn java ENOENT`，可用但不友好。
  - 方案：给出「请确认 java 在 PATH 中（java -version 验证）」类提示。

- 说明：当前 10 秒超时覆盖「编译 + 运行 + JVM 冷启动」总时长，与 Rust「编译不限时、运行 10 秒」语义不同。

`//DEPS` + jbang 分流落地后的遗留项：

- [ ] 围栏参数 `md-babel.deps=坐标列表`，与块内 `//DEPS` 合并去重。
- [ ] md 文件头（front-matter）参数切换 Java 加载方式（jbang / plain / 未来 maven），联动「架构演进」节的「文档级默认配置」「执行器接收语言专属参数」。
- [ ] 跨块复用（noweb 式块拼接）与项目挂载模式（持久项目，org-mode `:tangle` 思路）。
- [ ] jbang 未安装时 ENOENT 报错可读性。
  - 现状：babelerrs 为 `Error: spawn jbang ENOENT`，可见但难读。
  - 方案：提示安装方式；与上方「未安装 JDK 时的报错可读性」同做。
- [ ] jbang 路径 30s 超时参数化（联动 front-matter 引擎切换条目）。
- [ ] jbang 路径超时的「重试可利用缓存」提示语。
  - 归入上方「runCell 重构遗留」的「错误统一收敛到 babelerrs」一起做，避免字符串匹配散落。

## 体验反馈（2026-12-03）

来源：`docs/开发手记/20261203.md`。

- [ ] 简化输出围栏。
  - 现状：```` ```md-babel-output md-babel.outputOn=2026-12-03T08:00:00.000Z ```` 名称、键名、时间格式都过长。
  - 方案：短语言名 + 纯数字时间戳，例如 ```` ```md-out ts=1733220000 ````。
  - 约束：新围栏前缀必须保持唯一可识别（`WriteBackHook.findOutputBlockRange` 靠 `startsWith` 匹配），且不得进入 `supportedLanguages`（避免输出块自己渲染 Run 按钮）。

- [ ] 优化报错展示（与"后续功能"的错误写回、错误分离两项联动，不重复展开）。
  - 现状：非零退出码仅强制弹出 Output 面板，无写回、无编译/运行错误区分。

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
  - 说明：执行器已随语言内聚到 `src/languages/<language>/`（如 `src/languages/rust/rustExecutor.ts`，与 language、hook 同目录），保持语言相关实现内聚。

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
