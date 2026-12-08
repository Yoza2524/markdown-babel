# md-babel 项目说明与索引（Context）

> 本文件是项目的简要说明与文档索引，供人与 agent 快速建立上下文。
> 文末「维护规则」定义了本文件何时必须更新——这是防止本文件过时的锚点。
> 最后同步：2026-12-08。

## 1. 项目是什么

md-babel 是一个文学性编程（Literate Programming）VS Code 扩展：在 Markdown 代码块上方渲染运行入口（CodeLens `▶ Run Cell`，或 Cmd/Ctrl+Enter 运行光标所在代码块），执行代码块并在 Output 面板展示结果、可选写回文档——对标 org-mode babel，同时保持 `.md` 纯文本对 Git 友好。

现状：支持 Rust（`rustc` 编译运行 + `fn main` 自动拼接）与 Java（`//DEPS` + jbang 智能分流 / JEP 330 单文件源码启动 + `MdBabelMain` 固定类名约定）双语言；0.1.0 vsix 已发布（仓库根 `md-babel-0.1.0.vsix`）。运行环境要求：`rustc` 在 PATH；Java 需 JDK 11+（`//DEPS` 路径另需 jbang）。

## 2. 架构速览

运行管线（一次点击 = 一次 run）：

```text
CodeLens / cursorContext（快捷键 + 光标定位）
  → runCodeCommand
  → RunContext（贯穿输入→执行→输出的会话上下文：计时；code 可被 pre-run hook 改写。并发去重/取消曾落地后于 runCell 重构移除，见 docs/archive/）
  → applyPreRunHooks（源码变换钩子链，如 RustMainHook 自动拼接 fn main）
  → executeCode → language.executor.execute(code)（子进程）
  → postRunHooks（OutputChannelHook 面板摘要 → OpenChannelHook 弹出 → WriteBackHooks 写回文档）
```

关键模块：

- `src/languages/`：`codeLanguage.ts`（`CodeLanguage` 接口）、`codeExecutor.ts`（`CodeExecutor` / `ExecutionResult` 接口）、`codeLanguages.ts`（`LANGUAGES` 注册表 + 分发）、`common/childProcess.ts`（共享 `runProcess` / `processErrorMessage`）
- `src/languages/<lang>/`：语言三件套 language / executor / hook 内聚（`rust/` 三件套已齐；`java/` 暂缺 hook，见 TODO）
- `src/runCell/`：`RunContext` 与运行编排
- `src/hooks/`：`preRunHooks`（源码变换）/ `postRunHooks`（outputHooks：面板摘要、弹出、写回）
- `src/codeDiscoverer/`：代码块解析与 CodeLens
- `src/commands/`、`src/cursorContext/`：命令层薄壳与快捷键上下文

## 3. 现行约定与不变量

**Hook 内置原则**：

- Hook 是运行模型的内部实现，不面向用户或外部扩展：不做外置配置、动态注册、公开扩展 API；composition root（`createCommands` / `activate`）不显式依赖钩子链。
- 命令层只表达运行流程中的稳定步骤（如 `applySourceHooks(runContext)`）；具体包含哪些钩子由内部模块的默认数组维护，新增 hook 直接修改数组。
- 触发重议条件：仅当出现真实需求（用户配置、测试替换、按配置启用）时，才重新考虑暴露为依赖。
- 设计立场：依赖注入服务于可测试性与明确边界，不为架构对称而过度设计。

**错误与输出**：

- 失败信息方向上统一收敛到 `ExecutionResult.babelerrs`（string[]），命令链路不依赖未捕获异常：runCell 入口守卫编辑器（editor 显式传入 `RunContext` 构造器），catch 兜底构造/追加 babelerrs 后补跑 postRunHooks（双层防护不再抛出）。babelerrs 形状（见 `common/childProcess.ts` 的 `processErrorMessage`）：killed → `["[md-babel] 运行超时"]`（command 为 jbang 时追加一条缓存提示，共两条）；ENOENT → 未找到提示；其他字符串 errno → 启动失败（errno）；数字退出码 → 失败（退出码 N）。诊断全文只活在 `stderr`，babelerrs 不与 stderr 重叠。面板是否弹出由 `OpenChannelHook` 决定（仅 `write-back=false` 时弹出；写回开启时失败不弹，stderr 全文手动打开面板查看）。
- 写回输出模型（单个 `WriteBackHook` 统一组装，一次扫描、一次 applyEdit）：`write-back` 开启时代码块下方**固定有一个 `mdb-out` 块**——失败=babelerrs 摘要（`join("\n")`），成功=stdout（末尾空行不保留，围栏块内无法干净表达末尾空行；空 stdout 保留空块）；输出区域自代码块闭围栏下一行起整段替换。写回不变量：围栏前缀 `startsWith` 唯一可识别（与支持语言无冲突）；输出块不得进入 `supportedLanguages`（否则输出块会自己渲染 Run 按钮）。失败**不自动弹面板**（摘要已落文档，stderr 全文手动打开面板查看）；`write-back=false` 时面板是唯一输出面，仍自动弹出。

