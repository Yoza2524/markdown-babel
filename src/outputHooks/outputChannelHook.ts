import { OutputHook, OutputHookContext } from "./outputHook";

/** 在需要调试或未启用写回时展示 Output 面板。 */
export class OutputChannelHook implements OutputHook {
  public async handle(context: OutputHookContext): Promise<void> {
    const shouldShow =
      !context.codeBlock.options.writeBack ||
      context.result.exitCode !== 0;

    if (shouldShow) {
      context.outputChannel.show(true);
    }
  }
}
