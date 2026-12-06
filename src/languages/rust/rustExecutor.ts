import { ChildProcess, execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
import { CodeExecutor, ExecutionResult } from "../codeExecutor";


/** 运行一个子进程，返回统一的 ExecutionResult。 */
function runProcess(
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
function processErrorMessage(
  error: Error & { killed?: boolean },
): string[] {
  if (error.killed) {
    return ["[md-babel] 运行超时"];
  }
  return [String(error)];
}

/** 使用 rustc 编译并运行 Rust 代码块。 */
export class RustExecutor implements CodeExecutor {
  public readonly languageId = "rust";

  public constructor(private readonly outputChannel: vscode.OutputChannel) {}

  public async execute(code: string): Promise<ExecutionResult> {

    const workDirectory = await fs.mkdtemp(join(tmpdir(), "md-babel-"));
    const sourcePath = join(workDirectory, "main.rs");
    const binaryPath = join(workDirectory, "main");

    try {
      await fs.writeFile(sourcePath, code, "utf8");
      this.outputChannel.appendLine(`[md-babel] 编译 ${sourcePath}`);

      const compile = await runProcess(
        "rustc",
        [sourcePath, "-o", binaryPath, "--edition=2021"],
        {}
      );

      if (compile.exitCode !== 0) return compile;

      this.outputChannel.appendLine("[md-babel] 编译成功，开始运行");

      // 编译阶段不设超时；运行阶段限制 10 秒，防止死循环长期占用。
      const run = await runProcess(binaryPath, [], { timeoutMs: 10_000 });
      return run;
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
