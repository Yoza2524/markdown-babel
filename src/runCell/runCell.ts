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
    const runBlock = blockAssembly(block);

    const runContext = new RunContext(dependencies, runBlock);

    try{
        // 执行前置钩子
        await applyPreRunHooks(runContext);

        // 执行代码块；必须等待完成，postRunHooks 依赖 runContext.output
        await runContext.run();

        await applyPostRunHooks(runContext);
    } catch (error) {
        
        await vscode.window.showErrorMessage(
            `[md-babel] 内部异常: ${String(error)}`
        );
        runContext.output?.result.babelerrs.push(String(error));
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
