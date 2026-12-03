import * as vscode from "vscode";
import { CodeLanguage } from "../languages/codeLanguage";
import { RunManager } from "../runManager";
import { SourceHook } from "../sourceHooks/sourceHook";
import { OutputHook } from "../outputHooks/outputHook";
import { registerHelloCommand } from "./helloCommand";
import { registerRunCodeCommand } from "./runCodeCommand";

/** 创建命令所需的运行时依赖。 */
interface CreateCommandsDependencies {
  /** 已注册的语言支持。 */
  readonly languages: Map<string, CodeLanguage>;
  /** 可渲染 Run 按钮的语言集合。 */
  readonly supportedLanguages: ReadonlySet<string>;
  /** 执行结果输出钩子链。 */
  readonly outputHooks: readonly OutputHook[];
  /** 执行前源码变换钩子链。 */
  readonly sourceHooks: readonly SourceHook[];
  /** 运行会话管理器。 */
  readonly runManager: RunManager;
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
