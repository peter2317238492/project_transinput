# TransInput · 混合翻译输入法

选定中文或日语后，可以混用英文、拼音、汉字、假名和日语罗马字。键入 **`medianlvbo`**，按空格输入 **中值滤波**。其中 `median` 按英语理解，`lvbo` 按拼音理解。把前半段换成 `gaussian`，就得到「高斯滤波」。

![网页输入 medianlvbo 时，显示英语 median 和拼音 lvbo 两段，首选为中值滤波](docs/demo.png)

**[现有项目调研](docs/research.md) · [小狼毫安装说明](rime/README.md) · [自动化测试](https://github.com/peter2317238492/project_transinput/actions)**

## 直接试用

1. 在仓库主页点击 **Code → Download ZIP**，解压后双击 [index.html](index.html)。保留旁边的 `src` 文件夹。无需服务器、Node.js 或 API 密钥。
2. 网页默认已选中 `medianlvbo`。按空格把首选写入下方编辑区，或点选示例切换目标语言。结果支持编辑和复制。网页只在本页内输入。
3. 要在记事本等应用直接打字，按[安装说明](rime/README.md)把 `rime/` 下的方案添加到小狼毫，选中「TransInput · 中文」或「TransInput · 日本語」。

| 网页输入 | Rime 连续键入 | 目标 | 首选 |
| --- | --- | --- | --- |
| `medianlvbo` | `medianlvbo` | 中文 | 中值滤波 |
| `gaussian滤波` | `gaussianlvbo` | 中文 | 高斯滤波 |
| `signalchuli` | `signalchuli` | 中文 | 信号处理 |
| `machine learning` | `machinelearning` | 中文 | 机器学习 |
| `电脑をtsukau` | `diannaowotsukau` | 日语 | パソコンを使う |
| `学校にiku` | `gakkouniiku` | 日语 | 学校に行く |
| `今天はii天気` | `jintianwaiitenki` | 日语 | 今日はいい天気 |

网页混合模式用 **空格** 确认、**↑ / ↓** 切换、**1–5** 选词、**Enter** 保留原文、**Esc** 取消。输入英文词间的空格可以用 Shift + 空格，也可以直接粘贴整段。

## 当前范围

- **网页混合输入** 使用自编的 200 个词条、100 个短语，侧重信号处理和日常表达。最多输入 128 个 UTF-16 代码单元。可以临时组合 `imagegaussianlvbo` 这类未预先登记的短语。未识别的片段尽量保留原文，短编码可能有歧义。
- **Rime 方案** 使用预生成的小写字母码表，覆盖内置词条和已登记短语的别名组合。可以在系统输入法里选词，暂不在同一次组字里直接接收汉字或假名。
- **网页英文整句** 可按需启用浏览器的 [Translator API](https://developer.chrome.com/docs/ai/translator-api)，将普通英文翻为中文或日文。浏览器需要支持对应语言对，首次可能联网下载语言包。切换到英文整句后用 Enter 提交译文，Shift + Enter 保留原文。混合输入始终独立工作。
- **数据处理** 混合词库和 Rime 码表均在本地运行。页面不保存输入记录，不把按键发给翻译服务器，刷新后编辑区清空。

## 如何添加术语

[技术词库](src/lexicon.js) 和 [日常词库](src/everyday.js) 都用七列表示词义和别名。多个别名以 `|` 分隔。中文和日文输出本身也能作为网页查询键。下面是已有的两行。

```js
// ID、中文、日文、英语、拼音、罗马字、假名
['median', '中值', 'メディアン', 'median', 'zhongzhi', 'median', 'めでぃあん'],
['filter', '滤波', 'フィルタリング', 'filter|filtering', 'lvbo|lubo', 'firutaringu', 'ふぃるたりんぐ'],
```

在 `phrases` 中用 `['median filter', '中值滤波', 'メディアンフィルタ']` 指定整词首选。每一段都可以替换成自己的别名。日语中有助词、语序变化的短语也在这里写出自然译文。

[网页解码器](src/engine.js) 在每个位置查找可匹配的词，用词义 ID 匹配短语，再从后向前比较切分路径。先减少无法解释的字符，再按整词、词表顺序等排序，每个位置最多保留八条。完整短语优先展示。即使移除短语表，网页仍能由两个独立词条合成「中值滤波」。[Rime 导出器](scripts/export-rime.js) 则提前展开字母别名，按权重生成两套码表。

## 构建与验证

使用 Node.js 20 或更高版本，零 npm 依赖。编辑词库后在项目根目录运行以下命令。

```sh
node scripts/export-rime.js  # 更新 rime/ 下的四个 YAML 文件
node scripts/build.js        # 生成可独立打开的 dist/TransInput.html
node --test                  # 检查分词、排序和每个 Rime 编码的首选
```

在安装了 `g++` 和 `librime-dev` 的 Ubuntu 上运行 `bash scripts/smoke-rime.sh`。脚本只在临时目录部署独立方案，向真实的 librime 逐个发送按键并比较空格上屏内容。

已安装 Python、Playwright 和 Chromium 时，可在构建后运行 `python scripts/smoke-web.py`。测试覆盖桌面与窄屏、选词、系统输入法组字、离线运行，以及模拟翻译接口的异步返回顺序。它不会下载语言模型。
