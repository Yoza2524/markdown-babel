# Markdown Babel TODO

> 已完成与冻结条目已归档至 `docs/archive/TODO-2026-12.md`（原文冻结）；如无特殊情况不用关注归档，各文档职责见 `docs/Context.md` 文档地图。

## 输出模型重构（第一步模型框架已落地 2026-12-08；第二步 Rust 尾表达式求值待启动）

用户定稿的代码块输出模型：`write-back` 未关闭时，每次运行后文档结构恒为——

- ```` ```mdb-result ts=<秒级时间戳> ````：**必有块**。成功=空块（二期做 Rust 尾表达式求值后填充）；失败=babelerrs 摘要，内容即 `babelerrs.join("\n")`（经评审确认无数据缺口：processErrorMessage 四分支产出即摘要，退出码分支文案已含退出码与面板指引，无需附加行）。
- ```` ```mdb-print ts=<秒级时间戳> ````：**可选打印块**（stdout）。stdout 为空（trim 后）或 `md-babel.print=false` 时不出现，且已存在的 print 块被移除——文档永远反映最近一次运行。
- 块顺序恒为 result 在前（紧跟代码块）、print 在后；区域从 `endLine+2` 起整段替换（收集「空行 | result 块 | print 块」，遇第一个其他非空行停止）。

定稿决策：空结果=空块；报错写摘要不写 stderr 全文；两步实施——第一步模型框架，第二步 Rust 尾表达式求值（RustMainHook 变换 + 值通道分离，是全案最难点）。

评审定稿（review-bot 2026-12-08 两轮）：

- 放弃拆 Result/Print 双 hook（组装权缺口），改为**单个 WriteBackHook 统一组装**：一次扫描、一次计算期望文本、一次 applyEdit，ts 全 run 共享一个值（result 与 print 块 ts 相同）。
- `WriteBackHook.supports` 从 `writeBack && exitCode === 0` 改为 `writeBack && output 存在`（成功失败都写）。
- 失败时「写回 mdb-result 摘要块」与「弹 Output 面板」**并存互不替代**：摘要给文档读者、stderr 全文给面板；OpenChannelHook 语义不动，Context.md 第 3 节改写时保留「失败弹面板由 OpenChannelHook 决定」表述。
- 空块精确形态：围栏行 + 闭合围栏**相邻两行**（中间无空行）。
- 空行契约：替换文本块间留空行、区域尾补一个空行（保住与后续内容的分隔）；文档末尾插入不加尾空行。
- 截断边界新块去向（定稿）：替换/插入点 = 已收集区域起点，写入完整期望区域文本（result + 可选 print）；收集为空（首行即手写行）时在 `endLine+2`（手写行前）插入（含区域尾空行，旧实现不含——有意改进，对齐空行契约）。其后旧块永久失配不再清理（僵尸块），属接受行为，列入冒烟观察项。
- 内部异常兜底路径（runCell/runContext catch）的 babelerrs 为 `[md-babel] 内部异常: …` 可能含全文而非摘要，失败块**照写可接受**（该路径 F5 不可触发，不加截断逻辑）。
- 文档联动：`rust.md`/`java.md`「失败时弹出 Output 面板」描述过时需随落地更新；`demo/demo.md` **4 处**「不写回文档」预期说明过时需同步（Rust 编译错误 / Rust 超时 / Java 编译错误 / jbang 坐标错误）；`Context.md` 第 3 节写回不变量改写为「双前缀互不为前缀」表述并保留「输出块不进 supportedLanguages」不变量。

启动第一步的验收清单（F5 冒烟）：

1. 成功 rust 块 → mdb-result 空块（相邻两行）+ mdb-print 块，顺序正确，两块 ts 相同
2. 失败 rust 块 → mdb-result 块含 babelerrs 摘要（对照 demo 预期说明），print 块不出现且旧 print 块被移除；超时形态逐条对照（Rust 一条 / jbang 两条）
3. `md-babel.print=false` → 仅 result 块；已有 print 块被移除
4. stdout 仅空白字符（trim 后空）→ 无 print 块
5. 同块重复运行 → 区域整段替换不追加；空行契约成立（块间空行、区域尾空行、文档末尾插入无尾空行）
6. 僵尸块截断：代码块下方插入手写非空行后运行 → 新区域写入手写行前，旧块残留（观察确认行为如方案所述）
7. `write-back=false` → 两块全不写，失败仍弹面板
8. java 块（成功/失败）同验证；代码块位于文档末尾（endLine+2 越界）插入正常

