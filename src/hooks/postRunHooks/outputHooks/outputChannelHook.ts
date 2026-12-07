import { RunContext } from "@/runCell/runContext";
import { Hook } from "@/hooks/hook";

/** 将本次运行的摘要写入 Output 面板（用时 / errors / stdout / stderr / exit code）。 */
export class OutputChannelHook extends Hook {
  supports(context: RunContext): boolean {
    return context.output !== undefined;
  }

  handle(context: RunContext): void {
    // supports 已保证 output 存在
    const { result } = context.output!;
    // run() 的 finally 已调用 timer.stop()，此处 durationMs 必已冻结
    const durationMs = context.timer.durationMs ?? 0;
    const channel = context.dependencies.outputChannel;

    channel.appendLine(`[md-babel] 运行结束（用时 ${durationMs}ms）`);

    if (result.babelerrs.length > 0) {
      channel.appendLine(`errors:\n${result.babelerrs.join("\n")}`);
    }
    channel.appendLine(`stdout:\n${result.stdout || "(空)"}`);
    channel.appendLine(`stderr:\n${result.stderr || "(空)"}`);
    channel.appendLine(`exit code: ${result.exitCode}\n`);
  }
}
