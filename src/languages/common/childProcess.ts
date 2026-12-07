import { ChildProcess, execFile } from "node:child_process";
import { ExecutionResult } from "../codeExecutor";


/** 运行一个子进程，返回统一的 ExecutionResult。 */
export function runProcess(
  command: string,
  args: readonly string[],
  options: { timeoutMs?: number }
): Promise<ExecutionResult> {
  // 使用回调式 execFile 是为了拿到 ChildProcess 句柄；Promise 负责把回调转换成 await。
  return new Promise((resolve) => {
    const child = execFile(
      command,
      args,
      { timeout: options.timeoutMs, encoding: "utf8" },
      (error, stdout, stderr) => {
        if (error === null) {
          resolve({ exitCode: 0, stdout: stdout, stderr: stderr, babelerrs: []});
          return;
        }

        const errorCode = (
          error as NodeJS.ErrnoException & { code?: number | string }
        ).code;
        resolve({
          exitCode: typeof errorCode === "number" ? errorCode : 1,
          stdout: stdout ?? "",
          stderr: stderr ?? "",
          babelerrs: processErrorMessage(error)
        });
      }
    );

  });
}

/** 组织报错。
 * TODO: 取消执行等更多方式待补充
 */
export function processErrorMessage(
  error: Error & { killed?: boolean },
): string[] {
  if (error.killed) {
    return ["[md-babel] 运行超时"];
  }
  return [String(error)];
}
