import * as vscode from "vscode";

export const helloCommandId = "md-babel.hello";

/** 注册 Hello 命令。 */
export function registerHelloCommand(): vscode.Disposable {
  return vscode.commands.registerCommand(helloCommandId, async () => {
    await vscode.window.showInformationMessage(
      "Markdown Babel: 插件入口已激活"
    );
  });
}
