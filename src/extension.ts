import * as vscode from "vscode";
import { CodeLensProvider } from "./codeLensProvider";
import { parseCodeBlocks } from "./codeBlockParser";
import { createOutputHooks } from "./outputHooks/createOutputHooks";
import { CodeLanguage } from "./languages/codeLanguage";
import { RustLanguage } from "./languages/rust/rustLanguage";

/** 插件入口。 */
export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("Markdown Babel");

  // 语言加载
  const languages = new Map<string, CodeLanguage>();

  const rustLanguage = new RustLanguage(outputChannel);
  languages.set(rustLanguage.languageId, rustLanguage);

  const supportedLanguages = new Set(languages.keys());
  const outputHooks = createOutputHooks();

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

      const argumentEntries = Object.entries(codeBlock.options);
      if (argumentEntries.length > 0) {
        outputChannel.appendLine(
          `[md-babel] 参数: ${argumentEntries
            .map(([key, value]) => `${key}=${value}`)
            .join(", ")}`
        );
      }

      const result = await language.executor.execute(codeBlock.code);
      outputChannel.appendLine(`stdout:\n${result.stdout}`);
      outputChannel.appendLine(`stderr:\n${result.stderr}`);
      outputChannel.appendLine(`exit code: ${result.exitCode}\n`);

      const outputHookContext = {
        editor,
        codeBlock,
        result,
        outputChannel,
      };

      for (const outputHook of outputHooks) {
        await outputHook.handle(outputHookContext);
      }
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
    codeLensProvider,
    codeLensDisposable
  );
}

export function deactivate(): void {}
