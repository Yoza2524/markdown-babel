import { RunContext } from "@/runCell/runContext";
import { Hook } from "@/hooks/hook";

/** 展示 Output 面板。 */
export class OpenChannelHook extends Hook {

    supports(context: RunContext): boolean {
        // 写回开启时结果已落文档（失败摘要在 mdb-out 块），不自动弹面板抢焦点；
        // write-back=false 时面板是唯一输出面，弹出让用户看到结果
        return !context.codeBlock.options.writeBack;
    }

    handle(context: RunContext): void {
        context.dependencies.outputChannel.show(true);
  }
}
