import { RunContext } from "@/runCell/runContext";
import { Hook } from "../hook";
import { RustMainHook } from "../../languages/rust/rustMainHook";


const PRE_RUN_HOOKS: readonly Hook[] = [
  new RustMainHook(),
];

/** 按注册顺序执行源码钩子，直接处理本次运行上下文。 */
export async function applyPreRunHooks(
  runContext: RunContext
): Promise<void> {
  for (const hook of PRE_RUN_HOOKS) {
    await hook.dispatch(runContext);
  }
}