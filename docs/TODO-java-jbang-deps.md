# 下一任务待办：Java 依赖验证支持（//DEPS + jbang 智能分流）

> 状态：已实施并通过 review-bot 验收（2026-12-07：实施 + 验收 + demo 补充 + 本文档同步）。
> 本文保留为任务决策溯源（定稿决策与实测结论），实施结果见 `src/languages/java/javaExecutor.ts`、`docs/lang/java.md` 与 demo。
> 前置条件已满足：jbang 0.144.0 已安装（brew，`/opt/homebrew/bin/jbang`），实测可用。

## 背景与目标

Java 代码块的真实使用场景是「验证网上看到的包」或「验证完整类」。前者缺依赖解析，单文件源码启动无法满足。本任务引入 jbang：代码块内用 `//DEPS` 注释声明 Maven 坐标，检测到时经 jbang 执行；无 `//DEPS` 维持现有单文件路径，零回归。

## 已确认决策（不再讨论）

1. **智能分流**：块内含 `//DEPS` → `jbang` 执行（超时 30s）；不含 → 现有 `java` 单文件路径原样保留（10s，零改动）。
2. **依赖声明只做 `//DEPS`**（jbang 语法）；围栏参数 `md-babel.deps` 为未来项（与 `//DEPS` 合并去重），记 TODO。
3. **引擎切换机制**：未来通过 md 文件头（front-matter）参数切换 Java 加载方式（jbang / plain / 未来 maven），记 TODO，与「文档级默认配置」「执行器接收语言专属参数」两条既有规划联动；本期不做。
4. **超时固定 30s**（用户口径「写到 30s，后续再改」），参数化记 TODO。
5. **多类形态**：单块内多类已够用（第一个类含 main 即可）；跨块复用（noweb）与项目挂载（持久项目）记 TODO 暂不立项。
6. 评审定稿：分流逻辑放 **executor 内**（不改 hook 链、不改 `execute(code)` 签名）；`//DEPS` 检测实现为具名导出函数（如 `detectDeps(code): boolean`），便于单测与未来上移到 `execute(code, options)`。

## 实施计划

### 1. 修改 `src/languages/java/javaExecutor.ts`（唯一代码改动）

- 新增具名导出函数 `detectDeps(code: string): boolean`：按行正则 `^\s*//DEPS\s+\S`（multiline 标志）检测。
- `execute()` 内：`detectDeps(code)` 为真 → `runProcess("jbang", [sourcePath], { timeoutMs: 30_000 })`；为假 → 现有 `runProcess("java", [sourcePath], { timeoutMs: 10_000 })` **原样保留**。
- Output 日志标明所选路径，中文，风格对齐现有 `[md-babel] ...`（如：检测到 //DEPS 时「[md-babel] 检测到 //DEPS，经 jbang 执行（超时 30s）」）。
- 临时文件仍命名 `MdBabelMain.java`（实测 jbang 兼容，见下）。

### 2. 修改 `docs/TODO.md`「Java 运行核心（2026-12-07）」节，新增 6 条待办

1. 围栏参数 `md-babel.deps=坐标列表`，与 `//DEPS` 合并去重。
2. md 文件头（front-matter）参数切换 Java 加载方式（jbang / plain / 未来 maven），联动「文档级默认配置」「执行器接收语言专属参数」两条既有规划。
3. 跨块复用（noweb 式块拼接）与项目挂载模式（持久项目，org-mode `:tangle` 思路）。
4. jbang 未安装时 ENOENT 报错可读性（提示安装方式；现状 babelerrs 为 `Error: spawn jbang ENOENT`，可见但难读）。
5. jbang 路径 30s 超时参数化（联动条目 2）。
6. jbang 路径超时的「重试可利用缓存」提示语——归入既有「错误统一收敛到 babelerrs」条目一起做，避免字符串匹配散落。

### 3. 已知限制（记一句注释/TODO 即可，本期接受）

- 字符串字面量或块注释中含 `//DEPS` 会误触发 jbang 路径——后果仅是走了 jbang（结果仍正确，但更慢），一期接受。

## 已完成实测（2026-12-07，jbang 0.144.0 + JDK 11.0.25，无需重测）

| 项 | 结果 |
|---|---|
| 无依赖 `MdBabelMain.java` 经 jbang | ✅ 正常运行；jbang 使用 PATH 的 JDK 11.0.25 |
| stderr 噪音 | 轻：无依赖 1 行（`[jbang] Building jar ...`），带依赖 4 行（Resolving dependencies 进度）。**不需要 `--quiet`**，口径：保持现状 |
| `//DEPS gson:2.10.1` 首拉 | ✅ 7s 完成（30s 超时够用；国内网络慢时首次可能超，属预期，重试走缓存） |
| 二次运行 | ✅ 1s，缓存命中 |
| ⚠️ **类名匹配差异（重要）** | jbang 内部走 javac，**强制 public 类名与文件名一致**（报「类 Foo 是公共的, 应在名为 Foo.java 的文件中声明」），不享受 JEP 330 源码启动器的豁免。即：plain 路径下任意类名能跑，**jbang 路径下类必须叫 `MdBabelMain`**。→ 既有 TODO「解析类名动态命名临时文件」在 jbang 路径下是硬约束，实施本任务时在该条目补一句说明 |

