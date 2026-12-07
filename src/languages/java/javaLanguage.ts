import * as vscode from "vscode";
import { CodeLanguage } from "../codeLanguage";
import { JavaExecutor } from "./javaExecutor";

/** Java 语言支持。 */
export class JavaLanguage implements CodeLanguage {
  public readonly languageId = "java";
  public readonly executor: JavaExecutor;

  public constructor(outputChannel: vscode.OutputChannel) {
    this.executor = new JavaExecutor(outputChannel);
  }
}
