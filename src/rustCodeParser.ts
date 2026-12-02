import * as vscode from "vscode";

/** Markdown 中解析出的 Rust 代码块。 */
export interface RustCodeBlock {
  /** 代码块围栏起始行，VS Code 内部从 0 开始。 */
  readonly fenceLine: number;
  /** 代码块第一行。 */
  readonly startLine: number;
  /** 代码块最后一行（不含结束围栏）。 */
  readonly endLine: number;
  /** Rust 源代码。 */
  readonly code: string;
}

/**
 * 根据围栏起始行提取 Rust 代码块。
 *
 * 后端类比：把“行号”当游标，扫描到帧尾后返回有效载荷。
 */
export function extractRustCodeBlock(
  document: vscode.TextDocument,
  fenceLine: number
): RustCodeBlock | undefined {
  const expectedFence = document.lineAt(fenceLine).text.trim();

  if (expectedFence !== "```rust") {
    return undefined;
  }

  const startLine = fenceLine + 1;
  const lines: string[] = [];

  for (let lineNumber = startLine; lineNumber < document.lineCount; lineNumber++) {
    const lineText = document.lineAt(lineNumber).text;

    if (lineText.trim() === "```") {
      const endLine = lineNumber - 1;
      return {
        fenceLine,
        startLine,
        endLine,
        code: lines.join("\n"),
      };
    }

    lines.push(lineText);
  }

  return undefined;
}
