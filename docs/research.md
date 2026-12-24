# 跨语言混合输入法调研

调研日期为 2026 年 12 月 24 日。以下比较依据项目文档、词表和配置。没有逐一安装竞品，也没有找到它们以 `medianlvbo` 为例的公开测试。表中所说的“未见”仅指列出的资料没有覆盖该情形。

## 先分清三个需求

| 用户输入 | 目标 | 难点 |
| --- | --- | --- |
| `medianlvbo` | 中值滤波 | 同一串拉丁字母要在 `median` 和 `lvbo` 之间切开，前者按英语理解，后者按拼音理解。 |
| `电脑をtsukau` | パソコンを使う | 把中文概念译成日语，保留日语助词，按罗马字找到动词。中文目标下还要调整词序，输出「使用电脑」。 |
| `The train is coming.` | 一句自然的中文或日文 | 整句都是英语，可以交给句子翻译模型。它不必认识连续键入的混合编码。 |

最接近第一、二种体验的是雪星输入法的离线混拼模块。要直接把当前候选翻译后上屏，可以先体验水杉输入法。想测试自己常用的英语技术词与拼音自由组合，可从本项目的离线词库开始。

## 现有项目能做什么

| 项目与一手资料 | 已有能力 | 对本项目的启发与局限 |
| --- | --- | --- |
| [雪星输入法 rime-snomiao](https://github.com/snomiao/rime-snomiao) · [混拼模块说明](https://github.com/snomiao/rime-snomiao/blob/main/settings/README.md) | 可选离线模块收录 114 个词和短语，演示了 `xuekou → 学校`、`owenhewase → お問い合せ`，把对齐的拼音和罗马字片段展开为 ASCII 查找表。 | 最值得先看。预生成适合短而稳定的术语，组合数量随别名数相乘。114 仅是该附加模块的规模。根项目提示需分别核实各方案授权。 |
| [雾凇拼音](https://github.com/iDvel/rime-ice) · [中英混输表](https://github.com/iDvel/rime-ice/blob/main/en_dicts/cn_en.txt) · [方案配置](https://github.com/iDvel/rime-ice/blob/main/rime_ice.schema.yaml) | 词表有 `ipdizhi → IP地址` 一类条目。中英混输作为单独的表翻译器挂载，关闭自动造句。 | 适合在成熟拼音输入法旁边加入术语表。保留 IP 与把 median 译成中值是两种不同的词条设计。 |
| [水杉输入法 Windows](https://github.com/metasequoiaime/msime-windows) · [用户指南](https://github.com/metasequoiaime/msime-docs/blob/main/guides/windows.md) | Windows 输入法，支持日语罗马字模式。开启翻译后可用 Ctrl + Enter 提交高亮候选的译文。 | 适合参考译文上屏、原文回退和快捷键。资料未展示把未分词的英文与拼音串自动切成多种语言。 |
| [KanjiIME](https://github.com/Rmnesia/KanjiIME) | 通过英语词义查询中文或日文候选，可离线选字词，并显示读音。 | 目标语言切换和同义候选值得借鉴。整段按英文查词之外，本项目还要识别拼音、汉字和假名。 |
| [rime-translate](https://github.com/daocatt/rime-translate) | 给 Rime 中文候选附加英语释义，包含离线词库和可选的异步翻译。 | 候选注释适合学习与核义。翻译输入法还需要把译文本身作为可以直接提交的候选。 |
| [WanaKana](https://github.com/WaniKani/WanaKana) · [Mozc](https://github.com/google/mozc) | 前者支持罗马字与假名转换，后者是完整的日语输入引擎。 | 适合生成日语读音和假名汉字转换候选。整串提前转假名会误处理英语和拼音，应先保留多种切分。 |
| [OpenCC](https://github.com/BYVoid/OpenCC) · [Tomoshi 词典数据](https://github.com/tomoshi-app/tomoshi-dict-data) | OpenCC 处理汉字简繁和部分异体字。Tomoshi 的 `cn_contrast` 可查中文词对应的日语候选及辨析。 | 字形转换无法把「电脑」翻成「パソコン」。词义索引可补充这部分。Tomoshi 公开表并不包含完整中文反查索引，导入需逐表检查授权与质量。 |

### 代码和词库如何取舍

- [librime](https://github.com/rime/librime) 与 [librime-lua](https://github.com/hchunhui/librime-lua) 提供跨平台输入引擎和可扩展的翻译器接口。[小狼毫](https://github.com/rime/weasel) 是 Windows 前端。第一版用 Rime 内置码表，安装时无需额外加载 Lua。
- [Chrome Translator API](https://developer.chrome.com/docs/ai/translator-api) 提供按语言对加载的浏览器本地翻译。英语整句模式单独启用，首次可能下载模型。它不会接管混合输入，也不向外部翻译服务提交用户输入。
- 授权需要分层核实。雾凇拼音采用 GPL-3.0，WanaKana 采用 MIT，Mozc 的第三方资源有各自条款，Tomoshi 多数表使用 CC BY-SA 4.0。当前仓库只使用自编词条，没有打包上述项目的代码、词库或模型。

## 本项目的验证与下一步

1. **先测能否组合。** [单元测试](../test/engine.test.js) 移除所有短语提示后再次解码 `medianlvbo`，确认两个词独立工作。还有不在短语表里的 `imagegaussianlvbo`、`radar图像filter`，用于检查新组合。
2. **再测上屏。** [原生测试](../scripts/smoke-rime.cc) 部署两个 Rime 方案，逐个模拟按键，检查空格前没有提前提交、空格后文本完全匹配。网页测试另查系统输入法组字期间的按键冲突。
3. **扩词时优先收集歧义。** 如 `filter` 可以是滤波、滤波器或过滤，`ni` 可以是「你」或「に」。建议保留首选、前五命中、未知片段原样保留率和每次按键延迟的回归集。测试样例应包含从未登记过的词组。
4. **词表长大后再换运行时解码。** 需要在任意桌面应用里组合未登记长串时，可把网页端的词图和短语排序移到 Rime 翻译器，保留静态表覆盖高频短语。要让同一次组合直接接收已上屏的汉字和假名，还需单独设计前端的编辑与重转换交互。
