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
  /** md-babel 前缀围栏参数。 */
  readonly options: Readonly<Record<string, string>>;
}

/** Markdown 开始围栏解析结果。 */
export interface OpeningFence {
  readonly languageId: string;
  readonly options: Record<string, string>;
}
