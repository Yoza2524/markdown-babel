import * as vscode from "vscode";
import { CodeBlock } from "../codeBlock";
import { OutputHook, OutputHookContext } from "./outputHook";

const outputFence = "```md-babel-output";

/** 将执行结果写回 Markdown。重复执行时替换已有输出块。 */
export class WriteBackHook implements OutputHook {
  public async handle(context: OutputHookContext): Promise<void> {
    if (
      !context.codeBlock.options.writeBack ||
      context.result.exitCode !== 0
    ) {
      return;
    }

    await this.writeOutput(
      context.editor,
      context.codeBlock,
      context.codeBlock.options.captureOutput ? context.result.stdout : ""
    );
  }

  private async writeOutput(
    editor: vscode.TextEditor,
    codeBlock: CodeBlock,
    stdout: string
  ): Promise<void> {
    const document = editor.document;
    const outputRange = this.findOutputBlockRange(document, codeBlock);
    const outputLines = [outputFence, ...stdout.split("\n"), "```"];
    const outputText = outputLines.join("\n");
    const edit = new vscode.WorkspaceEdit();

    if (outputRange === undefined) {
      edit.insert(
        document.uri,
        new vscode.Position(codeBlock.endLine + 2, 0),
        `\n${outputText}\n`
      );
    } else {
      edit.replace(document.uri, outputRange, outputText);
    }

    await vscode.workspace.applyEdit(edit);
  }

  private findOutputBlockRange(
    document: vscode.TextDocument,
    codeBlock: CodeBlock
  ): vscode.Range | undefined {
    let lineNumber = codeBlock.endLine + 2;

    while (lineNumber < document.lineCount) {
      const trimmedText = document.lineAt(lineNumber).text.trim();
      if (trimmedText.length > 0 && trimmedText !== outputFence) {
        return undefined;
      }

      if (trimmedText === outputFence) {
        let endLine = lineNumber + 1;
        while (
          endLine < document.lineCount &&
          document.lineAt(endLine).text.trim() !== "```"
        ) {
          endLine++;
        }

        if (endLine >= document.lineCount) {
          return undefined;
        }

        return new vscode.Range(
          new vscode.Position(lineNumber, 0),
          new vscode.Position(endLine, document.lineAt(endLine).text.length)
        );
      }

      lineNumber++;
    }

    return undefined;
  }
}
