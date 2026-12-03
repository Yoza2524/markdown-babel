# Rust

## 环境要求

- `rustc` 在 PATH 中可用（`rustc --version` 验证）。

## 已有功能

- `rustc --edition=2021` 编译并运行代码块，运行超时 10 秒。
- `fn main` 自动拼接：代码块不含 `fn main` 时自动包裹，直接写语句即可。
  - 不拼接的情形：代码已含 `fn main`、含 `#![...]` 外层属性、或 `md-babel.main=false` 显式关闭。
- 执行结果写回文档（`md-babel.write-back=false` 关闭），失败时弹出 Output 面板。
- 取消与并发：状态栏显示运行中的代码块数，点击可全部停止；同一代码块运行期间不重复执行；运行用时显示在 Output 面板。
