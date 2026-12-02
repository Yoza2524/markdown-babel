import * as vscode from "vscode";
import { CodeBlock } from "./codeBlock";

/**
 * 从 Markdown 文档解析所有受支持的代码块。
 *
 * 后端类比：协议解析器。它不理解业务语义，只负责把文本流
 * 解析成结构化消息 CodeBlock。
 */
export function parseCodeBlocks(
  document: vscode.TextDocument,
  supportedLanguages: ReadonlySet<string>
): CodeBlock[] {
  const blocks: CodeBlock[] = [];

  /** 当前代码块的语言；undefined 表示当前不在代码块内。 */
  let currentLanguageId: string | undefined;

  /** 当前代码块的起始行。 */
  let currentStartLine = 0;

  /** 当前代码块内容。扫描期间可变，结束时一次性转成 CodeBlock。 */
  let currentCodeLines: string[] = [];

  for (
    let lineNumber = 0;
    lineNumber < document.lineCount;
    lineNumber++
  ) {
    const lineText = document.lineAt(lineNumber).text;
    const trimmedText = lineText.trim();

    // 当前不在代码块内：尝试识别 ```language
    if (currentLanguageId === undefined) {
      const openingLanguage = parseOpeningFence(trimmedText);

      if (
        openingLanguage !== undefined &&
        supportedLanguages.has(openingLanguage)
      ) {
        currentLanguageId = openingLanguage;
        currentStartLine = lineNumber + 1;
        currentCodeLines = [];
      }

      continue;
    }

    // 当前在代码块内：遇到 ``` 表示结束
    if (trimmedText === "```") {
      blocks.push({
        languageId: currentLanguageId,
        fenceLine: currentStartLine - 1,
        startLine: currentStartLine,
        endLine: lineNumber - 1,
        code: currentCodeLines.join("\n"),
      });

      currentLanguageId = undefined;
      currentCodeLines = [];
      continue;
    }

    currentCodeLines.push(lineText);
  }

  return blocks;
}

/**
 * 解析开始围栏，例如 ```rust -> rust。
 */
function parseOpeningFence(trimmedText: string): string | undefined {
  if (!trimmedText.startsWith("```")) {
    return undefined;
  }

  return trimmedText.slice(3).trim() || undefined;
}
