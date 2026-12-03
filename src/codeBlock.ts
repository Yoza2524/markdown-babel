/** Markdown 代码块执行参数。 */
export interface CodeBlockOptions {
  /** 是否将结果写回文档。 */
  readonly writeBack: boolean
}

/** Markdown 中解析出的代码块。 */
export interface CodeBlock {
  /** 语言标识，例如 rust。 */
  readonly languageId: string;
  /** 围栏起始行，VS Code 内部从 0 开始。 */
  readonly fenceLine: number;
  /** 代码块第一行。 */
  readonly startLine: number;
  /** 代码块最后一行（不含结束围栏）。 */
  readonly endLine: number;
  /** 源代码。 */
  readonly code: string;
  /** 解析后的执行参数。 */
  readonly options: CodeBlockOptions;
  /** 围栏上的原始键值参数；语义由语言层解释（如 rust 的 main）。 */
  readonly rawOptions: Readonly<Record<string, string>>;
}

/** Markdown 开始围栏解析结果。 */
export interface OpeningFence {
  readonly languageId: string;
  readonly options: CodeBlockOptions;
  readonly rawOptions: Readonly<Record<string, string>>;
}

const defaultOptions: CodeBlockOptions = { 
  writeBack: true,
};

/** 将围栏参数映射为代码块执行参数。 */
export function parseCodeBlockOptions(
  rawOptions: Readonly<Record<string, string>>
): CodeBlockOptions {
  return {
    writeBack: rawOptions["write-back"] !== "false",
  };
}
