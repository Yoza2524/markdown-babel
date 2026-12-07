import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
import { CodeExecutor, ExecutionResult } from "../codeExecutor";
import { runProcess } from "../common/childProcess";

/** 临时文件固定类名。
 * 约定：代码块中 MdBabelMain 须为第一个类且含 main。
 * JEP 330：java X.java 执行源文件的第一个顶层类，且该类必须含 main，不是跳过找下一个。
 * TODO: 解析类名动态命名、main 自动包裹见 docs/TODO.md
 */
const MAIN_CLASS_NAME = "MdBabelMain";

/** 使用 Java 单文件源码启动（JDK 11+）运行 Java 代码块。 */
export class JavaExecutor implements CodeExecutor {
  public readonly languageId = "java";

  public constructor(private readonly outputChannel: vscode.OutputChannel) {}

  public async execute(code: string): Promise<ExecutionResult> {

    const workDirectory = await fs.mkdtemp(join(tmpdir(), "md-babel-"));
    const sourcePath = join(workDirectory, `${MAIN_CLASS_NAME}.java`);

    try {
      await fs.writeFile(sourcePath, code, "utf8");
      this.outputChannel.appendLine(`[md-babel] 运行 ${sourcePath}`);

      // 单文件源码模式下编译与运行在同一进程，10 秒覆盖两者总时长（含 JVM 冷启动）。
      const run = await runProcess("java", [sourcePath], { timeoutMs: 10_000 });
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
