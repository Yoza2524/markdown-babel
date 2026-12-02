import { CodeBlock } from "../codeBlock";
import { CodeExecutor } from "../executors/codeExecutor";

/**
 * 语言支持描述。
 *
 * 后端类比：类似 Java 中的模块门面接口。
 * 一个语言可以组合解析规则、CodeLens 展示和执行策略。
 */
export interface CodeLanguage {
  readonly languageId: string;
  readonly executor: CodeExecutor;
}
