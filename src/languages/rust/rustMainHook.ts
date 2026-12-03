import { SourceHook, SourceHookContext } from "../../sourceHooks/sourceHook";

const mainFunctionPattern = /\bfn\s+main\s*\(/;
const outerAttributePattern = /^\s*#!\[/m;

/** 为没有 fn main 的 Rust 代码块自动拼接 main 函数。 */
export class RustMainHook implements SourceHook {
  public readonly languageId = "rust";

  public transform({ code, codeBlock }: SourceHookContext): string {
    // md-babel.main=false 显式关闭拼接
    if (codeBlock.rawOptions["main"] === "false") {
      return code;
    }

    // 已有 fn main，原样执行
    if (mainFunctionPattern.test(code)) {
      return code;
    }

    // 外层属性（#![...]）只能位于 crate 顶层，包进 fn main 会编译失败
    if (outerAttributePattern.test(code)) {
      return code;
    }

    return `fn main() {\n${code}\n}\n`;
  }
}
