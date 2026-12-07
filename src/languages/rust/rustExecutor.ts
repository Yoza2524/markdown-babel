import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
import { CodeExecutor, ExecutionResult } from "../codeExecutor";
import { runProcess } from "../common/childProcess";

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
