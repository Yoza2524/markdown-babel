# Markdown Babel TODO

## 待修复

- [ ] 支持取消正在运行的 Rust 进程。
  - 现状：仅有 10 秒超时，没有用户主动取消入口。
  - 影响：死循环程序最多运行 10 秒，用户无法立即停止。
  - 建议方案：引入 `ChildProcess` 句柄和 `CancellationToken` 或状态栏取消按钮。

- [ ] 防止同一代码块并发重复执行。
  - 现状：可以连续点击 Run，多次编译运行。
  - 影响：同一块可能产生多个子进程，输出交错。
  - 建议方案：按 `document.uri + fenceLine` 维护运行中状态，或全局单任务队列。

## 录屏

- [ ] README 录屏：点击 `▶ Run rust`，在 Output 面板查看 stdout/stderr。
- [ ] README 录屏：`write-back=true` 首次写回结果，再次运行时替换旧输出块。
- [ ] README 录屏：`capture-output=false` 写回空输出块。
- [ ] README 录屏：编译失败时自动打开 Output 面板显示错误。
- [ ] README 录屏：未支持语言代码块不显示 Run 按钮。

## 架构演进

- [ ] 语言专属参数解析。
  - 目标：通用 parser 只负责解析 `md-babel.*` 键值对，不理解参数语义。
  - 方案：每种语言在 `src/languages/<language>/` 下定义自己的 options schema，并把 raw options 转成强类型参数。
  - 示例：
    - Rust：`md-babel.edition=2021`、`md-babel.profile=release`
    - Python：`md-babel.venv=.venv`、`md-babel.python-path=python3`
  - 说明：`write-back`、`output-format`、`capture-output` 等全局行为仍由通用层处理。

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
