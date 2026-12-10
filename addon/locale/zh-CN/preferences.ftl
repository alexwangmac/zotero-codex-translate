pref-title = 通用
pref-enable-autoTranslate =
    .label = 是否启用自动翻译
pref-enable-compatibility =
    .label = 启用兼容模式
pref-enable-compatibility-description = 启用后将会改善 PDF 兼容性，但是会增大输出文件大小
pref-skip-references =
    .label = 跳过参考文献及后续内容
pref-skip-references-description = 识别到参考文献标题时，译文仅保留标题之前的内容。未识别到标题时翻译全文。
pref-enable-autoExtractGlossary =
    .label = 自动提取术语
pref-enable-autoExtractGlossary-description = 翻译前先提取全文术语，再把匹配的译名提供给各段。适合需要统一自定义术语的长文，会增加等待时间。
pref-request-concurrency = 同时处理的模型请求数（1–8）
pref-enable-richTextTranslate =
    .label = 富文本翻译
pref-enable-ocr-workaround = 启用 OCR 临时解决方案
pref-enable-ocr-workaround-description = 当您的扫描/图片版 PDF 文件已进行 OCR 处理，且为白底黑字时，可以尝试启用 OCR 版的临时解决方案。该方案将在译文下方添加白色矩形块，以覆盖原文内容。
pref-customSystemPrompt = 自定义角色提示词
pref-translate-model = 翻译模型
pref-translate-mode = 翻译模式
pref-target-language = 目标语言
pref-font-family = 字体
pref-dual-mode = 双语对照显示方式
pref-layout-model = 布局识别模型
pref-enable-autoOpenPDF =
    .label = 自动打开翻译后的 PDF
pref-enable-autoTranslate-description = 启用后将会自动翻译新添加的 PDF 文件，无法解析为条目的 PDF 文件暂不支持自动翻译
pref-shortcuts-settings = 快捷键
pref-enable-shortcuts =
    .label = 启用快捷键
pref-shortcuts-description = 默认快捷键在 Windows/Linux 使用 Ctrl，在 macOS 使用 Cmd。清空某一项只会停用该动作。
pref-shortcut-translate = 翻译所选条目快捷键
pref-shortcut-task-manager = 打开翻译任务管理器快捷键
pref-shortcut-reset =
    .label = 恢复默认
pref-shortcut-duplicate-error = 该快捷键已被另一个插件动作使用。插件快捷键不能重复。
pref-shortcut-conflict-guidance = 自定义快捷键可能与 Zotero 或系统快捷键冲突。除 Zotero 条目列表原生使用的 Shift+字母 外，插件不会因此阻止保存。


pref-translate-settings = 翻译

pref-translate-settings-advance = 高级选项

pref-about = 关于
pref-about-origin = 此独立社区版本修改自 Immersive Translate 的 Zotero 插件。2026-12-06 加入本机 Codex 翻译及模型、推理强度选项。
pref-about-license = 可按 AGPL-3.0-or-later 复制、修改与再分发。软件按现状提供。随附的 NOTICE.txt 和 LICENSE.txt 载有署名及完整条款。
pref-about-source =
    .label = 查看本版本源码与许可

pref-about-feedback =
    .value = GitHub
pref-about-docs =
    .value = 文档
pref-about-version =
    .value = { $name } 版本 { $version } Build { $time }

pref-runtime = 运行环境路径（uv 或 Python，可留空）
pref-codex-path = Codex CLI 路径（可留空）
pref-runtime-help = 默认自动查找 uv 和 Codex。首次运行会准备 BabelDOC 环境及排版资源。翻译使用本机 Codex 已配置的服务。
pref-check =
    .label = 测试所选模型
pref-layout-address = 本机排版服务地址（仅 RPC v2 / v3 使用）
