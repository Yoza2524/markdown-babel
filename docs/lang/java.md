# Java

## 环境要求

- 默认路径（无 `//DEPS`）：JDK 11+ 在 PATH 中（`java -version` 验证）。
- 依赖路径（含 `//DEPS`）：`jbang` 在 PATH 中（`jbang --version` 验证），jbang 使用 PATH 中的 JDK。

## 运行方式（智能分流）

- 不含 `//DEPS`：`java MdBabelMain.java` 单文件源码启动（JEP 330），编译与运行在同一进程，超时 10 秒（覆盖编译 + 运行 + JVM 冷启动）。
- 含 `//DEPS <groupId>:<artifactId>:<version>`：经 jbang 执行，超时 30 秒。`//DEPS` 可多行累加，由 jbang 汇总解析。首次拉取依赖较慢（实测 gson 首拉约 7 秒，受网络影响），之后命中 jbang 缓存明显变快（约 1 秒）。
- 分流按行检测 `//DEPS`（行首允许空白），实现于 `JavaExecutor`（`detectDeps` 具名导出，见 `src/languages/java/javaExecutor.ts`）。
- 已知限制：字符串字面量或块注释中独立成行的 `//DEPS` 会误触发 jbang 路径——后果仅是更慢，结果不受影响。

## 快速示例

无 `//DEPS`：单文件源码启动，类名无需与文件名一致（示例按约定命名 `MdBabelMain`，且第一个类须含 `main`）：

```java
public class MdBabelMain {
    public static void main(String[] args) {
        System.out.println("hello, mdbb!");
    }
}
```

```mdb-print ts=1796653215
hello, mdbb!
```

含 `//DEPS`：自动经 jbang 解析依赖（首次拉包较慢，之后走缓存）：

```java
//DEPS com.google.code.gson:gson:2.10.1
import com.google.gson.Gson;
import java.util.Map;

public class MdBabelMain {
    public static void main(String[] args) {
        System.out.println(new Gson().toJson(Map.of("deps", "ok")));
    }
}
```

```mdb-print ts=1796653361
{"deps":"ok"}
```

完整示例（含坏坐标等错误路径）见 [demo/demo.md](../../demo/demo.md)。

## 类约定

- 临时文件固定命名 `MdBabelMain.java`，约定块内第一个类为 `MdBabelMain` 且含 `main`。
- JEP 330：`java X.java` 执行源文件**第一个顶层类**且该类**必须**含 `main`，不是跳过无 main 的类找下一个；单文件模式豁免 public 类名与文件名匹配。
- jbang 路径下类名是**硬约束**：jbang 内部走 javac，强制 public 类名与文件名一致——`//DEPS` 路径下类必须叫 `MdBabelMain`。

## 错误与输出

- 执行结果写回文档（`md-babel.write-back=false` 关闭）：`mdb-result` 结果块必有（成功空块、失败报错摘要），`mdb-print` 打印块可经 `md-babel.print=false` 关闭；失败时同时弹出 Output 面板（与 Rust 一致）。
- 依赖坐标错误：jbang 解析失败非零退出，错误出现在 Output 面板与 babelerrs，不静默。
- 运行超时：babelerrs 为 `[md-babel] 运行超时`。

## 后续规划

见 `docs/TODO.md`「Java 运行核心」节：围栏参数 `md-babel.deps`、front-matter 引擎切换（jbang / plain / maven）、跨块复用与项目挂载、jbang 未安装 ENOENT 报错可读性、30s 超时参数化等。