落地记录（第一步，2026-12-08）：`mdb-out` → `mdb-print` 重命名；`mdb-result` 必有块（成功空块相邻两行 / 失败 `babelerrs.join("\n")`）+ `mdb-print` 可选打印块（trim 后空或 `md-babel.print=false` 不写且随整段替换移除）；单个 `WriteBackHook` 统一组装（区域收集遇手写行/坏块保守停止、期望文本一次 applyEdit、ts 全 run 共享）；`supports` 改为 `writeBack && output 存在`（成败都写）。文档联动完成：`Context.md` 第 3 节输出模型与双前缀不变量、`rust.md`/`java.md` 写回描述、`demo.md` 4 处预期说明 + 新增 `print=false` 示例。编译零错误；F5 冒烟按上方清单人工执行。第二步（Rust 尾表达式求值：RustMainHook 变换 + 值通道分离）待启动。

## runCell 重构遗留（2026-12-07）

- [x] 错误统一收敛到 `ExecutionResult.babelerrs`（string[]）。（2026-12-08 落地：编辑器守卫上移到 runCell 入口（editor 显式传入构造器），RunContext 构造器不再 throw；runCell catch 以 `output ??=` 兜底——保留真实结果仅追加报错，不存在才构造合成失败，补跑 postRunHooks 双层防护不再逃逸，失败统一走 babelerrs → Output 面板，`showErrorMessage` 全部移除；`processErrorMessage` 重构为四分支摘要（超时 / ENOENT / 启动 errno / 退出码）+ 最终兜底，不再含 `String(error)` 全文，与 stderr 重叠消除。内部异常 catch 分支经代码走查验证，F5 不可触发。）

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

- [x] 未安装 JDK 时的报错可读性。（2026-12-08 落地：`processErrorMessage` 统一 ENOENT 分支「命令 java 未找到，请确认已安装并在 PATH 中」；为统一泛化文案，未附 `java -version` 验证等语言专属指引。）

- 说明：当前 10 秒超时覆盖「编译 + 运行 + JVM 冷启动」总时长，与 Rust「编译不限时、运行 10 秒」语义不同。

`//DEPS` + jbang 分流落地后的遗留项：

- [ ] 围栏参数 `md-babel.deps=坐标列表`，与块内 `//DEPS` 合并去重。
- [ ] md 文件头（front-matter）参数切换 Java 加载方式（jbang / plain / 未来 maven），联动「架构演进」节的「文档级默认配置」「执行器接收语言专属参数」。
- [ ] 跨块复用（noweb 式块拼接）与项目挂载模式（持久项目，org-mode `:tangle` 思路）。
- [x] jbang 未安装时 ENOENT 报错可读性。（2026-12-08 与「未安装 JDK」同做，统一泛化文案，未附 jbang 安装方式指引。）
- [ ] jbang 路径 30s 超时参数化（联动 front-matter 引擎切换条目）。
- [x] jbang 路径超时的「重试可利用缓存」提示语。（2026-12-08 落地：超时 babelerrs 为两条 `["[md-babel] 运行超时", "[md-babel] jbang 重试可利用依赖缓存"]`。）

## 体验反馈（2026-12-03）

来源：`docs/开发手记/20261203.md`。

- [x] 简化输出围栏。（2026-12-08 落地：围栏改为 ```` ```mdb-out ts=<秒级时间戳> ````，实现于 `WriteBackHook` 的 `outputFencePrefix` / `createOutputFence`；不兼容旧格式 ```` ```md-babel-output ````，旧块视为普通文本，`demo/demo.md` 与 `docs/lang/java.md` 示例已迁移。前缀唯一可识别、不进 `supportedLanguages` 两不变量保持。）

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
  - 现状：仅 stdout 会写回 `mdb-print`，错误只显示在 Output 面板。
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
