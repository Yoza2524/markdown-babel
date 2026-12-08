import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { RunContext } from "@/runCell/runContext";
import { Hook } from "@/hooks/hook";

const resultFencePrefix = "```mdb-result";
const printFencePrefix = "```mdb-print";

function createFence(prefix: string, ts: number): string {
  return `${prefix} ts=${ts}`;
}

/** 区域扫描结果：起点恒为闭围栏下一行；endLine 为已收集区域最后一行（无收集时小于 startLine）。 */
interface OutputRegion {
  startLine: number;
  endLine: number;
}

/** 将执行结果写回 Markdown：mdb-result 必有块 + mdb-print 可选打印块。重复执行时输出区域整段替换。 */
export class WriteBackHook extends Hook {
  supports(context: RunContext): boolean {
    // 成功与失败都写回：result 块必有，失败时承载 babelerrs 摘要
    return context.codeBlock.options.writeBack && context.output !== undefined;
  }

  public async handle(context: RunContext): Promise<void> {
    // supports 已保证 output 存在，这里的 ! 是契约前提
    const { result } = context.output!;
    const { codeBlock } = context;

    // ts 全 run 共享一个值，保证 result 与 print 块一致
    const ts = Math.floor(Date.now() / 1000);

    // result 必有：成功=空块（围栏行与闭合围栏相邻两行），失败=babelerrs 摘要
    const resultLines = [createFence(resultFencePrefix, ts)];
    if (result.exitCode !== 0 && result.babelerrs.length > 0) {
      resultLines.push(...result.babelerrs.join("\n").split("\n"));
    }
    resultLines.push("```");

    // print 可选：参数开启且 stdout 非空（trim 后）才写；空或不写时旧 print 块随整段替换消失
    let printLines: string[] | undefined;
    if (codeBlock.options.print && result.stdout.trim().length > 0) {
      // 剥掉尾部换行，避免 println 的 \n 在闭合围栏前多出一个空行
      const stdout = result.stdout.replace(/\n+$/, "");
      printLines = [createFence(printFencePrefix, ts), ...stdout.split("\n"), "```"];
    }

    await this.writeOutputRegion(
      context.editor.document,
      codeBlock,
      resultLines,
      printLines
    );
  }

  private async writeOutputRegion(
    document: vscode.TextDocument,
    codeBlock: CodeBlock,
    resultLines: string[],
    printLines: string[] | undefined
  ): Promise<void> {
    // 期望区域文本：以空行起（与代码块闭围栏分隔），result 在前、print 在后，块间空行分隔
    const regionLines = ["", ...resultLines];
    if (printLines !== undefined) {
      regionLines.push("", ...printLines);
    }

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

/** 从代码块闭围栏下一行起，收集连续的「空行 | mdb-result 块 | mdb-print 块」，遇第一个其他非空行停止。 */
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

/** 若该行是 mdb-result / mdb-print 开围栏，返回其闭合围栏行号；其余（含找不到闭合的坏块）返回 undefined。 */
function findOutputBlockEnd(
  document: vscode.TextDocument,
  fenceLine: number
): number | undefined {
  const text = document.lineAt(fenceLine).text.trim();
  if (
    !text.startsWith(resultFencePrefix) &&
    !text.startsWith(printFencePrefix)
  ) {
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
