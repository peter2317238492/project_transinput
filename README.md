# TransInput · 混合翻译输入法

选定中文或日语后，可以混用英文、拼音和日语罗马字。比如键入 `medianlvbo`，按空格输入「中值滤波」。`median` 和 `lvbo` 分别匹配两个词，换成 `gaussianlvbo` 就得到「高斯滤波」。

## Rime 输入方案

下载仓库中的 [rime 目录](rime/)，按[小狼毫安装说明](rime/README.md)启用一个或两个目标语言方案。无需联网或 API 密钥。

| 输入 | 目标 | 首选 |
| --- | --- | --- |
| `medianlvbo` | 中文 | 中值滤波 |
| `signalchuli` | 中文 | 信号处理 |
| `machinelearning` | 中文 | 机器学习 |
| `diannaowotsukau` | 日语 | パソコンを使う |
| `gakkouniiku` | 日语 | 学校に行く |

当前为小词库原型，侧重信号处理和日常表达。Rime 方案使用预生成的字母码表，仅覆盖已登记的词和短语组合。

## 维护

使用 Node.js 20 或更高版本，零 npm 依赖。编辑 [技术词库](src/lexicon.js) 或 [日常词库](src/everyday.js) 后运行以下命令。

```sh
node scripts/export-rime.js
node --test
```

在安装了 `g++` 和 `librime-dev` 的 Ubuntu 上可运行 `bash scripts/smoke-rime.sh`。脚本只在临时目录里部署独立方案。
