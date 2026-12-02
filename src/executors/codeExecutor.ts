/** 子进程执行结果。 */
export interface ExecutionResult {
  /** 退出码；正常结束时通常为 0。 */
  exitCode: number;
  stdout: string;
  stderr: string;
}

/**
 * 代码执行器接口。
 *
 * 后端类比：类似 Java 的 Service 接口 / 策略模式接口。
 * TypeScript 使用结构化类型系统：只要对象形状满足该接口，
 * 就可以赋值给 CodeExecutor，而不要求显式继承某个基类。
 */
export interface CodeExecutor {
  /**
   * executor 对应的语言标识。
   *
   * 例如 Markdown 围栏里的 ```rust，这里的 languageId 就是 rust。
   */
  readonly languageId: string;

  /**
   * 执行一段源代码。
   *
   * 返回 Promise，类比后端异步任务句柄：调用方 await 后得到结果。
   */
  execute(code: string): Promise<ExecutionResult>;
}
