import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { RunContext } from "@/runCell/runContext";
import { Hook } from "@/hooks/hook";

const outputFencePrefix = "```mdb-out";

function createOutputFence(ts: number): string {
  return `${outputFencePrefix} ts=${ts}`;
}

/** 区域扫描结果：起点恒为闭围栏下一行；endLine 为已收集区域最后一行（无收集时小于 startLine）。 */
interface OutputRegion {
  startLine: number;
  endLine: number;
}

/** 将执行结果写回 Markdown：mdb-out 块必现，失败=报错摘要，成功=stdout。重复执行时输出区域整段替换。 */
export class WriteBackHook extends Hook {
  supports(context: RunContext): boolean {
    // 成功与失败都写回：块必现，失败时承载报错摘要
    return context.codeBlock.options.writeBack && context.output !== undefined;
  }

  public async handle(context: RunContext): Promise<void> {
    // supports 已保证 output 存在，这里的 ! 是契约前提
    const { result } = context.output!;
    const { codeBlock } = context;

    const ts = Math.floor(Date.now() / 1000);

    // 块内容：失败=babelerrs 摘要；成功=stdout（剥尾部换行，空 stdout 保留空块）
    const outLines = [createOutputFence(ts)];
    if (result.exitCode !== 0) {
      if (result.babelerrs.length > 0) {
        outLines.push(...result.babelerrs.join("\n").split("\n"));
      }
    } else {
      const stdout = result.stdout.replace(/\n+$/, "");
      if (stdout.length > 0) {
        outLines.push(...stdout.split("\n"));
      }
    }
    outLines.push("```");

    await this.writeOutputRegion(context.editor.document, codeBlock, outLines);
  }

  private async writeOutputRegion(
    document: vscode.TextDocument,
    codeBlock: CodeBlock,
    outLines: string[]
  ): Promise<void> {
    // 期望区域文本：以空行起（与代码块闭围栏分隔）
    const regionLines = ["", ...outLines];

    const region = collectOutputRegion(document, codeBlock);
    const edit = new vscode.WorkspaceEdit();

    if (region.endLine >= region.startLine) {
      // 已收集到区域：整段替换；区域后方仍有内容时补一个尾空行
      const contentFollows = region.endLine < document.lineCount - 1;
      const text = contentFollows
        ? [...regionLines, ""].join("\n")
        : regionLines.join("\n");
      edit.replace(
        document.uri,
        new vscode.Range(
          new vscode.Position(region.startLine, 0),
          new vscode.Position(
            region.endLine,
            document.lineAt(region.endLine).text.length
          )
        ),
        text
      );
    } else if (region.startLine < document.lineCount) {
      // 无已收集区域且该行存在（手写行）：插到手写行前，含区域尾空行
      const text = [...regionLines, ""].join("\n") + "\n";
      edit.insert(document.uri, new vscode.Position(region.startLine, 0), text);
    } else {
      // 文档在闭围栏处结束：追加到文档末尾，不加尾空行
      const lastLine = document.lineAt(document.lineCount - 1);
      edit.insert(
        document.uri,
        new vscode.Position(lastLine.lineNumber, lastLine.text.length),
        "\n" + regionLines.join("\n")
      );
    }

    await vscode.workspace.applyEdit(edit);
  }
}

/** 从代码块闭围栏下一行起，收集连续的「空行 | mdb-out 块」，遇第一个其他非空行停止。 */
function collectOutputRegion(
  document: vscode.TextDocument,
  codeBlock: CodeBlock
): OutputRegion {
  const startLine = codeBlock.endLine + 2;
  // 尚无收集时 endLine < startLine
  let endLine = startLine - 1;

  let lineNumber = startLine;
  while (lineNumber < document.lineCount) {
    const trimmedText = document.lineAt(lineNumber).text.trim();

    if (trimmedText.length === 0) {
      endLine = lineNumber;
      lineNumber++;
      continue;
    }

    const blockEnd = findOutputBlockEnd(document, lineNumber);
    if (blockEnd === undefined) {
      break;
    }

    endLine = blockEnd;
    lineNumber = blockEnd + 1;
  }

  return { startLine, endLine };
}

/** 若该行是 mdb-out 开围栏，返回其闭合围栏行号；其余（含找不到闭合的坏块）返回 undefined。 */
function findOutputBlockEnd(
  document: vscode.TextDocument,
  fenceLine: number
): number | undefined {
  const text = document.lineAt(fenceLine).text.trim();
  if (!text.startsWith(outputFencePrefix)) {
    return undefined;
  }

  let endLine = fenceLine + 1;
  while (
    endLine < document.lineCount &&
    document.lineAt(endLine).text.trim() !== "```"
  ) {
    endLine++;
  }

  // 找不到闭合的坏块视为普通文本，保守不收集
  if (endLine >= document.lineCount) {
    return undefined;
  }

  return endLine;
}
