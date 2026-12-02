import * as vscode from "vscode";
import { parseCodeBlocks } from "./codeBlockParser";

/**
 * 为所有受支持语言的代码块提供 Run 按钮。
 *
 * 后端类比：这是通用视图适配器，不关心具体语言。
 * 语言差异通过 supportedLanguages 注入。
 */
export class CodeLensProvider implements vscode.CodeLensProvider {
  private readonly changeEventEmitter = new vscode.EventEmitter<void>();

  public readonly onDidChangeCodeLenses = this.changeEventEmitter.event;

  public constructor(
    private readonly supportedLanguages: ReadonlySet<string>
  ) {}

  public provideCodeLenses(
    document: vscode.TextDocument
  ): vscode.CodeLens[] {
    return parseCodeBlocks(document, this.supportedLanguages).map(
      (block) =>
        new vscode.CodeLens(
          document.lineAt(block.fenceLine).range,
          {
            title: `▶ Run ${block.languageId}`,
            command: "md-babel.runCode",
            arguments: [block.languageId, block.fenceLine],
          }
        )
    );
  }
}
