import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import * as vscode from "vscode";

/** 子进程执行结果。 */
export interface ExecutionResult {
  /** 退出码；Rust 程序正常结束时通常为 0。 */
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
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

    return { exitCode: 0, stdout, stderr };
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

    return {
      exitCode: typeof err.code === "number" ? err.code : 1,
      stdout: err.stdout ?? "",
      stderr: err.stderr ?? String(error),
    };
  }
}
