import * as vscode from "vscode";
import { CodeBlock } from "./codeBlock";

/** 解析 Markdown 中受支持语言的代码块。 */
export function parseCodeBlocks(
  document: vscode.TextDocument,
  supportedLanguages: ReadonlySet<string>
): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  let currentLanguageId: string | undefined;
  let currentStartLine = 0;
  let currentCodeLines: string[] = [];

  for (let lineNumber = 0; lineNumber < document.lineCount; lineNumber++) {
    const lineText = document.lineAt(lineNumber).text;
    const trimmedText = lineText.trim();

    if (currentLanguageId === undefined) {
      const languageId = parseOpeningFence(trimmedText);

      if (languageId !== undefined && supportedLanguages.has(languageId)) {
        currentLanguageId = languageId;
        currentStartLine = lineNumber + 1;
        currentCodeLines = [];
      }

      continue;
    }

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

/** 从 ```language 围栏中提取语言标识。 */
function parseOpeningFence(trimmedText: string): string | undefined {
  if (!trimmedText.startsWith("```")) {
    return undefined;
  }

  return trimmedText.slice(3).trim() || undefined;
}
