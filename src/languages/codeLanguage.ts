import { CodeExecutor } from "../executors/codeExecutor";

/** 单个语言的插件支持定义。 */
export interface CodeLanguage {
  readonly languageId: string;
  readonly executor: CodeExecutor;
}
