import * as vscode from "vscode";
import { CodeLanguage } from "./codeLanguage";
import { RustLanguage } from "./rust/rustLanguage";
import { ExecutionResult } from "./codeExecutor";

/** 创建默认语言支持注册表。 */
const LANGUAGES = [
  RustLanguage
];

const SUPPORTED_LANGUAGES = new Map<string, CodeLanguage>();

/** 获取语言支持；未注册时返回 undefined。 */
export function getCodeLanguage(
  languageId: string
): CodeLanguage | undefined {
  return SUPPORTED_LANGUAGES.get(languageId);
}

export function isSupported(
  languageId: string
) : boolean {
  return SUPPORTED_LANGUAGES.has(languageId);
}

export function initCodeLanguages(
  outputChannel: vscode.OutputChannel
): void {
  LANGUAGES.forEach(element => {
    const language = new element(outputChannel);
    SUPPORTED_LANGUAGES.set(language.languageId, language);
  });
}

export function executeCode(
  languageId : string,
  code : string) 
  : Promise<ExecutionResult>{
  if (!isSupported(languageId)) {
    throw new Error(`不支持的语言: ${languageId}`);
  }
  const language = getCodeLanguage(languageId);
  if (!language) {
    throw new Error(`未找到语言支持: ${languageId}`);
  }
  return language.executor.execute(code);
}

