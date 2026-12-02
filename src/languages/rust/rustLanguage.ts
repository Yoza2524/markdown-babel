import * as vscode from "vscode";
import { CodeLanguage } from "../codeLanguage";
import { RustExecutor } from "../../executors/rust/rustExecutor";

/**
 * Rust 语言支持。
 */
export class RustLanguage implements CodeLanguage {
  public readonly languageId = "rust";
  public readonly executor: RustExecutor;

  public constructor(outputChannel: vscode.OutputChannel) {
    this.executor = new RustExecutor(outputChannel);
  }
}
