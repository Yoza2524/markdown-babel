import * as vscode from "vscode";
import { CodeLensProvider } from "./codeDiscoverer/codeLensProvider";
import { createCommands } from "./commands/createCommands";
import { initCodeLanguages } from "./languages/codeLanguages";
import { registerCursorContext } from "./cursorContext/cursorContext";

/** 插件入口。 */
export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("Markdown Babel");
  initCodeLanguages(outputChannel);
  const commands = createCommands({
    outputChannel,
  });

  // vscode: 注册 CodeLensProvider
  const codeLensProvider = new CodeLensProvider();
  const codeLensDisposable = vscode.languages.registerCodeLensProvider(
    { language: "markdown", scheme: "file" }, // 关注 file://xx.md
    codeLensProvider
  );

  context.subscriptions.push(
    outputChannel,
    ...commands,
    codeLensProvider,
    codeLensDisposable,
    // 维护键位 when 子句依赖的光标上下文键
    registerCursorContext()
  );
}

export function deactivate(): void {}
