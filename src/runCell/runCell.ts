import * as vscode from "vscode";
import { CodeBlock } from "@/codeDiscoverer/codeBlock";
import { RunContext, RunCellDependencies } from "./runContext";
import { applyPreRunHooks } from "@/hooks/preRunHooks/preRunHooks";
import { applyPostRunHooks } from "@/hooks/postRunHooks/postRunHooks";



// 执行一块代码
export async function runCell(
  dependencies: RunCellDependencies,
  block: CodeBlock | undefined
  ) {
    if (block === undefined)
    {
        vscode.window.showWarningMessage(`未找到待执行的代码!`);
        return;
    }

    // 编辑器守卫上移到入口：CodeLens 点击时编辑器必然存在，此处兜底快捷键/命令面板路径
    const editor = vscode.window.activeTextEditor;
    if (editor === undefined) {
        vscode.window.showWarningMessage("请先打开一个 Markdown 文件");
        return;
    }

    const runBlock = blockAssembly(block);
    const runContext = new RunContext(dependencies, editor, runBlock);

    try{
        // 执行前置钩子
        await applyPreRunHooks(runContext);

        // 执行代码块；必须等待完成，postRunHooks 依赖 runContext.output
        await runContext.run();

        await applyPostRunHooks(runContext);
    } catch (error) {
        // 统一出口：失败不再弹窗，收敛为 babelerrs 走 postRunHooks（Output 面板摘要）
        runContext.stop();

        // output 已存在（如写回阶段异常）时保留真实结果，仅追加报错；不存在才构造合成失败
        if (runContext.output !== undefined) {
            runContext.output.result.babelerrs.push(`[md-babel] 内部异常: ${String(error)}`);
        } else {
            runContext.output = { result: { exitCode: 1, stdout: "", stderr: "", babelerrs: [`[md-babel] 内部异常: ${String(error)}`] } };
        }

        // 补跑输出钩子保证失败也走统一出口；二次异常只记录不再抛出
        try {
            await applyPostRunHooks(runContext);
        } catch (hookError) {
            dependencies.outputChannel.appendLine(`[md-babel] 输出钩子兜底执行失败: ${String(hookError)}`);
        }
    }
    finally {
        runContext.dispose();
    }
}

/** 组织block
 * TODO: 可能在很远很远的未来，在这一步会支持多block联动等功能，那个时候要在校验后要修改生成一个新的block
 */
function blockAssembly(
    block: CodeBlock
) {
    return block;
}
