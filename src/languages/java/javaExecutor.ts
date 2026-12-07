import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
import { CodeExecutor, ExecutionResult } from "../codeExecutor";
import { runProcess } from "../common/childProcess";

/** 临时文件固定类名。
 * 约定：代码块中 MdBabelMain 须为第一个类且含 main。
 * JEP 330：java X.java 执行源文件的第一个顶层类，且该类必须含 main，不是跳过找下一个。
 * jbang 路径下类名是硬约束：jbang 内部走 javac，强制 public 类名与文件名一致，不享受 JEP 330 豁免。
 * TODO: 解析类名动态命名、main 自动包裹见 docs/TODO.md
 */
const MAIN_CLASS_NAME = "MdBabelMain";

/** 检测代码块是否声明了 jbang 依赖（`//DEPS <groupId>:<artifactId>:<version>`，多行累加）。
 * 分流只判断「有无」，多条累加由 jbang 自行处理，与此正交。
 * 已知限制（一期接受）：字符串字面量或块注释中独立成行的 //DEPS 会误触发 jbang 路径，后果仅是更慢，结果仍正确。
 */
export function detectDeps(code: string): boolean {
  return /^\s*\/\/DEPS\s+\S/m.test(code);
}

/** 运行 Java 代码块：无 //DEPS 走单文件源码启动（JDK 11+），有 //DEPS 经 jbang 执行以解析依赖。 */
export class JavaExecutor implements CodeExecutor {
  public readonly languageId = "java";

  public constructor(private readonly outputChannel: vscode.OutputChannel) {}

  public async execute(code: string): Promise<ExecutionResult> {

    const workDirectory = await fs.mkdtemp(join(tmpdir(), "md-babel-"));
    const sourcePath = join(workDirectory, `${MAIN_CLASS_NAME}.java`);

    try {
      await fs.writeFile(sourcePath, code, "utf8");
      this.outputChannel.appendLine(`[md-babel] 运行 ${sourcePath}`);

      if (detectDeps(code)) {
        // 首次运行需拉取依赖，超时放宽到 30s；二次运行命中 jbang 缓存。
        // 必须 await：finally 的临时目录清理要等子进程结束，否则源文件会在运行中被删除。
        this.outputChannel.appendLine("[md-babel] 检测到 //DEPS，经 jbang 执行（超时 30s）");
        return await runProcess("jbang", [sourcePath], { timeoutMs: 30_000 });
      }

      this.outputChannel.appendLine("[md-babel] 未检测到 //DEPS，经 java 单文件源码启动执行（超时 10s）");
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
