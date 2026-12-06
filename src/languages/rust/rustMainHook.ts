import { RunContext } from "@/runCell/runContext";
import { Hook } from "@/hooks/hook";

const MAIN_FN_PATTERN = /(^|\n)\s*fn\s+main\s*\(/m;
const OUTER_ATTR_PATTERN = /^\s*#!\[/m;

/** 为没有 fn main 的 Rust 代码块自动拼接 main 函数。 */
export class RustMainHook extends Hook {
  
  supports(context: RunContext): boolean {
    return context.codeBlock.languageId === "rust";
  }

  handle(context: RunContext): void {
    const { codeBlock } = context;

     // md-babel.main=false 显式关闭
    if (codeBlock.rawOptions?.["main"] === "false") return;

    // 已有 fn main，原样执行
    if (MAIN_FN_PATTERN.test(context.code)) return;

    // 外层属性（#![...]）只能位于 crate 顶层，包进 fn main 会编译失败
    if (OUTER_ATTR_PATTERN.test(context.code)) return;

    context.code = `fn main() {\n${context.code}\n}\n`;
  }
}
