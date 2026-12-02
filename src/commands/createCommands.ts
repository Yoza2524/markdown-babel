import * as vscode from "vscode";
import { CodeLanguage } from "../languages/codeLanguage";
import { OutputHook } from "../outputHooks/outputHook";
import { registerHelloCommand } from "./helloCommand";
import { registerRunCodeCommand } from "./runCodeCommand";

interface CreateCommandsDependencies {
  readonly languages: Map<string, CodeLanguage>;
  readonly supportedLanguages: ReadonlySet<string>;
  readonly outputHooks: readonly OutputHook[];
  readonly outputChannel: vscode.OutputChannel;
}

/** 创建插件命令。 */
export function createCommands(
  dependencies: CreateCommandsDependencies
): vscode.Disposable[] {
  return [
    registerHelloCommand(),
    registerRunCodeCommand(dependencies),
  ];
}
