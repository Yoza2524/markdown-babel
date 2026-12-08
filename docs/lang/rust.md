# Rust

## 环境要求

- `rustc` 在 PATH 中可用（`rustc --version` 验证）。

## 快速示例

不写 `fn main`，自动拼接，点 CodeLens 直接跑：

```rust
let x = 40;
println!("x + 2 = {}", x + 2);
```

输出只进 Output 面板、不写回文档：

```rust md-babel.write-back=false
println!("我只出现在 Output 面板");
```

完整示例（含错误路径）见 [demo/demo.md](../../demo/demo.md)。

## 已有功能

- `rustc --edition=2021` 编译并运行代码块，运行超时 10 秒。
- `fn main` 自动拼接：代码块不含 `fn main` 时自动包裹，直接写语句即可。
  - 不拼接的情形：代码已含 `fn main`、含 `#![...]` 外层属性、或 `md-babel.main=false` 显式关闭。
- 执行结果写回文档（`md-babel.write-back=false` 关闭）：`mdb-result` 结果块必有（成功空块、失败报错摘要），`mdb-print` 打印块可经 `md-babel.print=false` 关闭；失败时同时弹出 Output 面板查看 stderr 全文。
- 运行用时显示在 Output 面板。
