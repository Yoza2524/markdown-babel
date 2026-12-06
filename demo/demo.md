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

```rust md-babel.output-format=text
fn main() {
    let x: i32 = "string";
}
```

## python

```python
print("hello")
```
