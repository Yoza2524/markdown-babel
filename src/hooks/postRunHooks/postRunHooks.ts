import { RunContext } from "@/runCell/runContext";
import { Hook } from "@/hooks/hook";
import { OutputChannelHook } from "@/hooks/postRunHooks/outputHooks/outputChannelHook";
import { OpenChannelHook } from "@/hooks/postRunHooks/outputHooks/openChannelHook";
import { WriteBackHook } from "@/hooks/postRunHooks/outputHooks/writeBackHooks";

// 顺序即契约：OutputChannelHook 必须在 OpenChannelHook 之前，保证弹面板时摘要内容已就绪
const POST_RUN_HOOKS: readonly Hook[] = [
  new OutputChannelHook(),
  new OpenChannelHook(),
  new WriteBackHook(),
];
/** 按注册顺序执行输出钩子，直接处理本次运行上下文。 */
export async function applyPostRunHooks(
  runContext: RunContext
): Promise<void> {
  for (const hook of POST_RUN_HOOKS) {
    await hook.dispatch(runContext);
  }
}