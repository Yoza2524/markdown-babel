# NEXT（当前任务指针）

> 定位：临时工作台指针，**平时为空**。仅当要开始一个较大更新时，把「马上开始的任务」及其定稿简报写在这里；任务落地后简报**归档至 `docs/archive/`**（沿用归档窗口惯例），TODO.md 对应条目按其自身规则打勾附落地记录，然后清空本文件回到占位说明。
> 与 TODO.md 的关系：TODO.md 是长期待办全集，本文件只是「下一次动手做什么」的指针，不承载长期条目，完成后不回写。

---

## 当前任务：「文件头全文配置 + rustc/cargo 引擎切换」（2026-12-08 挂入）

**状态**：方案已过 review-bot 复审（三个决策点已定死），待执行。拆分为 A → B 两个任务，均为已通过复审方案的子集，无需重新送审。

**对应 `docs/TODO.md` 条目**：
- 架构演进 ·「文档级默认配置」（任务 A 主要落点）
- 架构演进 ·「执行器接收语言专属参数」（任务 B 落点，附取舍说明）
- 后续功能 ·「支持通过配置选择 rustc 或 cargo 执行方式」（任务 B 主要落点）
- 后续功能 ·「语言专属参数解析」（部分对齐：rustOptions.ts 为首个消费者）

**需求一句话**：文件头 YAML front-matter 支持全文级配置，优先级 **单块围栏参数 > 文件头 front-matter > 内置默认**；首个消费者是 Rust 块执行引擎切换（rustc / cargo）。

### 用法示例

```markdown
---
md-babel.rust.engine: cargo
md-babel.rust.main: false      # 文档头也可关闭 main 拼接（org header-args:rust 语义）
md-babel.write-back: false     # 通用参数同样支持文档级默认
---

```rust
let x = 40;                    ← 全文默认走 cargo
```

```rust md-babel.rust.engine=rustc
println!("hi");                ← 块级覆盖，走 rustc
```
```

键写法等价：`md-babel.rust.engine: cargo`（嵌套/带前缀）、`"md-babel.rust.engine": cargo`（顶层平铺带引号）、块级 `md-babel.engine=rustc`——统一剥离 `md-babel.` 与 `<lang>.` 两级前缀后同名覆盖。

### 总体设计决策（两任务共用，复审已定死）

| 决策点 | 结论 |
|---|---|
| 载体 | 标准 YAML front-matter（js-yaml@4 `load`）；闭合判定 trim 后整行 `---`/`...`；flatten 仅接受 string/number/boolean 叶子；解析失败/不闭合 → 空配置完全退回现状 |
| 合并点 | **运行时 blockAssembly 注入**：`blockAssembly(block, document)` 解析 front-matter → 合并剥离 → 生成新 CodeBlock 交给 RunContext；CodeLens 传参 block 保持原始状态，codeBlockParser/codeBlock.ts/hooks 全部不动（理由：codeLensProvider 每次按键重跑 parseCodeBlocks，解析层合并会让 js-yaml 进热路径，cursorContext 按 version 缓存会固化合并结果） |
| 键归一契约 | `parseFrontMatter` 输出即剥 `md-babel.` 前缀（裸键 `rust.engine` / `write-back`），与块围栏 rawOptions 同构；`stripLanguagePrefix` 再统一剥 `<lang>.` 前缀，两侧同构后合并（漏掉 md-babel. 这一级会导致任务 B 验收连锁失败） |
| 前缀剥离口径 | 文档头与块围栏键统一剥离；`md-babel.rust.main=false` 由「失效」变「生效」，视为有意修复并文档化 |
| 未知 engine | 右下角 `showWarningMessage` 警告 + `appendLine` 日志留痕 + 回退 rustc 继续执行；不进 babelerrs/mdb-out |
| Windows | cargo 产物 `.exe` 后缀挂账 TODO，本次不验（产物路径写死 `target/debug/md-babel`） |

### 任务 A【中等】：文档级配置机制（解析/合并层）

**目标**：front-matter 全文配置 + 优先级合并落地；用现有消费者（write-back、rust main）端到端验收，不碰语言层。

**涉及文件**：

