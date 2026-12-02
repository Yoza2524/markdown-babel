import * as vscode from "vscode";
import { parseCodeBlocks } from "../codeBlockParser";
import { CodeLanguage } from "../languages/codeLanguage";
import { OutputHook } from "../outputHooks/outputHook";

export const runCodeCommandId = "md-babel.runCode";

interface RunCodeCommandDependencies {
  readonly languages: Map<string, CodeLanguage>;
  readonly supportedLanguages: ReadonlySet<string>;
  readonly outputHooks: readonly OutputHook[];
  readonly outputChannel: vscode.OutputChannel;
}

/** 注册运行代码块命令。 */
export function registerRunCodeCommand(
  dependencies: RunCodeCommandDependencies
): vscode.Disposable {
  const { languages, supportedLanguages, outputHooks, outputChannel } =
    dependencies;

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

      outputChannel.appendLine(
        `[md-babel] 运行第 ${codeBlock.fenceLine + 1} 行 ${languageId} 代码块`
      );

      const result = await language.executor.execute(codeBlock.code);
      outputChannel.appendLine(`stdout:\n${result.stdout}`);
      outputChannel.appendLine(`stderr:\n${result.stderr}`);
      outputChannel.appendLine(`exit code: ${result.exitCode}\n`);

      for (const outputHook of outputHooks) {
        await outputHook.handle({
          editor,
          codeBlock,
          result,
          outputChannel,
        });
      }
    }
  );
}
