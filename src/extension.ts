import * as vscode from "vscode";
import { RustCodeLensProvider } from "./rustCodeLensProvider";

/**
 * 插件激活函数。
 *
 * 类比后端：这里相当于服务启动后的初始化钩子。
 */
export function activate(context: vscode.ExtensionContext): void {
  const helloCommand = vscode.commands.registerCommand(
    "md-babel.hello",
    async () => {
      await vscode.window.showInformationMessage(
        "Markdown Babel: 插件入口已激活"
      );
    }
  );

  /**
   * MVP 第二步：CodeLens 命令先做占位实现。
   * 下一阶段会根据 lineNumber 提取代码并调用子进程。
   */
  const runRustCommand = vscode.commands.registerCommand(
    "md-babel.runRust",
    async (lineNumber: number) => {
      await vscode.window.showInformationMessage(
        `Markdown Babel: 找到 Rust 代码块，起始行为 ${lineNumber + 1}`
      );
    }
  );

  const codeLensProvider = new RustCodeLensProvider();
  const codeLensDisposable = vscode.languages.registerCodeLensProvider(
    { language: "markdown", scheme: "file" },
    codeLensProvider
  );

  context.subscriptions.push(
    helloCommand,
    runRustCommand,
    codeLensDisposable
  );
}

/**
 * 插件停用钩子。
 */
export function deactivate(): void {}
