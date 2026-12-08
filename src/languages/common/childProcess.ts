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
          babelerrs: processErrorMessage(error, command)
        });
      }
    );

  });
}

/** 组织报错：babelerrs 只承载可读摘要，诊断全文一律走 stderr（Output 面板分段展示）。
 * TODO: 取消执行等更多方式待补充
 */
export function processErrorMessage(
  error: Error & { killed?: boolean },
  command: string,
): string[] {
  if (error.killed) {
    const messages = ["[md-babel] 运行超时"];
    // jbang 路径 30s 超时大概率在等依赖下载，重试可命中缓存
    if (command === "jbang") {
      messages.push("[md-babel] jbang 重试可利用依赖缓存");
    }
    return messages;
  }

  const code = (error as NodeJS.ErrnoException).code;

  if (code === "ENOENT") {
    return [`[md-babel] 命令 ${command} 未找到，请确认已安装并在 PATH 中`];
  }

  // EACCES、E2BIG 等启动期 errno：不是进程退出码，不能套「退出码」文案
  if (typeof code === "string") {
    return [`[md-babel] 命令 ${command} 启动失败（${code}）`];
  }

  if (typeof code === "number") {
    return [`[md-babel] 命令 ${command} 失败（退出码 ${code}），诊断详情见 Output 面板`];
  }

  // 理论兜底：error 非空、非 killed、无 code 的形态
  return [`[md-babel] 命令 ${command} 失败: ${String(error)}`];
}
