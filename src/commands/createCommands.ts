import * as vscode from "vscode";
import { registerHelloCommand } from "./helloCommand";
import { registerRunCodeCommand } from "./runCodeCommand";

/** 创建命令所需的运行时依赖。 */
interface CreateCommandsDependencies {
  /** 插件统一输出面板。 */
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
