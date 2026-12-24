# 在小狼毫中使用 TransInput

这两套独立的 Rime 方案直接使用离线码表，无需 Node.js、Lua 插件或翻译服务。输入时只用小写英文字母，拼音、英文和日语罗马字可连写。空格确认候选，回车保留原始字母，Esc 取消。

| 选择方案 | 连续键入 | 预期首选 |
| --- | --- | --- |
| TransInput · 中文 | `medianlvbo` | 中值滤波 |
| TransInput · 中文 | `medianfilter` | 中值滤波 |
| TransInput · 中文 | `gaussianlvbo` | 高斯滤波 |
| TransInput · 日本語 | `diannaowotsukau` | パソコンを使う |
| TransInput · 日本語 | `gakkouniiku` | 学校に行く |

**范围**　这两套方案只收录内置单词及已登记短语的字母组合。要直接输入混合汉字、假名和罗马字的 `电脑をtsukau`，请使用项目中的网页演示。Rime 版可以分次选词，无法自动翻译任意新句子。

## 手动启用

1. 安装好 [小狼毫](https://rime.im/download/) 后，从 Windows 开始菜单的「小狼毫输入法」打开「用户文件夹」，默认位置为 `%APPDATA%\Rime`。先备份已有的 `default.custom.yaml` 和任何同名文件。请在用户文件夹根目录操作，保留安装目录和 `build` 中的文件原样。
2. 把本目录的 `transinput_zh.schema.yaml`、`transinput_zh.dict.yaml`、`transinput_ja.schema.yaml`、`transinput_ja.dict.yaml` 复制进去。只用一种语言时，可以只复制对应的一对文件，下一步也只加对应的一行。
3. 在用户文件夹中编辑 UTF-8 的 `default.custom.yaml`。如果已有 `patch` 下的 `schema_list` 或 `"schema_list/+"`，把下方的两行 `- schema` 追加到原列表。仅有 `patch` 时，在已有 `patch` 下添加 `"schema_list/+"` 及两行内容。没有此文件时再用下面的完整片段创建。保留已有输入方案，避免重复键名。

   ```yaml
   patch:
     "schema_list/+":
       - schema: transinput_zh
       - schema: transinput_ja
   ```

4. 右键单击小狼毫托盘图标，选择「重新部署」。完成后打开记事本，切换到小狼毫，按 F4 或 Ctrl 加反引号键，在方案选单中选择目标语言。关闭 ASCII 模式，按上表测试。

如未看到新方案，先检查文件后缀是否被附加了 `.txt`、YAML 是否用空格缩进、每套方案的两个文件是否都在用户文件夹根目录。要撤销，可移除本次添加的方案列表项和复制的文件，恢复同名文件的备份，再重新部署。

## 维护词库

编辑 [src/lexicon.js](../src/lexicon.js)，在项目根目录运行以下命令。生成器只写入仓库内的四个 YAML 文件。更新小狼毫时需要重新复制这四个文件并部署。

```sh
node scripts/export-rime.js
node --test test/rime.test.js
```

生成器把每条短语中各成员的纯字母别名逐项组合并转成小写。例如 `median` 可与 `filter`、`lvbo` 组合。相同编码先排短语，再排单词，同类按词库顺序排列，相同输出只保留最高权重。目标语言没有译文时跳过该条。每段编码最长 64 个字母，每条最多展开 8192 种组合，超过限制会报错。测试会核对首选、排序及生成文件是否与词库一致。

配置依据见 Rime 官方的[用户文件夹](https://github.com/rime/home/wiki/UserData)、[配置文件](https://github.com/rime/home/wiki/Configuration)、[定制指南](https://github.com/rime/home/wiki/CustomizationGuide)和[使用说明](https://github.com/rime/home/wiki/UserGuide)。
