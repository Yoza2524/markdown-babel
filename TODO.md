# Markdown Babel TODO

## 待修复

- [ ] 修复 `RustCodeLensProvider` 中 `onDidChangeTextDocument` 监听器的生命周期管理问题。
  - 现状：监听器未保存返回的 `Disposable`，也未加入 `context.subscriptions`。
  - 影响：插件重载/停用后可能残留事件监听器，导致重复触发或内存泄漏。
  - 建议方案：让 `RustCodeLensProvider` 实现 `vscode.Disposable`，在 `dispose()` 中释放文档监听器和 `EventEmitter`，并将 provider 加入 `context.subscriptions`。

- [ ] 清理 Rust 执行产生的临时目录。
  - 现状：每次执行都会在系统临时目录创建 `md-babel-*` 目录，执行后不删除。
  - 影响：长期使用会积累临时源码和二进制文件。
  - 建议方案：编译运行结束后使用 `finally` 删除目录；同时要评估删除失败时的日志处理。

- [ ] 支持取消正在运行的 Rust 进程。
  - 现状：仅有 10 秒超时，没有用户主动取消入口。
  - 影响：死循环程序最多运行 10 秒，用户无法立即停止。
  - 建议方案：引入 `ChildProcess` 句柄和 `CancellationToken` 或状态栏取消按钮。

- [ ] 防止同一代码块并发重复执行。
  - 现状：可以连续点击 Run，多次编译运行。
  - 影响：同一块可能产生多个子进程，输出交错。
  - 建议方案：按 `document.uri + fenceLine` 维护运行中状态，或全局单任务队列。

## 后续功能

- [ ] 优化错误输出展示，将 rustc 编译错误和运行时 stderr 分开显示。
- [ ] 支持通过配置选择 `rustc` 或 `cargo` 执行方式。
- [ ] 支持结果可选写回 Markdown。
- [ ] 支持更多语言的 `CodeExecutor` 策略接口。
- [ ] 完善单元测试和集成测试。
