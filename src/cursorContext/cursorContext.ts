import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { parseCodeBlocks, findBlockAt } from "@/codeDiscoverer/codeBlockParser";

/** 键位 when 子句引用的自定义上下文键：光标是否位于受支持的代码块内。 */
export const cursorInCodeBlockContextKey = "mdBabel.cursorInCodeBlock";

/** 按文档缓存的解析结果；version 变化即失效。 */
interface ParsedDocument {
  readonly version: number;
  readonly blocks: readonly CodeBlock[];
}

/**
 * 维护 mdBabel.cursorInCodeBlock 上下文键，供键位 when 子句判断。
 *
 * 光标在受支持代码块内（含围栏行）时为 true，否则为 false。
 * 所有判定以当前活动编辑器的光标为准；解析结果按 (uri, version) 缓存，
 * 光标移动只重跑定位，文档编辑后才重新解析。
 */
export function registerCursorContext(): vscode.Disposable {
  const cache = new Map<string, ParsedDocument>();

  const setCursorInCodeBlock = (value: boolean): void => {
    void vscode.commands.executeCommand(
      "setContext",
      cursorInCodeBlockContextKey,
      value
    );
  };

  const getBlocks = (document: vscode.TextDocument): readonly CodeBlock[] => {
    const key = document.uri.toString();
    const cached = cache.get(key);
    if (cached !== undefined && cached.version === document.version) {
      return cached.blocks;
    }
    const blocks = parseCodeBlocks(document);
    cache.set(key, { version: document.version, blocks });
    return blocks;
  };

  /** 按活动编辑器重算上下文键；无活动编辑器或非 Markdown 时显式复位为 false。 */
  const recompute = (): void => {
    const editor = vscode.window.activeTextEditor;
    if (editor === undefined || editor.document.languageId !== "markdown") {
      setCursorInCodeBlock(false);
      return;
    }
    const block = findBlockAt(getBlocks(editor.document), editor.selection.active.line);
    setCursorInCodeBlock(block !== undefined);
  };

  const subscriptions = [
    // 分屏中非活动编辑器的光标变动不应刷新活动编辑器的上下文
    vscode.window.onDidChangeTextEditorSelection((event) => {
      if (event.textEditor === vscode.window.activeTextEditor) {
        recompute();
      }
    }),
    // 该事件对所有文档触发（含 Output 面板等非文件文档），只响应活动 Markdown 文档
    vscode.workspace.onDidChangeTextDocument((event) => {
      const editor = vscode.window.activeTextEditor;
      if (
        editor !== undefined &&
        event.document === editor.document &&
        event.document.languageId === "markdown"
      ) {
        recompute();
      }
    }),
    // 切换编辑器（含切换到 undefined）无条件重算，保证上下文不残留
    vscode.window.onDidChangeActiveTextEditor(() => recompute()),
    vscode.workspace.onDidCloseTextDocument((document) => {
      cache.delete(document.uri.toString());
    }),
  ];

  // 激活初始化：插件按 onLanguage:markdown 懒激活，恢复会话时活动编辑器已就位，
  // onDidChangeActiveTextEditor 不会在激活瞬间触发；不手动重算一次，
  // 上下文键为 undefined，光标已在块内按快捷键会穿透到内置行为。
  recompute();

  return vscode.Disposable.from(...subscriptions);
}
