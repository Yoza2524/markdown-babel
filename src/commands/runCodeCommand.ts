import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { parseCodeBlocks, findBlockAt } from "@/codeDiscoverer/codeBlockParser";
import { runCell } from "@/runCell/runCell";
import { RunCellDependencies } from "@/runCell/runContext";

export const runCodeCommandId = "md-babel.runCode";

/**
 * 注册运行代码块命令。
 *
 * 命令层只做注册与转发，有两个入口：
 * - CodeLens 传入代码块，直接委托 runCell；
 * - 快捷键 / 命令面板无参调用，按活动编辑器光标位置定位代码块再委托。
 */
export function registerRunCodeCommand(
  dependencies: RunCellDependencies
): vscode.Disposable {
  return vscode.commands.registerCommand(
    runCodeCommandId,
    async (block: CodeBlock | undefined) => {
      const target = block ?? locateBlockAtCursor();
      if (target === undefined) {
        return;
      }
      await runCell(dependencies, target);
    }
  );
}

/**
 * 按活动编辑器光标位置反查所属代码块；无法定位时提示并返回 undefined。
 *
 * 命令面板可绕过键位的 when 子句，这里自行守卫文件类型。
 * 未命中时必须返回 undefined 让调用方 return，避免落入 runCell 的空参守卫双重提示。
 */
function locateBlockAtCursor(): CodeBlock | undefined {
  const editor = vscode.window.activeTextEditor;
  if (editor === undefined || editor.document.languageId !== "markdown") {
    void vscode.window.showWarningMessage("请先在 Markdown 文件中定位到要执行的代码块");
    return undefined;
  }

  const block = findBlockAt(
    parseCodeBlocks(editor.document),
    editor.selection.active.line
  );
  if (block === undefined) {
    void vscode.window.showWarningMessage("光标不在受支持的代码块内");
    return undefined;
  }
  return block;
}
