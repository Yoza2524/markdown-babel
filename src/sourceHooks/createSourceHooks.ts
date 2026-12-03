import { RustMainHook } from "../languages/rust/rustMainHook";
import { SourceHook } from "./sourceHook";

/** 创建默认源码变换钩子链。 */
export function createSourceHooks(): SourceHook[] {
  return [new RustMainHook()];
}
