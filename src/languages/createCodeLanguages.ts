import * as vscode from "vscode";
import { CodeLanguage } from "./codeLanguage";
import { RustLanguage } from "./rust/rustLanguage";

/** 创建默认语言支持注册表。 */
export function createCodeLanguages(
  outputChannel: vscode.OutputChannel
): Map<string, CodeLanguage> {
  const languages = new Map<string, CodeLanguage>();
  const rustLanguage = new RustLanguage(outputChannel);
  languages.set(rustLanguage.languageId, rustLanguage);

  return languages;
}