| 文件 | 动作 |
|---|---|
| `package.json` | `js-yaml@^4`（dependencies）+ `@types/js-yaml`（devDependencies） |
| `src/codeDiscoverer/frontMatter.ts` | 新增：`parseFrontMatter`（含键归一）、`stripLanguagePrefix`、合并工具 |
| `src/runCell/runCell.ts` | `blockAssembly(block, document)` 运行时合并，产出新 CodeBlock |
| 其余 | **全部不动**：codeBlockParser / codeBlock / codeLensProvider / 全部 hooks / 全部语言层 |

**验收标准**：

1. `npm run compile` 零错误；
2. 无 front-matter 且块围栏不含语言前缀键时行为与现状完全一致；
3. 文档头 `md-babel.write-back: false` → 全文 mdb-out 消失，块级 `md-babel.write-back=true` 可覆盖；
4. 文档头 `md-babel.rust.main: false` → 块不再自动拼接 fn main（语言前缀键传导到 hook 层）；
5. 块级覆盖文档头（`md-babel.rust.main=false` 覆盖文档头 true）；
6. F5 冒烟通过；demo 示例可延后到任务 B 一起补。

### 任务 B【中等】：rustc/cargo 引擎切换（执行层）

**目标**：Rust 块执行引擎可配置；依赖任务 A 的剥离+合并链路（engine 键经合并进 rawOptions）。

**涉及文件**：

| 文件 | 动作 |
|---|---|
| `src/languages/codeExecutor.ts` | 新增 `LanguageOptions { readonly raw }`，`execute(code, options)` |
| `src/languages/codeLanguages.ts` / `src/runCell/runContext.ts` | 透传 options |
| `src/languages/rust/rustOptions.ts` | 新增：`parseRustOptions(raw)` → `{ engine: "rustc"\|"cargo", invalidEngine?: string }` |
| `src/languages/rust/rustExecutor.ts` | engine 分流：rustc 现状不动；cargo = mkdtemp + Cargo.toml(name=md-babel, edition=2021) + src/main.rs + `cargo build`（不限时对齐 rustc，Compiling/Finished 仅 appendLine 留痕不进运行段 stderr）+ 运行 `target/debug/md-babel`（10s）；未知 engine → 警告 + 日志 + 回退 rustc |
| `src/languages/java/javaExecutor.ts` | 签名同步加 options，暂不消费 |
| `docs/lang/rust.md` | engine 用法 + `md-babel.rust.main` 前缀写法生效说明；键名示例统一完整围栏形式 |
| `docs/Context.md` | §2 管线加 front-matter/blockAssembly 环节与 `execute(code, options)` 签名；§3 约定补文档级配置合并约定；§5 维护规则触发点 |
| `docs/TODO.md` | 三条打勾附落地记录：①「文档级默认配置」须注明合并点从原设想 parseCodeBlocks 预扫描改为运行时 blockAssembly 及理由；②LanguageOptions 采用单一 raw dict 与原「区分全局/语言专属」设想的取舍说明；③新增 Windows .exe 后缀挂账条目 |
| `demo/demo.md` | 补 cargo 示例（冒烟用） |

**验收标准**：

1. `npm run compile` 零错误；
2. 文档头 `md-babel.rust.engine: cargo` → cargo 临时项目 build+run，stdout 写回 mdb-out；
3. 块级覆盖文档头（`md-babel.rust.engine=rustc` 与 `md-babel.engine=rustc` 等价）；
4. 未知 engine → 右下角警告 + 日志留痕 + 回退 rustc 继续执行；
5. 无配置时 rustc 路径行为与现状一致；
6. F5 冒烟含 cargo 示例通过。（Windows .exe 后缀挂账，本次不验）

### 完成时的收尾（归档指引）

1. TODO.md 对应条目按 Context.md §5 规则打勾并附落地记录（含复审要求的合并点偏差说明、LanguageOptions 取舍说明、Windows 挂账条目）；
2. 本文件简报原文**归档至 `docs/archive/`**（并入当前归档窗口的 `TODO-<年-月>.md`，或按 `TODO-java-jbang-deps.md` 先例单独冻结为简报文档）；
3. next.md 清空，仅保留头部占位说明。
