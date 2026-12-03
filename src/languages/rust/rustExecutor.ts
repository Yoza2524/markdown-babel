import { ChildProcess, execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
import { RunContext } from "../../runContext";
import { CodeExecutor, ExecutionResult } from "../codeExecutor";

/** 单次子进程调用结果。 */
interface ProcessResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** 运行一个子进程，并把进程句柄注册进 RunContext 以支持取消。 */
function runProcess(
  command: string,
  args: readonly string[],
  options: { timeoutMs?: number },
  runContext: RunContext
): Promise<ProcessResult> {
  // 使用回调式 execFile 是为了拿到 ChildProcess 句柄；Promise 负责把回调转换成 await。
  return new Promise((resolve) => {
    const child = execFile(
      command,
      args,
      { timeout: options.timeoutMs, encoding: "utf8" },
      (error, stdout, stderr) => {
        if (error === null) {
          resolve({ exitCode: 0, stdout: stdout ?? "", stderr: stderr ?? "" });
          return;
        }

        const errorCode = (
          error as NodeJS.ErrnoException & { code?: number | string }
        ).code;
        resolve({
          exitCode: typeof errorCode === "number" ? errorCode : 1,
          stdout: stdout ?? "",
          stderr: stderr || processErrorMessage(error, runContext),
        });
      }
    );

    // 注册后用户才能通过状态栏取消该子进程。
    runContext.registerProcess(child);
  });
}

/** 把取消、超时、启动失败翻译成可读消息。 */
function processErrorMessage(
  error: Error & { killed?: boolean },
  runContext: RunContext
): string {
  if (runContext.token.isCancellationRequested) {
    return "[md-babel] 已取消";
  }
  if (error.killed) {
    return "[md-babel] 运行超时";
  }
  return String(error);
}

/** 使用 rustc 编译并运行 Rust 代码块。 */
export class RustExecutor implements CodeExecutor {
  public readonly languageId = "rust";

  public constructor(private readonly outputChannel: vscode.OutputChannel) {}

  public async execute(
    code: string,
    runContext: RunContext
  ): Promise<ExecutionResult> {
    if (runContext.token.isCancellationRequested) {
      return { exitCode: 0, stdout: "", stderr: "", cancelled: true };
    }

    const workDirectory = await fs.mkdtemp(join(tmpdir(), "md-babel-"));
    const sourcePath = join(workDirectory, "main.rs");
    const binaryPath = join(workDirectory, "main");

    try {
      await fs.writeFile(sourcePath, code, "utf8");
      this.outputChannel.appendLine(`[md-babel] 编译 ${sourcePath}`);

      const compile = await runProcess(
        "rustc",
        [sourcePath, "-o", binaryPath, "--edition=2021"],
        {},
        runContext
      );

      if (compile.exitCode !== 0) {
        return {
          exitCode: compile.exitCode,
          stdout: compile.stdout,
          stderr: compile.stderr,
          cancelled: runContext.token.isCancellationRequested,
        };
      }

      this.outputChannel.appendLine("[md-babel] 编译成功，开始运行");
      // 编译阶段不设超时；运行阶段限制 10 秒，防止死循环长期占用。
      const run = await runProcess(binaryPath, [], { timeoutMs: 10_000 }, runContext);
      return {
        exitCode: run.exitCode,
        stdout: run.stdout,
        stderr: run.stderr,
        cancelled: runContext.token.isCancellationRequested,
      };
    } finally {
      try {
        await fs.rm(workDirectory, { recursive: true, force: true });
      } catch (cleanupError) {
        this.outputChannel.appendLine(
          `[md-babel] 清理临时目录失败: ${String(cleanupError)}`
        );
      }
    }
  }
}
