/** 子进程执行结果。 */
export interface ExecutionResult {
  /** 退出码；正常结束时为 0。 */
  exitCode: number;
  stdout: string;
  stderr: string;
  /** 组织好的可读报错集合（超时、启动失败等）。 */
  readonly babelerrs: string[];
}

/** 代码执行器接口。 */
export interface CodeExecutor {
  /** Markdown 围栏中的语言标识。 */
  readonly languageId: string;

  /** 执行 RunContext 中处理后的源码并返回输出。 */
  execute(code: string): Promise<ExecutionResult>;
}
