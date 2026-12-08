import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { RunContext } from "@/runCell/runContext";
import { Hook } from "@/hooks/hook";

const outputFencePrefix = "```mdb-out";

function createOutputFence(): string {
  // 秒级 Unix 时间戳仅作信息展示，块匹配只靠前缀 startsWith
  const ts = Math.floor(Date.now() / 1000);
  return `${outputFencePrefix} ts=${ts}`;
}

/** 将执行结果写回 Markdown。重复执行时替换已有输出块。 */
export class WriteBackHook extends Hook {
  supports(context: RunContext): boolean {
    return context.codeBlock.options.writeBack && context.output?.result.exitCode === 0
  }

  public async handle(context: RunContext): Promise<void> {
    // supports 已保证 output 存在且 exitCode === 0，这里的 ! 是契约前提
    await this.writeOutput(
      context.editor,
      context.codeBlock,
      context.output!.result.stdout
    );
  }

  private async writeOutput(
    editor: vscode.TextEditor,
    codeBlock: CodeBlock,
    stdout: string
  ): Promise<void> {
    const document = editor.document;
    const outputRange = this.findOutputBlockRange(document, codeBlock);
    const outputFence = createOutputFence();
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
      if (trimmedText.length > 0 && !trimmedText.startsWith(outputFencePrefix)) {
        return undefined;
      }

      if (trimmedText.startsWith(outputFencePrefix)) {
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
