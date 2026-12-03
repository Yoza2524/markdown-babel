import * as vscode from "vscode";
import { CodeBlock } from "./codeBlock";
import { RunContext, createRunContext } from "./runContext";

export const stopAllRunsCommandId = "md-babel.stopAll";

/** 管理运行中的会话：同一代码块的并发去重 + 状态栏取消入口。 */
export class RunManager implements vscode.Disposable {
  /** key 为 `文档 URI + 围栏行号`，用于识别同一个代码块。 */
  private readonly activeRuns = new Map<string, RunContext>();
  private readonly statusBarItem: vscode.StatusBarItem;
  private readonly stopAllCommand: vscode.Disposable;

  public constructor() {
    this.statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left,
      100
    );
    this.statusBarItem.name = "Markdown Babel";
    this.statusBarItem.tooltip = "停止所有运行中的代码块";
    this.statusBarItem.command = stopAllRunsCommandId;
    this.stopAllCommand = vscode.commands.registerCommand(
      stopAllRunsCommandId,
      () => {
        for (const runContext of this.activeRuns.values()) {
          runContext.cancel();
        }
      }
    );
  }

  /** 开始一次运行；同一代码块已在运行时返回 undefined（并发去重）。 */
  public start(key: string, codeBlock: CodeBlock): RunContext | undefined {
    if (this.activeRuns.has(key)) {
      return undefined;
    }

    const runContext = createRunContext(key, codeBlock);
    this.activeRuns.set(key, runContext);
    this.updateStatusBar();
    return runContext;
  }

  /** 结束一次运行并冻结用时；仅移除当前会话，避免误删新会话。 */
  public finish(runContext: RunContext): void {
    runContext.markFinished();
    if (this.activeRuns.get(runContext.key) === runContext) {
      this.activeRuns.delete(runContext.key);
    }
    this.updateStatusBar();
  }

  /** 插件停用时取消所有运行并释放 UI 与命令资源。 */
  public dispose(): void {
    for (const runContext of this.activeRuns.values()) {
      runContext.cancel();
    }
    this.stopAllCommand.dispose();
    this.statusBarItem.dispose();
  }

  /** 根据运行中任务数量更新状态栏展示。 */
  private updateStatusBar(): void {
    if (this.activeRuns.size === 0) {
      this.statusBarItem.hide();
      return;
    }

    this.statusBarItem.text = `$(sync~spin) md-babel 运行中 ×${this.activeRuns.size}`;
    this.statusBarItem.show();
  }
}
