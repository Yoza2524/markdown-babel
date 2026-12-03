import * as vscode from "vscode";
import { CodeBlock } from "../codeBlock";
import { parseCodeBlocks } from "../codeBlockParser";
import { ExecutionResult } from "../languages/codeExecutor";
import { CodeLanguage } from "../languages/codeLanguage";
import { OutputHook } from "../outputHooks/outputHook";
import { RunManager } from "../runManager";
import { SourceHook } from "../sourceHooks/sourceHook";

export const runCodeCommandId = "md-babel.runCode";

/** 运行命令所需的运行时依赖。 */
interface RunCodeCommandDependencies {
  /** 已注册的语言支持。 */
  readonly languages: Map<string, CodeLanguage>;
  /** 可解析并渲染 Run 按钮的语言集合。 */
  readonly supportedLanguages: ReadonlySet<string>;
  /** 执行前源码变换钩子链。 */
  readonly sourceHooks: readonly SourceHook[];
  /** 执行结果输出钩子链。 */
  readonly outputHooks: readonly OutputHook[];
  /** 插件统一输出面板。 */
  readonly outputChannel: vscode.OutputChannel;
  /** 运行会话管理器。 */
  readonly runManager: RunManager;
}

/** 注册运行代码块命令。 */
export function registerRunCodeCommand(
  dependencies: RunCodeCommandDependencies
): vscode.Disposable {
  const {
    languages,
    supportedLanguages,
    sourceHooks,
    outputHooks,
    outputChannel,
    runManager,
  } = dependencies;

  return vscode.commands.registerCommand(
    runCodeCommandId,
    async (languageId: string, fenceLine: number) => {
      const language = languages.get(languageId);
      if (language === undefined) {
        await vscode.window.showWarningMessage(`未支持的语言: ${languageId}`);
        return;
      }

      const editor = vscode.window.activeTextEditor;
      if (editor === undefined) {
        await vscode.window.showWarningMessage("请先打开一个 Markdown 文件");
        return;
      }

      const codeBlocks = parseCodeBlocks(
        editor.document,
        supportedLanguages
      );
      const codeBlock = codeBlocks.find(
        (block) =>
          block.languageId === languageId && block.fenceLine === fenceLine
      );

      if (codeBlock === undefined) {
        await vscode.window.showWarningMessage("未能解析该代码块");
        return;
      }

      // 同一文档同一围栏视为同一个代码块，用于阻止并发重复执行。
      const runKey = `${editor.document.uri.toString()}:${codeBlock.fenceLine}`;
      const runContext = runManager.start(runKey, codeBlock);
      if (runContext === undefined) {
        await vscode.window.showWarningMessage("该代码块正在运行中");
        return;
      }

      outputChannel.appendLine(
        `[md-babel] 运行第 ${codeBlock.fenceLine + 1} 行 ${languageId} 代码块`
      );

      const code = applySourceHooks(sourceHooks, languageId, codeBlock);

      let result: ExecutionResult;
      try {
        result = await language.executor.execute(code, runContext);
      } catch (error) {
        await vscode.window.showErrorMessage(
          `[md-babel] 执行失败: ${String(error)}`
        );
        return;
      } finally {
        // 无论执行成功、抛异常还是取消，都要结束会话并释放取消令牌。
        runManager.finish(runContext);
        runContext.dispose();
      }

      const durationMs = runContext.durationMs ?? 0;
      outputChannel.appendLine(
        `[md-babel] 运行结束（用时 ${durationMs}ms${
          result.cancelled ? "，已取消" : ""
        }）`
      );
      outputChannel.appendLine(`stdout:\n${result.stdout}`);
      outputChannel.appendLine(`stderr:\n${result.stderr}`);
      outputChannel.appendLine(`exit code: ${result.exitCode}\n`);

      for (const outputHook of outputHooks) {
        await outputHook.handle({
          editor,
          codeBlock,
          result,
          outputChannel,
          runContext,
        });
      }
    }
  );
}

/** 按语言过滤并依次应用源码变换钩子（如 fn main 拼接）。 */
function applySourceHooks(
  sourceHooks: readonly SourceHook[],
  languageId: string,
  codeBlock: CodeBlock
): string {
  return sourceHooks
    .filter(
      (hook) => hook.languageId === undefined || hook.languageId === languageId
    )
    .reduce(
      (code, hook) => hook.transform({ code, codeBlock }),
      codeBlock.code
    );
}
