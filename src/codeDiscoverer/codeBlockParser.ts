import * as vscode from "vscode";
import {
  CodeBlock,
  OpeningFence,
  parseCodeBlockOptions,
} from "./codeBlock";
import { isSupported } from "@/languages/codeLanguages";

const argumentPrefix = "md-babel.";

/** 解析 Markdown 中受支持语言的代码块。 */
export function parseCodeBlocks(
  document: vscode.TextDocument
): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  let currentFence: OpeningFence | undefined;
  let currentStartLine = 0;
  let currentCodeLines: string[] = [];

  // 遍历文档组织codeBlock
  for (let lineNumber = 0; lineNumber < document.lineCount; lineNumber++) {
    const lineText = document.lineAt(lineNumber).text;
    const trimmedText = lineText.trim();

    if (currentFence === undefined) {
      const openingFence = parseOpeningFence(trimmedText);

      if (
        openingFence !== undefined &&
        isSupported(openingFence.languageId)
      ) {
        currentFence = openingFence;
        currentStartLine = lineNumber + 1;
        currentCodeLines = [];
      }

      continue;
    }

    if (trimmedText === "```") {
      blocks.push({
        languageId: currentFence.languageId,
        fenceLine: currentStartLine - 1,
        startLine: currentStartLine,
        endLine: lineNumber - 1,
        code: currentCodeLines.join("\n"),
        options: currentFence.options,
        rawOptions: currentFence.rawOptions,
      });

      currentFence = undefined;
      currentCodeLines = [];
      continue;
    }

    currentCodeLines.push(lineText);
  }

  return blocks;
}

/** 解析 ```language md-babel.key=value 形式的开始围栏。 */
function parseOpeningFence(trimmedText: string): OpeningFence | undefined {
  if (!trimmedText.startsWith("```")) {
    return undefined;
  }

  const tokens = trimmedText.slice(3).trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return undefined;
  }

  const languageId = tokens[0];
  const rawOptions: Record<string, string> = {};

  for (const token of tokens.slice(1)) {
    if (!token.startsWith(argumentPrefix)) {
      continue;
    }

    const argument = token.slice(argumentPrefix.length);
    const separatorIndex = argument.indexOf("=");

    if (separatorIndex === -1) {
      rawOptions[argument] = "true";
      continue;
    }

    const key = argument.slice(0, separatorIndex);
    const value = argument.slice(separatorIndex + 1);
    if (key.length > 0) {
      rawOptions[key] = value;
    }
  }

  return {
    languageId,
    rawOptions,
    options: parseCodeBlockOptions(rawOptions),
  };
}
