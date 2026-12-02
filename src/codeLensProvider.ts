import * as vscode from "vscode";
import { parseCodeBlocks } from "./codeBlockParser";

/** 为受支持语言的 Markdown 代码块提供运行按钮。 */
export class CodeLensProvider
  implements vscode.CodeLensProvider, vscode.Disposable
{
  private readonly changeEventEmitter = new vscode.EventEmitter<void>();
  private readonly documentChangeListener: vscode.Disposable;
  private readonly documentOpenListener: vscode.Disposable;

  public readonly onDidChangeCodeLenses = this.changeEventEmitter.event;

  public constructor(
    private readonly supportedLanguages: ReadonlySet<string>
  ) {
    this.documentChangeListener =
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.languageId === "markdown") {
          this.changeEventEmitter.fire();
        }
      });

    this.documentOpenListener =
      vscode.workspace.onDidOpenTextDocument((document) => {
        if (document.languageId === "markdown") {
          this.changeEventEmitter.fire();
        }
      });
  }

  public provideCodeLenses(
    document: vscode.TextDocument
  ): vscode.CodeLens[] {
    return parseCodeBlocks(document, this.supportedLanguages).map((block) =>
      new vscode.CodeLens(document.lineAt(block.fenceLine).range, {
        // title: `▶ Run ${block.languageId}`,
        title: `▶ Run Cell`,
        command: "md-babel.runCode",
        arguments: [block.languageId, block.fenceLine],
      })
    );
  }

  public dispose(): void {
    this.documentChangeListener.dispose();
    this.documentOpenListener.dispose();
    this.changeEventEmitter.dispose();
  }
}