**语言接入模式**：镜像三件套 `<lang>Language` / `<lang>Executor` / `<lang>Hook` 于 `src/languages/<lang>/`，在 `codeLanguages.ts` 的 `LANGUAGES` 数组注册；公共子进程能力复用 `common/childProcess.runProcess`（编译/运行阶段超时由各 executor 自定，如 Rust 编译不限时 + 运行 10s、Java 单文件 10s）。

**Java（JEP 330 + `//DEPS` 分流）约定**：`java MdBabelMain.java` 执行源文件**第一个顶层类**且该类**必须**含 `main`（不是跳过无 main 的类找下一个）；临时文件固定命名 `MdBabelMain.java`，约定块内 `MdBabelMain` 为第一个类且含 main，不做校验。块内含 `//DEPS` 时经 jbang 执行（30s，`detectDeps` 在 executor 内分流）；jbang 内部走 javac、强制 public 类名与文件名一致，`//DEPS` 路径下类名是硬约束。能力详情见 `docs/lang/java.md`，任务决策溯源见 `docs/TODO-java-jbang-deps.md`（已实施）。

**风格与流程**：代码注释与输出日志全中文；commit 用 conventional commits 前缀 + 中文描述；实质改动走 review-bot 评审/验收（方案 → 实现 → 验收），被打回时列问题与修改方案交用户决策。

**开发/调试工作流**：

- 构建：`npm run compile`（`tsc -p . && tsc-alias`）；开发用 `npm run watch`。
- 冒烟：F5 启动 Extension Development Host，在 `demo/demo.md` 人工验证 CodeLens、运行、写回、错误路径（历次落地均以 F5 冒烟清单作为人工验收）。
- 打包：`npx vsce package`（仓库根已有 `md-babel-0.1.0.vsix`）。

## 4. 文档地图（何时读什么）

| 文档 | 内容 | 何时读 |
|---|---|---|
| `AGENTS.md`（仓库根） | Agent 开场入口（多数 agent 自动加载）：指引先读本文件并遵守第 3 节现行约定，含「先方案后实现」流程门 | 冷启动最先读（早于本文件） |
| `docs/Context.md` | 本文件：项目说明与索引 | 冷启动先读 |
| `docs/TODO.md` | **活跃**待办（规划、排期、落地挂账） | 做规划/排期时 |
| `docs/next.md` | **当前任务指针**：临时工作台，仅记录「马上开始的大任务」定稿简报，平时为空；完成后简报归档 `docs/archive/` 并清空 | 开工前 / 执行中对照验收 |
| `docs/TODO-java-jbang-deps.md` | 「//DEPS + jbang 智能分流」完整简报（**已实施**，2026-12-07；含定稿决策与实测结论） | 追溯该任务决策时 |
| `docs/archive/` | 已完成/冻结条目的原文冻结归档。**如无特殊情况不用关注**，仅追溯历史决策时读 | 很少 |
| `docs/lang/rust.md` | Rust 能力与环境要求 | 了解语言能力时 |
| `docs/lang/java.md` | Java 能力与环境要求（分流规则、类约定） | 了解语言能力时 |
| `docs/reviews/` | 评审记录（历史快照，不改写） | 追溯决策时 |
| `docs/开发手记/` | 教学手记 | 了解设计过程时 |

## 5. 维护规则（防再次过时）

1. 本文件的同步触发点（出现即必须更新对应小节）：新增/移除支持语言；新增/删除 src 顶层模块；运行管线变化；新增或移除 `docs/` 下任何文档（同步第 4 节文档地图）；协作流程变化。
2. `TODO.md`：条目完成即打 `[x]` 并附落地记录；**归档窗口**：每发布一个版本或每完成一个里程碑后，把 `[x]` 与冻结/暂缓条目整体搬入 `docs/archive/TODO-<年-月>.md`。
3. 归档原文冻结不改写；归档文件说明头标注各条目来源节名与交叉引用的指向约定。
