# Markdown Babel TODO

## 待修复

- [ ] 修复 `RustCodeLensProvider` 中 `onDidChangeTextDocument` 监听器的生命周期管理问题。
  - 现状：监听器未保存返回的 `Disposable`，也未加入 `context.subscriptions`。
  - 影响：插件重载/停用后可能残留事件监听器，导致重复触发或内存泄漏。
  - 建议方案：让 `RustCodeLensProvider` 实现 `vscode.Disposable`，在 `dispose()` 中释放文档监听器和 `EventEmitter`，并将 provider 加入 `context.subscriptions`。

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
- [ ] 支持结果可选写回 Markdown。
- [ ] 支持更多语言的 `CodeExecutor` 策略接口。
- [ ] 完善单元测试和集成测试。
