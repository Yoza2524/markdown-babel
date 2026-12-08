import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { ExecutionResult } from "@/languages/codeExecutor";
import { executeCode } from "@/languages/codeLanguages";

/** 运行所需的运行时依赖。 */
export interface RunCellDependencies {
  /** 插件统一输出面板。 */
  readonly outputChannel: vscode.OutputChannel;
}

/** 运行计时器 */
export class Timer {
  readonly startedAt: number;
  durationMs: number | undefined;
  

  constructor(startedAt = Date.now()) {
    this.startedAt = startedAt;
  }

  stop(): number {
    this.durationMs ??= Date.now() - this.startedAt;
    return this.durationMs;
  }

}

/** 输出内容 */
export interface Output {
  readonly result: ExecutionResult;
}


/** 一次代码块执行的会话上下文：从输入贯穿到输出。
 * TODO: 并发/取消等后续实现
 */
export class RunContext {
  readonly codeBlock: CodeBlock;
  readonly timer: Timer;
  readonly editor: vscode.TextEditor;
  readonly dependencies: RunCellDependencies;


  /** 待执行源码；源码钩子可直接修改，executor 读取最终值。 */
  code: string;
  output: Output | undefined;

  #disposed = false;

  constructor(
  dependencies: RunCellDependencies,
  editor: vscode.TextEditor,
  codeBlock: CodeBlock
  ) {
    // editor 由 runCell 入口守卫后显式传入（单一来源），构造器不再读全局、不再失败
    this.dependencies = dependencies;
    this.editor = editor;
    this.codeBlock = codeBlock;
    this.timer = new Timer();
    this.code = codeBlock.code;
  }

  public async run(){
    try {
      const result = await executeCode(this.codeBlock.languageId, this.code);
      this.output = { result };
    }catch (error) {
      // 统一出口：执行期内部异常收敛为 babelerrs，由 postRunHooks 呈现，不再弹窗
      this.output = { result: { exitCode: 1, stdout: "", stderr: "", babelerrs: [`[md-babel] 内部异常: ${String(error)}`] } };
    }
    finally {
      this.stop();
    }
    
  }

  stop() {
    this.timer.stop();
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
  }
}