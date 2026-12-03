import * as vscode from "vscode";
import { parseCodeBlocks } from "./codeBlockParser";

/** 在代码块上挂`Run Cell`按钮。 */
export class CodeLensProvider
  implements vscode.CodeLensProvider, vscode.Disposable
{
  // 定义触发器
  private readonly changeEventEmitter = new vscode.EventEmitter<void>();
  // 定义事件销毁
  private readonly documentChangeListener: vscode.Disposable;
  private readonly documentOpenListener: vscode.Disposable;

  public readonly onDidChangeCodeLenses = this.changeEventEmitter.event;

  // 参数 supportedLanguages构造
  /** 无参构造
   * 注册 1.文件编辑 2.文件打开 的事件监听 */
  public constructor(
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

  /** 更新文档CodeLenses */
  public provideCodeLenses(
    document: vscode.TextDocument
  ): vscode.CodeLens[] {
    return parseCodeBlocks(document).map((block) =>
      new vscode.CodeLens(document.lineAt(block.fenceLine).range, {
        title: `▶ Run Cell`,
        command: "md-babel.runCode",
        arguments: [block],
      })
    );
  }

  public dispose(): void {
    this.documentChangeListener.dispose();
    this.documentOpenListener.dispose();
    this.changeEventEmitter.dispose();
  }
}
