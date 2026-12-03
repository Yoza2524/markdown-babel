import { RunContext } from "../runContext";

/** 子进程执行结果。 */
export interface ExecutionResult {
  /** 退出码；正常结束时为 0。 */
  exitCode: number;
  stdout: string;
  stderr: string;
  /** 用户主动取消时为 true。 */
  readonly cancelled: boolean;
}

/** 代码执行器接口。 */
export interface CodeExecutor {
  /** Markdown 围栏中的语言标识。 */
  readonly languageId: string;

  /** 执行源代码并返回输出；通过 runContext 支持取消与计时。 */
  execute(code: string, runContext: RunContext): Promise<ExecutionResult>;
}
