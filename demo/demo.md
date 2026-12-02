# Demo

## 正常运行

```rust md-babel.output-format=text md-babel.write-back=true md-babel.capture-output
fn main() {
    println!("hello");
}
```

```md-babel-output
hello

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
