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

## 自动拼接 main（无需手写 fn main）

```rust
let x = 40;
println!("x + 2 = {}", x + 2);
```

## 编译错误

```rust
fn main() {
    let x: i32 = "string";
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
