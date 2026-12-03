import { RunContext } from "@/runContext";
import { Hook } from "@/hooks/hook";
import { OpenChannelHook } from "@/hooks/postRunHooks/outputHooks/openChannelHook"
import { WriteBackHook } from "@/hooks/postRunHooks/outputHooks/writeBackHooks"

const POST_RUN_HOOKS: readonly Hook[] = [
  new OpenChannelHook(),
  new WriteBackHook(),
];
/** 按注册顺序执行源码钩子，直接处理本次运行上下文。 */
export async function applyPostRunHooks(
  runContext: RunContext
): Promise<void> {
  for (const hook of POST_RUN_HOOKS) {
    await hook.dispatch(runContext);
  }
}