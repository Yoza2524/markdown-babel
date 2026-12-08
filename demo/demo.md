# Demo

## 正常运行

```rust
fn main() {
    println!("hello");
}
```

## 正常运行输出到控制台（write-back=false）

```rust md-babel.write-back=false
println!("我只出现在 Output 面板，不写回文档");
```

## 关闭打印块（md-babel.print=false）

预期：stdout 不写回打印块（无 `mdb-print` 块），但 `mdb-result` 空块仍写回；打印内容仍进 Output 面板。

```rust md-babel.print=false
println!("我只出现在 Output 面板，不写回打印块");
```

## 自动拼接 main（无需手写 fn main）

```rust
let x = 40;
println!("x + 2 = {}", x + 2);
```

## 编译错误

预期：babelerrs 为「命令 rustc 失败（退出码 1），诊断详情见 Output 面板」（无临时路径、不与 stderr 重叠），rustc 诊断在 stderr 段；错误摘要写回 `mdb-result` 块（print 块不出现）。

```rust
fn main() {
    let x: i32 = "string";
}
```

## Rust 运行超时（babelerrs 超时提示）

预期：运行 10 秒后超时终止，babelerrs 为 `[md-babel] 运行超时`（单条，无缓存提示）；错误摘要写回 `mdb-result` 块。注意：点击运行会占用 10 秒。

```rust
fn main() {
    loop {}
}
```

## Java 正常运行

约定：`MdBabelMain` 须为代码块中第一个类且含 main（JEP 330 单文件源码启动，需 JDK 11+）。

```java
public class MdBabelMain {
    public static void main(String[] args) {
        System.out.println("hello");
    }
}
```

## Java 编译错误

预期：babelerrs 为「命令 java 失败（退出码 1），诊断详情见 Output 面板」，javac 诊断在 stderr 段；错误摘要写回 `mdb-result` 块（print 块不出现）。

```java
public class MdBabelMain {
    public static void main(String[] args) {
        String x = 1;
    }
}
```

## Java 边界：第一个类不含 main（启动失败，错误可见不静默）

JEP 330 执行源文件第一个顶层类且该类必须含 main，不是跳过找下一个。

```java
class Helper {
    int x;
}

public class MdBabelMain {
    public static void main(String[] args) {
        System.out.println("不会执行到这里");
    }
}
```

## Java 依赖验证（//DEPS 经 jbang 分流）

块内含 `//DEPS` 时经 jbang 执行（需安装 jbang，超时 30s；首次拉取依赖较慢，之后走缓存）。jbang 内部走 javac，强制 public 类名与文件名一致，因此 `//DEPS` 路径下类必须叫 `MdBabelMain`。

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

## Java 依赖坐标错误（jbang 解析失败，错误可见不静默）

预期：babelerrs 为「命令 jbang 失败（退出码 N），诊断详情见 Output 面板」，jbang 解析诊断在 stderr 段；错误摘要写回 `mdb-result` 块（print 块不出现）。

```java
//DEPS com.example.nonexistent:no-such-artifact:9.9.9
public class MdBabelMain {
    public static void main(String[] args) {
        System.out.println("不会执行到这里");
    }
}
```

## python

```python
print("hello")
```
