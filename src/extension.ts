import * as vscode from "vscode";
import { RustCodeLensProvider } from "./rustCodeLensProvider";
import { extractRustCodeBlock } from "./rustCodeParser";
import { CodeExecutor } from "./executors/codeExecutor";
import { RustExecutor } from "./executors/rust/rustExecutor";

/**
 * 插件激活函数。
 *
 * 类比后端：这里相当于服务启动后的初始化钩子。
 */
export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("Markdown Babel");

  /**
   * 执行器注册表。
   *
   * 后端类比：接口实现的多态分发表。
   * 后续新增语言时，只需要创建新的 CodeExecutor 并注册进来。
   */
  const executors = new Map<string, CodeExecutor>();
  const rustExecutor = new RustExecutor(outputChannel);
  executors.set(rustExecutor.languageId, rustExecutor);

  const helloCommand = vscode.commands.registerCommand(
    "md-babel.hello",
    async () => {
      await vscode.window.showInformationMessage(
        "Markdown Babel: 插件入口已激活"
      );
    }
  );

  const runRustCommand = vscode.commands.registerCommand(
    "md-babel.runRust",
    async (lineNumber: number) => {
      const editor = vscode.window.activeTextEditor;
      if (editor === undefined) {
        await vscode.window.showWarningMessage("请先打开一个 Markdown 文件");
        return;
      }

      const codeBlock = extractRustCodeBlock(editor.document, lineNumber);
      if (codeBlock === undefined) {
        await vscode.window.showWarningMessage("未能解析该 Rust 代码块");
        return;
      }

      const executor = executors.get("rust");
      if (executor === undefined) {
        await vscode.window.showWarningMessage("Rust 执行器未注册");
        return;
      }

      outputChannel.show(true);
      outputChannel.appendLine(
        `[md-babel] 运行第 ${codeBlock.fenceLine + 1} 行代码块`
      );

      const result = await executor.execute(codeBlock.code);
      outputChannel.appendLine(`stdout:\n${result.stdout}`);
      outputChannel.appendLine(`stderr:\n${result.stderr}`);
      outputChannel.appendLine(`exit code: ${result.exitCode}\n`);
    }
  );

  const codeLensProvider = new RustCodeLensProvider();
  const codeLensDisposable = vscode.languages.registerCodeLensProvider(
    { language: "markdown", scheme: "file" },
    codeLensProvider
  );

  context.subscriptions.push(
    outputChannel,
    helloCommand,
    runRustCommand,
    codeLensDisposable
  );
}

/**
 * 插件停用钩子。
 */
export function deactivate(): void {}
