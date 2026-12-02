import * as vscode from "vscode";

/**
 * 为 Markdown 中的 rust 代码块提供 Run 按钮。
 *
 * 后端类比：这是策略模式里的一个具体 Provider。
 * VS Code 会在需要时调用 provideCodeLenses，我们只负责“查询并返回结果”，
 * 不负责按钮如何渲染、何时刷新。
 */
export class RustCodeLensProvider implements vscode.CodeLensProvider {
  private readonly changeEventEmitter = new vscode.EventEmitter<void>();

  /**
   * 对外暴露的刷新信号。
   *
   * 后端类比：类似发布订阅模式中的事件流。
   * fire() 表示“缓存已失效，请重新查询”。
   */
  public readonly onDidChangeCodeLenses = this.changeEventEmitter.event;

  /**
   * 文档变化时通知 VS Code 重新计算 CodeLens。
   */
  public constructor() {
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.document.languageId === "markdown") {
        this.changeEventEmitter.fire();
      }
    });
  }

  /**
   * 返回当前文档中所有 rust 代码块对应的 CodeLens。
   */
  public provideCodeLenses(
    document: vscode.TextDocument
  ): vscode.CodeLens[] {
    const lenses: vscode.CodeLens[] = [];
    let insideRustBlock = false;

    for (let lineNumber = 0; lineNumber < document.lineCount; lineNumber++) {
      const line = document.lineAt(lineNumber);
      const trimmedText = line.text.trim();

      if (!insideRustBlock && trimmedText === "```rust") {
        insideRustBlock = true;

        lenses.push(
          new vscode.CodeLens(line.range, {
            title: "▶ Run Rust",
            command: "md-babel.runRust",
            arguments: [lineNumber],
          })
        );
        continue;
      }

      if (insideRustBlock && trimmedText === "```") {
        insideRustBlock = false;
      }
    }

    return lenses;
  }
}
