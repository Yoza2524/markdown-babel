# Markdown Babel TODO

> 已完成与冻结条目已归档至 `docs/archive/TODO-2026-12.md`（原文冻结）；如无特殊情况不用关注归档，各文档职责见 `docs/Context.md` 文档地图。

## 输出模型（2026-12-08 定稿落地：单块 mdb-out 必现；尾表达式求值评估后取消）

用户定稿的代码块输出模型：`write-back` 未关闭时，每次运行后代码块下方**固定有一个 ```` ```mdb-out ts=<秒级时间戳> ```` 块**——

- 失败：块内写 babelerrs 摘要（`babelerrs.join("\n")`；stderr 全文仍只进 Output 面板，不写回，失败**不自动弹面板**）。
- 成功：块内写 stdout（末尾空行剥掉，围栏块内无法干净表达末尾空行；空 stdout 保留空块）。
- `md-babel.print` 参数取消（想完全不写回用 `md-babel.write-back=false`）。
- 区域从 `endLine+2` 起整段替换（收集「空行 | mdb-out 块」，遇第一个其他非空行停止）；区域收集遇手写行截断→新区域写手写行前，其后旧块永久失配不再清理（僵尸块），属接受行为。

尾表达式求值（原规划的「第二步」）：**评估后取消**——Rust 原生 `fn main() -> Termination`（1.61+）的返回值只影响退出码（`Result` 的 Err 走 stderr），没有「把返回值送到 stdout」的原生通道；无论模拟方案（整体包裹 + stdout 标记行 / 自定义 Termination `report()` + 临时文件 env）都为学习场景引入值通道分离的复杂度，收益不成比例。评审定稿中仍然有效的机制沉淀：失败写回（babelerrs 摘要）、块必现语义、区域整段替换、空行契约、僵尸块边界，均已并入上方单块模型落地。

落地记录（2026-12-08）：双围栏（mdb-result/mdb-print）合并回单块 `mdb-out`；单个 `WriteBackHook` 统一组装（区域收集遇手写行/坏块保守停止、期望文本一次 applyEdit）；`supports` 保持 `writeBack && output 存在`（成败都写）；`CodeBlockOptions` 收敛回仅 `writeBack`。文档同步：`Context.md` 第 3 节输出模型、`rust.md`/`java.md` 写回描述、`demo.md` 4 处预期说明 + 移除 `print=false` 示例、`java.md` 示例块迁移 `mdb-out`。编译零错误；F5 冒烟按下方清单人工执行。

验收清单（F5 冒烟）：

1. 成功 rust 块 → mdb-out 块含 stdout（`println` 无尾空行）；同块重复运行 → 整段替换不追加
2. 失败 rust 块 → mdb-out 块含报错摘要（对照 demo 预期说明）；超时形态对照（Rust 一条 / jbang 两条）
3. 空 stdout 成功块（如仅 `let x = 1;`）→ 空 mdb-out 块（围栏行与闭合围栏相邻）
4. `write-back=false` → 无块，弹面板（面板是唯一输出面）；写回开启时失败**不弹面板**
5. java 块（成功/失败）同验证；代码块位于文档末尾（endLine+2 越界）插入正常
6. 僵尸块截断观察：代码块下方插入手写非空行后运行 → 新区域写入手写行前，旧块残留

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

- [ ] 优化报错展示（错误写回已于 2026-12-08 随输出模型落地；与"后续功能"的错误分离项联动，不重复展开）。
  - 现状：非零退出码时 babelerrs 摘要已写回 `mdb-out` 块，但无编译/运行错误区分（rustc/jbang 诊断全文只在面板，不自动弹出）。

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

- [x] 支持编译错误和运行错误写回文档。（2026-12-08 落地：失败时 babelerrs 摘要写回 `mdb-out` 块，与成功 stdout 共用同一必现块，不再需要独立 `md-babel-error` 围栏；stderr 全文仍只进 Output 面板。若未来想要 stderr 全文写回，另开任务。）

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
