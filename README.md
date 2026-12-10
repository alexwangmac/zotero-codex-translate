# 双语论文翻译 · Bilingual PDF Translate

在 **Zotero** 里用本机 **Codex CLI** 翻译整篇 PDF 论文。默认每页左侧是原文，右侧是简体中文。每个任务都可以单独选择模型、推理强度和速度，完成后直接在 Zotero 阅读双语附件。

[构建本分支的 XPI](CONTRIBUTING.md) · [上游发布版](https://github.com/Cennyk-learner/zotero-codex-translate/releases) · [English guide](README.en.md)

![双语 PDF 的真实输出。左侧为英文自行车短文，右侧为同一段文字的简体中文译文。](docs/example/bilingual-preview.png)

_图中是自制示例经插件翻译后的实际 PDF 局部。你可以用这份一页短文先试一次。_ [下载示例原文（PDF）](https://raw.githubusercontent.com/Cennyk-learner/zotero-codex-translate/main/docs/example/sample-en.pdf)

## 安装

1. 构建本分支的 **XPI**。打开 Zotero 的 **工具 → 插件**，点右上角齿轮，选择 **从文件安装插件**，选中下载的文件。
2. 在同一台电脑上安装 **Codex CLI** 和 **uv**，按 Codex 的提示登录。已有这两项工具的人可以直接打开插件设置。[Codex CLI 安装与登录](https://developers.openai.com/codex/cli/) · [uv 安装](https://docs.astral.sh/uv/getting-started/installation/)
3. 打开 **设置 → 双语论文翻译**。选好模型和推理强度后，点击 **测试所选模型**。看到版本信息和一小段译文，就可以开始翻译论文。

已在 Windows 的 **Zotero 10.0.10** 实测。插件声明兼容 Zotero 7.0 至 10.0.x。首次使用时，uv 会准备 Python 3.12 和 BabelDOC 0.8.1，排版引擎会按需下载模型和字体。

## 第一次翻译整篇论文

1. 在 Zotero 文献库中右键一个 **PDF 附件**，选择 **使用 Codex 翻译 PDF**。如果一条文献有多个 PDF，选中具体附件可以只翻译这一份。
2. 在确认窗口选择 **简体中文 → 双语模式**，再选择 **Codex 模型**、**推理强度**和**速度模式**，点击 **确认**。选择 **跟随本机 Codex** 可沿用 CLI 的相应配置。
3. 翻译完成后，Zotero 默认打开新的双语附件。原 PDF 上的批注仍可在原附件中查看。中途关闭了任务窗口，可以通过 **查看 → 查看 Codex 翻译任务** 找回进度和结果。

在翻译确认框勾选 **跳过参考文献及后续内容** 可只翻译正文。插件在本地识别 References、Bibliography 或参考文献等标题及其后的引用条目。未能可靠识别时会保留全文。设置页可以指定后续任务的默认选择。

| 我想要的效果             | 在哪里设置                                                                        |
| ------------------------ | --------------------------------------------------------------------------------- |
| 左边原文、右边中文       | 默认值。在设置的「双语对照显示方式」中也可交换左右，或改成逐页交替                |
| 同时保存双语版和纯中文版 | 确认窗口的「翻译模式」选择「双语模式 & 译文模式」                                 |
| 手输自己的模型 ID        | 模型下拉框选择手动输入项。已识别模型会显示其支持的推理强度                        |
| 快速翻译或查看任务       | Windows / Linux 用 `Ctrl+Shift+B` 翻译，`Ctrl+Shift+H` 查看任务。macOS 使用 `Cmd` |

## 常见问题

**Fast 怎样开启？** 在翻译确认窗口或插件设置中把「速度模式」设为 **Fast（优先处理，额度消耗较高）**。账户和模型需要支持 Fast。选择「标准」可固定标准速度，初始设置「跟随本机 Codex」沿用 CLI 配置。插件会记住你上一次确认的选择。[Codex 速度模式](https://developers.openai.com/codex/speed) · [本插件的翻译基准](docs/translation-benchmark.md)

**英译中论文选什么推理强度？** 日常阅读推荐 **GPT-6.2 Sol + medium + 标准速度**。在一份三页学术样文上，标准 medium 两次用了 21–24 秒，标准 max 用了 55–145 秒，均保留了十项核对的含义。[完整对照、译文与复现方法](docs/translation-benchmark.md)

**什么时候值得提取术语？** 日常阅读可以直接翻译。论文反复使用作者自定义的术语、需要在不同章节统一译名时，可在确认窗口勾选「翻译前提取术语」。插件会记住上一次选择。在设置中还可调整同时处理的模型请求数，默认 4，范围 1–8。

**论文数据会发到哪里？** PDF 提取、排版和附件导入在本机进行。待翻译文本由本机 Codex CLI 发送给你配置的模型服务，使用该账户的额度。默认排版引擎是本机运行的 DocLayout-YOLO。

**Zotero 找不到 Codex 或 uv 怎么办？** 在插件设置中填写可执行文件的完整路径。Windows 可在终端运行 `where.exe codex` 和 `where.exe uv` 查找。已配置 BabelDOC 0.8.1 的 Python 环境也可填入「运行环境路径」。

**扫描件、公式和复杂版面效果如何？** 纯图片扫描件需要先做 OCR，让正文可以选中。公式、图例或特殊字体密集的页面建议对照原文检查。中断的翻译任务会在下次打开 Zotero 后恢复，也可以在任务窗口查看错误并重试。

## 项目来源与许可

这是一个独立维护的衍生项目。上游 **Immersive Translate** 提供了 Zotero 界面、任务管理和快捷键的基础。本项目于 **2026-12-06** 将翻译后端改为本机 Codex CLI，并加入逐任务模型与推理强度选择。BabelDOC 提供 PDF 解析与排版。项目维护与问题反馈由本仓库负责。[上游基线](https://github.com/immersive-translate/zotero-immersivetranslate/tree/d7bf50f516788e195fb841deb36f070e48b16da6) · [BabelDOC](https://github.com/funstory-ai/BabelDOC) · [本项目问题反馈](https://github.com/Cennyk-learner/zotero-codex-translate/issues)

本插件按 **AGPL-3.0-or-later** 发布。每次正式发布都在同一页提供 XPI 和对应源码。[完整许可](LICENSE) · [署名与改动记录](addon/content/NOTICE.txt) · [构建与测试](CONTRIBUTING.md)
