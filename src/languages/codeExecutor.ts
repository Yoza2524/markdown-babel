/** 子进程执行结果。 */
export interface ExecutionResult {
  /** 退出码；正常结束时为 0。 */
  exitCode: number;
  stdout: string;
  stderr: string;
}

/** 代码执行器接口。 */
export interface CodeExecutor {
  /** Markdown 围栏中的语言标识。 */
  readonly languageId: string;

  /** 执行源代码并返回输出。 */
  execute(code: string): Promise<ExecutionResult>;
}
