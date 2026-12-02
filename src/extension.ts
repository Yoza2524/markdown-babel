import * as vscode from "vscode";
import { CodeLensProvider } from "./codeLensProvider";
import { parseCodeBlocks } from "./codeBlockParser";
import { CodeLanguage } from "./languages/codeLanguage";
import { RustLanguage } from "./languages/rust/rustLanguage";

/**
 * 插件激活函数。
 */
export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("Markdown Babel");

  /**
   * 语言注册表。
   *
   * 后端类比：类似 Java 的 Map<String, LanguageHandler>。
   * TypeScript 的 Map 也是泛型容器，尖括号里分别声明 key/value 类型。
   */
  const languages = new Map<string, CodeLanguage>();
  const rustLanguage = new RustLanguage(outputChannel);
  languages.set(rustLanguage.languageId, rustLanguage);
  const supportedLanguages = new Set(languages.keys());

  const helloCommand = vscode.commands.registerCommand(
    "md-babel.hello",
    async () => {
      await vscode.window.showInformationMessage(
        "Markdown Babel: 插件入口已激活"
      );
    }
  );

  const runCodeCommand = vscode.commands.registerCommand(
    "md-babel.runCode",
    async (languageId: string, fenceLine: number) => {
      const language = languages.get(languageId);
      if (language === undefined) {
        await vscode.window.showWarningMessage(
          `未支持的语言: ${languageId}`
        );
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

      outputChannel.show(true);
      outputChannel.appendLine(
        `[md-babel] 运行第 ${codeBlock.fenceLine + 1} 行 ${languageId} 代码块`
      );

      const result = await language.executor.execute(codeBlock.code);
      outputChannel.appendLine(`stdout:\n${result.stdout}`);
      outputChannel.appendLine(`stderr:\n${result.stderr}`);
      outputChannel.appendLine(`exit code: ${result.exitCode}\n`);
    }
  );

  const codeLensProvider = new CodeLensProvider(supportedLanguages);
  const codeLensDisposable = vscode.languages.registerCodeLensProvider(
    { language: "markdown", scheme: "file" },
    codeLensProvider
  );

  context.subscriptions.push(
    outputChannel,
    helloCommand,
    runCodeCommand,
    codeLensDisposable
  );
}

/**
 * 插件停用钩子。
 */
export function deactivate(): void {}
