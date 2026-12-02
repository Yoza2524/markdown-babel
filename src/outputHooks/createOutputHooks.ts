import { OutputHook } from "./outputHook";
import { OutputChannelHook } from "./outputChannelHook";
import { WriteBackHook } from "./writeBackHook";

/** 创建默认输出钩子链。 */
export function createOutputHooks(): OutputHook[] {
  return [new OutputChannelHook(), new WriteBackHook()];
}
