import * as vscode from "vscode";
import { CodeLensProvider } from "./codeLensProvider";
import { createCommands } from "./commands/createCommands";
import { createCodeLanguages } from "./languages/createCodeLanguages";
import { createOutputHooks } from "./outputHooks/createOutputHooks";
import { RunManager } from "./runManager";
import { createSourceHooks } from "./sourceHooks/createSourceHooks";

/** 插件入口。 */
export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("Markdown Babel");
  const languages = createCodeLanguages(outputChannel);
  const supportedLanguages = new Set(languages.keys());
  const sourceHooks = createSourceHooks();
  const outputHooks = createOutputHooks();
  const runManager = new RunManager();
  const commands = createCommands({
    languages,
    supportedLanguages,
    sourceHooks,
    outputHooks,
    outputChannel,
    runManager,
  });

  const codeLensProvider = new CodeLensProvider(supportedLanguages);
  const codeLensDisposable = vscode.languages.registerCodeLensProvider(
    { language: "markdown", scheme: "file" },
    codeLensProvider
  );

  context.subscriptions.push(
    outputChannel,
    runManager,
    ...commands,
    codeLensProvider,
    codeLensDisposable
  );
}

export function deactivate(): void {}
