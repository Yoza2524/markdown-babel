import * as vscode from "vscode";
import { CodeBlock } from "../codeBlock";
import { RunContext } from "../runContext";
import { ExecutionResult } from "../languages/codeExecutor";

/** 输出钩子执行上下文。 */
export interface OutputHookContext {
  readonly editor: vscode.TextEditor;
  readonly codeBlock: CodeBlock;
  readonly result: ExecutionResult;
  readonly outputChannel: vscode.OutputChannel;
  /** 本次运行的会话上下文（取消、计时等横切状态）。 */
  readonly runContext: RunContext;
}

/** 执行结果输出钩子。 */
export interface OutputHook {
  /** 处理一次代码块执行结果。 */
  handle(context: OutputHookContext): Promise<void>;
}
