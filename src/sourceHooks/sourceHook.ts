import { CodeBlock } from "../codeBlock";

/** 执行前源码变换钩子的上下文。 */
export interface SourceHookContext {
  readonly codeBlock: CodeBlock;
  /** 待变换源码；多个钩子时为上一个钩子的输出。 */
  readonly code: string;
}

/** 执行前源码变换钩子，与输出钩子对称；用于 fn main 拼接等语言惯例处理。 */
export interface SourceHook {
  /** 适用语言；省略表示适用于所有语言。 */
  readonly languageId?: string;
  /** 返回变换后的源码。 */
  transform(context: SourceHookContext): string;
}
