import { RunContext } from "@/runContext";
import { Hook } from "@/hooks/hook";

/** 展示 Output 面板。 */
export class OpenChannelHook extends Hook {

    supports(context: RunContext): boolean {
        return !context.codeBlock.options.writeBack || context.output?.result.exitCode !== 0;

    }

    handle(context: RunContext): void {
        context.output?.outputChannel.show(true);
  }
}
