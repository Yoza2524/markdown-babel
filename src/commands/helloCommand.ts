import * as vscode from "vscode";

export const helloCommandId = "md-babel.hello";

/** 注册 Hello 命令。 */
export function registerHelloCommand(): vscode.Disposable {
  return vscode.commands.registerCommand(helloCommandId, async () => {
    await vscode.window.showInformationMessage(
      "Markdown Babel: Hello I'm markdown-babel: https://github.com/Yoza2524/markdown-babel"
    );
  });
}
