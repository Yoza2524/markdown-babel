import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import * as vscode from "vscode";
import { CodeExecutor, ExecutionResult } from "../codeExecutor";

const execFileAsync = promisify(execFile);

/** 使用 rustc 编译并运行 Rust 代码块。 */
export class RustExecutor implements CodeExecutor {
  public readonly languageId = "rust";

  public constructor(private readonly outputChannel: vscode.OutputChannel) {}

  public async execute(code: string): Promise<ExecutionResult> {
    const workDirectory = await fs.mkdtemp(join(tmpdir(), "md-babel-"));
    const sourcePath = join(workDirectory, "main.rs");
    const binaryPath = join(workDirectory, "main");

    await fs.writeFile(sourcePath, code, "utf8");
    this.outputChannel.appendLine(`[md-babel] 编译 ${sourcePath}`);

    const result: ExecutionResult = { exitCode: 0, stdout: "", stderr: "" };

    try {
      await execFileAsync("rustc", [
        sourcePath,
        "-o",
        binaryPath,
        "--edition=2021",
      ]);

      this.outputChannel.appendLine("[md-babel] 编译成功，开始运行");
      const { stdout, stderr } = await execFileAsync(binaryPath, [], {
        timeout: 10_000,
      });

      result.stdout = stdout;
      result.stderr = stderr;
    } catch (error) {
      const err = error as NodeJS.ErrnoException & {
        code?: number | string;
        stdout?: string;
        stderr?: string;
      };

      result.exitCode = typeof err.code === "number" ? err.code : 1;
      result.stdout = err.stdout ?? "";
      result.stderr = err.stderr ?? String(error);
    } finally {
      try {
        await fs.rm(workDirectory, { recursive: true, force: true });
      } catch (cleanupError) {
        this.outputChannel.appendLine(
          `[md-babel] 清理临时目录失败: ${String(cleanupError)}`
        );
      }
    }

    return result;
  }
}
