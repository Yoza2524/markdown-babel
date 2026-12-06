import { RunContext } from "@/runCell/runContext";

/**
 * 运行钩子，在任意时刻处理上下文中的内容
 */
export abstract class Hook {
  /* supports方法，hook需要在当前场景下启用时返回true */
  abstract supports(context: RunContext): boolean; 

  /** hook内容 */
  abstract handle(context: RunContext) : Promise<void> | void;

  readonly dispatch = (context: RunContext) : Promise<void> | void => {
    if (this.supports(context)) return this.handle(context);
  };
}