import * as vscode from "vscode";
import { CodeLensProvider } from "./codeDiscoverer/codeLensProvider";
import { createCommands } from "./commands/createCommands";
import { initCodeLanguages } from "./languages/codeLanguages";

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
    codeLensDisposable
  );
}

export function deactivate(): void {}
