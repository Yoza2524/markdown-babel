import * as vscode from "vscode";
import { CodeBlock } from "../codeBlock";
import { parseCodeBlocks } from "../codeBlockParser";
import { ExecutionResult } from "../languages/codeExecutor";
import { CodeLanguage } from "../languages/codeLanguage";
import { RunContext, createRunContext } from "../runContext";
import { applyPreRunHooks } from "../hooks/preRunHooks/preRunHooks";
import { applyPostRunHooks } from "@/hooks/postRunHooks/postRunHooks";

export const runCodeCommandId = "md-babel.runCode";

/** 运行命令所需的运行时依赖。 */
interface RunCodeCommandDependencies {
  /** 已注册的语言支持。 */
  readonly languages: Map<string, CodeLanguage>;
  /** 可解析并渲染 Run 按钮的语言集合。 */
  readonly supportedLanguages: ReadonlySet<string>;
  /** 插件统一输出面板。 */
  readonly outputChannel: vscode.OutputChannel;
}

/**
 * 一次运行的目标：由 CodeLens 参数反查得到的编辑器、语言和代码块。
 */
interface ExecutionTarget {
  /** 承载代码块的编辑器；输出钩子用它修改文档。 */
  readonly editor: vscode.TextEditor;
  /** 目标语言支持；包含实际 executor。 */
  readonly language: CodeLanguage;
  /** 解析后的 Markdown 代码块。 */
  readonly codeBlock: CodeBlock;
}

/**
 * 注册运行代码块命令。
 *
 * 该函数只做主流程编排：
 * 解析目标 -> 建会话 -> 执行 -> 输出 -> 释放会话。
 * 具体校验、变换、进程执行和结果呈现都下沉到对应模块。
 */
export function registerRunCodeCommand(
  dependencies: RunCodeCommandDependencies
): vscode.Disposable {
  return vscode.commands.registerCommand(
    runCodeCommandId,
    async (languageId: string, fenceLine: number) => {
      // CodeLens 只传语言和围栏行号；这里绑定完整的编辑器和代码块上下文。
      const target = await resolveExecutionTarget(
        dependencies,
        languageId,
        fenceLine
      );
      if (target === undefined) {
        return;
      }

      const runContext = createRunContext(target.codeBlock);

      try {
        // 执行前置钩子
        await applyPreRunHooks(runContext);

        // 代码执行
        const result = await executeCodeBlock(target, runContext);

        runContext.output = {
          editor: target.editor,
          codeBlock: target.codeBlock,
          result,
          outputChannel: dependencies.outputChannel,
        };
        appendExecutionResult(dependencies.outputChannel, target.codeBlock, result, runContext);

        // 执行后置钩子
        await applyPostRunHooks(runContext);
      } catch (error) {
        await vscode.window.showErrorMessage(
          `[md-babel] 内部异常: ${String(error)}`
        );
      }
      finally {
        runContext.dispose();
      }
    }
  );
}

/**
 * 解析语言、编辑器和代码块；失败时直接向用户提示。
 *
 * 后端类比：类似 controller 层的请求参数绑定与校验。
 * 后续流程可以假设 target 一定完整有效。
 */
async function resolveExecutionTarget(
  dependencies: RunCodeCommandDependencies,
  languageId: string,
  fenceLine: number
): Promise<ExecutionTarget | undefined> {
  const language = dependencies.languages.get(languageId);
  if (language === undefined) {
    await vscode.window.showWarningMessage(`未支持的语言: ${languageId}`);
    return undefined;
  }

  const editor = vscode.window.activeTextEditor;
  if (editor === undefined) {
    await vscode.window.showWarningMessage("请先打开一个 Markdown 文件");
    return undefined;
  }

  const codeBlock = findCodeBlock(
    editor.document,
    dependencies.supportedLanguages,
    languageId,
    fenceLine
  );

  if (codeBlock === undefined) {
    await vscode.window.showWarningMessage("未能解析该代码块");
    return undefined;
  }

  return { editor, language, codeBlock };
}

/** 根据语言和围栏行号查找代码块；不匹配时返回 undefined。 */
function findCodeBlock(
  document: vscode.TextDocument,
  supportedLanguages: ReadonlySet<string>,
  languageId: string,
  fenceLine: number
): CodeBlock | undefined {
  return parseCodeBlocks(document, supportedLanguages).find(
    (block) => block.languageId === languageId && block.fenceLine === fenceLine
  );
}

/**
 * 执行代码块。
 *
 * executor 的普通错误（编译失败、非零退出码）通过 ExecutionResult 返回；
 * 这里只捕获基础设施异常，例如临时目录创建失败、进程启动失败。
 * 捕获后转换成统一结果，让 Output 面板和输出钩子仍能处理。
 */
async function executeCodeBlock(
  target: ExecutionTarget,
  runContext: RunContext
): Promise<ExecutionResult> {

  try {
    return await target.language.executor.execute(runContext);
  } catch (error) {
    await vscode.window.showErrorMessage(
      `[md-babel] 执行失败: ${String(error)}`
    );
    return {
      exitCode: 1,
      stdout: "",
      stderr: String(error),
      cancelled: false,
    };
  }
}

/** 将执行结果写入统一 Output 面板。 */
function appendExecutionResult(
  outputChannel: vscode.OutputChannel,
  codeBlock: CodeBlock,
  result: ExecutionResult,
  runContext: RunContext
): void {
  const durationMs = runContext.durationMs ?? 0;
  outputChannel.appendLine(
    `[md-babel] 运行结束（用时 ${durationMs}ms${
      result.cancelled ? "，已取消" : ""
    }）`
  );
  outputChannel.appendLine(`stdout:\n${result.stdout}`);
  outputChannel.appendLine(`stderr:\n${result.stderr}`);
  outputChannel.appendLine(`exit code: ${result.exitCode}\n`);
}
