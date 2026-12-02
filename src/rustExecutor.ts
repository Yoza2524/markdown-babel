import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import * as vscode from "vscode";

/** 子进程执行结果。 */
export interface ExecutionResult {
  /** 退出码；Rust 程序正常结束时通常为 0。 */
  exitCode: number;
  stdout: string;
  stderr: string;
}

const execFileAsync = promisify(execFile);

/**
 * 执行一段 Rust 源码。
 *
 * 流程：临时文件 → rustc 编译 → 运行二进制 → 返回 stdout/stderr。
 */
export async function runRustCode(
  code: string,
  outputChannel: vscode.OutputChannel
): Promise<ExecutionResult> {
  const workDirectory = await fs.mkdtemp(join(tmpdir(), "md-babel-"));
  const sourcePath = join(workDirectory, "main.rs");
  const binaryPath = join(workDirectory, "main");

  await fs.writeFile(sourcePath, code, "utf8");
  outputChannel.appendLine(`[md-babel] 编译 ${sourcePath}`);

  const result: ExecutionResult = { exitCode: 0, stdout: "", stderr: "" };

  try {
    await execFileAsync("rustc", [
      sourcePath,
      "-o",
      binaryPath,
      "--edition=2021",
    ]);

    outputChannel.appendLine("[md-babel] 编译成功，开始运行");
    const { stdout, stderr } = await execFileAsync(binaryPath, [], {
      timeout: 10_000,
    });

    result.stdout = stdout;
    result.stderr = stderr;
  } catch (error) {
    /**
     * execFile 失败可能有两种含义：
     * 1. rustc 编译失败
     * 2. 程序运行时非 0 退出
     * MVP 阶段统一转为字符串给 Output Channel。
     */
    const err = error as NodeJS.ErrnoException & {
      code?: number | string;
      stdout?: string;
      stderr?: string;
    };

    result.exitCode = typeof err.code === "number" ? err.code : 1;
    result.stdout = err.stdout ?? "";
    result.stderr = err.stderr ?? String(error);
  } finally {
    // finally 保证无论编译失败、运行失败还是执行成功，都清理临时目录。
    try {
      // recursive: 递归删除目录内文件；force: 目录不存在时不报错。
      await fs.rm(workDirectory, { recursive: true, force: true });
    } catch (cleanupError) {
      // 清理失败只记录日志，不能覆盖真正的 Rust 编译/运行结果。
      outputChannel.appendLine(
        `[md-babel] 清理临时目录失败: ${String(cleanupError)}`
      );
    }
  }

  return result;
}