剩余实测项（实施时验证，见验收标准）：

- [ ] `//DEPS` 正则对多条累加的行为（jbang 规范：多条 //DEPS 累加；分流只判断「有无」，与累加正交）
- [ ] 无 TTY 下 jbang 不挂死（execFile 非交互环境；JAVA_HOME 缺失时 jbang 可能提示下载 JDK，确认超时兜底而非永久阻塞）
- [ ] **超时后进程树完整性**：`execFile` 超时只 kill 直接子进程，jbang 派生的 JVM 可能成为孤儿继续占用。验收标准 4 须包含「超时后无残留 java/jbang 进程」（`ps` 检查）；若确认有残留，在 TODO 记「进程树 kill / registerProcess」（关联既有取消功能条目），不阻塞本期

## 明确不做（越界即错）

- ❌ 围栏参数 `md-babel.deps`、front-matter 引擎切换、Maven 路径、跨块复用、项目挂载
- ❌ JavaMainHook、类名解析/校验/改写、超时参数化（固定 30s）
- ❌ demo 改动、`docs/lang/java.md` 新建、stderr 噪音处理、超时提示语实现（均只记 TODO；其中 demo 与 java.md 后经用户要求另行放宽，见头部状态行）
- ❌ 动 `codeExecutor.ts` / `codeLanguage.ts` 接口签名、RunContext、hook 链、package.json

## 验收标准

1. 无 `//DEPS` 块：走原单文件路径（10s 超时），行为零回归
2. `//DEPS` + 可用依赖（gson 实测 7s 首拉）：解析+运行成功，stdout 正常
3. 坏坐标块：依赖解析失败报错可见（非零退出码/stderr/babelerrs），不静默
4. `//DEPS` + 死循环：30s 终止报「运行超时」，**且 `ps` 确认无残留 java/jbang 进程**
5. Rust 与 Java 原路径无回归、`npm run compile` 通过、临时目录清理（每次 tmpDelta=0）
6. 除 `docs/TODO.md` 新增条目外，demo 与文档不动（`docs/lang/java.md` 不新建）
7. 日志正确标明所选路径

## Agent 工作导引

**项目结构速读**（2 分钟）：

- 接口：`src/languages/codeExecutor.ts`（`CodeExecutor.execute(code) → ExecutionResult{exitCode, stdout, stderr, babelerrs[]}`）、`src/languages/codeLanguage.ts`
- 注册：`src/languages/codeLanguages.ts` 的 `LANGUAGES` 数组（已含 RustLanguage、JavaLanguage，**无需改**）
- 共享子进程包装：`src/languages/common/childProcess.ts` 的 `runProcess(command, args, {timeoutMs})`——超时 kill 时 babelerrs=`["[md-babel] 运行超时"]`；ENOENT 时 babelerrs=`String(error)`
- 唯一改动文件：`src/languages/java/javaExecutor.ts`（现约 40 行，结构：`MAIN_CLASS_NAME` 常量 + `JavaExecutor.execute()`，mkdtemp → 写文件 → runProcess → finally 清理）
- 风格约定：代码注释与日志全中文；`npm run compile` = `tsc -p . && tsc-alias`

**自测方法（无需启动 VSCode）**：

编译产物不依赖 vscode 运行时（类型导入被 tsc 擦除），可直接用 node 驱动。参考脚本骨架（`outputChannel` 传桩对象）：

```js
const { JavaExecutor } = require("<仓库>/out/languages/java/javaExecutor");
const os = require("os"), fs = require("fs");
const tmpCount = () => fs.readdirSync(os.tmpdir()).filter(f => f.startsWith("md-babel-")).length;
// 用例：无 //DEPS 块 / gson 块 / 坏坐标块 / //DEPS+死循环（30s）
// 每个用例记录 exitCode/stdout/stderr 首行/babelerrs/耗时/tmpDelta
// 死循环用例后追加：ps aux | grep -E "java|jbang" 检查残留（排除本脚本自身）
```

**流程约定**：改完输出 diff 摘要并逐条对照验收标准，然后调用 review-bot 子代理验收（传需求简报 + diff 摘要）；被打回则列出问题与修改方案交用户决策。

## 参考

- 方案评审与定稿记录：review-bot 2026-12-07 两轮（分流位置、超时兜底、TODO 补项、勘误均已吸收）
- jbang 语法：`//DEPS <groupId>:<artifactId>:<version>`，多条累加；官方文档 https://www.jbang.dev
- 既有关联规划：`docs/TODO.md`「架构演进」节（文档级默认配置、执行器接收语言专属参数）、「体验反馈」节（错误统一收敛）
