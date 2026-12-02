/** Markdown 代码块执行参数。 */
export interface CodeBlockOptions {
  /** 输出格式，当前仅支持 text。 */
  readonly outputFormat: string;
  /** 是否将结果写回文档。 */
  readonly writeBack: boolean;
  /** 是否捕获 stdout；默认为 true。 */
  readonly captureOutput: boolean;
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
}

/** Markdown 开始围栏解析结果。 */
export interface OpeningFence {
  readonly languageId: string;
  readonly options: CodeBlockOptions;
}

const defaultOptions: CodeBlockOptions = {
  outputFormat: "text",
  writeBack: false,
  captureOutput: true,
};

/** 将围栏参数映射为代码块执行参数。 */
export function parseCodeBlockOptions(
  rawOptions: Readonly<Record<string, string>>
): CodeBlockOptions {
  return {
    outputFormat: rawOptions["output-format"] ?? defaultOptions.outputFormat,
    writeBack: rawOptions["write-back"] === "true",
    captureOutput: rawOptions["capture-output"] !== "false",
  };
}
