import { ChildProcess } from "node:child_process";
import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { ExecutionResult } from "@/languages/codeExecutor";


/** 输出钩子执行上下文。 */
export interface Output {
  readonly editor: vscode.TextEditor;
  readonly codeBlock: CodeBlock;
  readonly result: ExecutionResult;
  readonly outputChannel: vscode.OutputChannel;
}

/** 一次代码块执行的会话上下文：从输入贯穿到输出，承载运行期横切状态（取消、计时、进程管理）。 */
export interface RunContext {
  /** 本次运行的代码块。 */
  readonly codeBlock: CodeBlock;
  /** 待执行源码；源码钩子可直接修改，executor 读取最终值。 */
  code: string;
  /** 开始时间戳（毫秒）。 */
  readonly startedAt: number;
  /** 运行总用时（毫秒）；结束前为 undefined。 */
  readonly durationMs: number | undefined;
  /** 取消令牌；executor 监听并 kill 子进程。 */
  readonly token: vscode.CancellationToken;
  /** 注册子进程句柄；注册时已取消则立即 kill。 */
  registerProcess(child: ChildProcess): void;
  /** 取消本次运行。 */
  cancel(): void;
  /** 标记运行结束，冻结 durationMs。 */
  markFinished(): void;
  dispose(): void;
  /* 输出内容 */
  output: Output | undefined;
}

/** 创建一次运行的会话上下文。 */
export function createRunContext(codeBlock: CodeBlock): RunContext {
  const cancellationSource = new vscode.CancellationTokenSource();
  const startedAt = Date.now();
  let child: ChildProcess | undefined;
  let finishedAt: number | undefined;

  const runContext: RunContext = {
    codeBlock,
    code: codeBlock.code,
    startedAt,
    get token() {
      return cancellationSource.token;
    },
    get durationMs() {
      return finishedAt === undefined ? undefined : finishedAt - startedAt;
    },
    registerProcess(process) {
      // 取消可能早于进程启动（编译排队间隙），注册时补一刀
      if (cancellationSource.token.isCancellationRequested) {
        process.kill();
        return;
      }
      child = process;
    },
    cancel() {
      cancellationSource.cancel();
      child?.kill();
    },
    markFinished() {
      finishedAt = Date.now();
    },
    dispose() {
      cancellationSource.dispose();
      child = undefined;
    },
    output: undefined,
  };

  return runContext;
}
