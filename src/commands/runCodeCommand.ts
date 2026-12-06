import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { runCell } from "@/runCell/runCell";
import { RunCellDependencies } from "@/runCell/runContext";

export const runCodeCommandId = "md-babel.runCode";

/**
 * 注册运行代码块命令。
 *
 * 命令层只做注册与转发：接收 CodeLens（或命令面板）传入的代码块，
 * 运行行为全部委托给 runCell 模块。
 */
export function registerRunCodeCommand(
  dependencies: RunCellDependencies
): vscode.Disposable {
  return vscode.commands.registerCommand(
    runCodeCommandId,
    async (block: CodeBlock | undefined) => {
      await runCell(dependencies, block);
    }
  );
}
