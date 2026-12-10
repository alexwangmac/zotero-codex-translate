# Bilingual PDF Translate

Translate an entire research paper in **Zotero** with your **local Codex CLI**. The default PDF places the original page on the left and the Simplified Chinese translation on the right. Choose a model, reasoning effort and speed for each job, then read the resulting attachment inside Zotero.

[Build the XPI for this branch](CONTRIBUTING.md) · [Upstream releases](https://github.com/Cennyk-learner/zotero-codex-translate/releases) · [中文指南](README.md)

![Actual bilingual PDF output with an English passage about a bicycle on the left and its Chinese translation on the right.](docs/example/bilingual-preview.png)

_The preview shows two cropped excerpts from the same translated PDF. Try the one-page, project-authored example before translating a full paper._ [Download the sample input (PDF)](https://raw.githubusercontent.com/Cennyk-learner/zotero-codex-translate/main/docs/example/sample-en.pdf)

## Install

1. Build the **.xpi** for this branch. In Zotero, go to **Tools → Plugins**, open the gear menu, choose **Install Plugin From File**, and select the downloaded file.
2. Install **Codex CLI** and **uv** on the same computer. Sign in to Codex with the account you want to use. [Codex CLI setup](https://developers.openai.com/codex/cli/) · [Install uv](https://docs.astral.sh/uv/getting-started/installation/)
3. Open **Settings → Bilingual PDF Translate**, choose a model and reasoning effort, and click **Test selected model**. A successful test shows the CLI and BabelDOC versions and a short translation.

Tested on Windows with **Zotero 10.0.10**. The manifest targets Zotero 7.0 through 10.0.x. On first use, uv sets up Python 3.12 and BabelDOC 0.8.1. The layout engine downloads its model and fonts as needed.

## Translate your first paper

1. In your Zotero library, right-click a **PDF attachment** and choose **Translate PDF with Codex**. If an item has multiple PDFs, select the individual attachment to translate just that file.
2. Choose the target language, **Bilingual mode**, **Codex model**, **Reasoning effort** and **Speed**, then confirm. **Use Codex default** follows the corresponding CLI setting.
3. Zotero opens the new attachment when the translation finishes. Existing annotations remain available on the original PDF. To see progress, retry a failed job or reopen the result, go to **View → View Codex PDF translation tasks**.

Select **Skip references and all subsequent content** in the translation dialog to translate the body only. The plugin looks for a reference heading and citation entries locally. If detection is inconclusive, it keeps the whole document. You can also set your preference in Settings.

| If you want to…                                                    | Use this option                                                                 |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Reverse the two columns or alternate original and translated pages | Change the bilingual layout in settings                                         |
| Save both a bilingual and a translated-only PDF                    | Choose **Bilingual mode & Translation only** in the confirmation window         |
| Use a custom model                                                 | Choose **Enter a model ID**. Known models show their supported reasoning levels |
| Open common actions from the keyboard                              | `Ctrl+Shift+B` translates and `Ctrl+Shift+H` opens tasks. On macOS, use `Cmd`   |

## Troubleshooting and data use

**How do I enable Fast?** Choose **Speed → Fast (priority, higher usage)** in settings or in the translation dialog. Fast requires a supported model and account. Choose **Standard** to request standard service, or leave **Use Codex default** selected to inherit your CLI configuration. The plugin remembers the last confirmed selection. [Codex speed settings](https://developers.openai.com/codex/speed) · [Plugin translation benchmark](docs/translation-benchmark.md)

**Which effort works for English papers translated into Chinese?** We recommend **GPT-6.2 Sol with medium effort and Standard speed** for everyday reading. On a three-page scientific sample, Standard medium took 21–24 seconds and Standard max took 55–145 seconds. Both preserved all ten facts checked. [Results, translations and reproduction steps](docs/translation-benchmark.md)

**When should I extract a glossary?** For everyday reading, translate directly. For papers that introduce terms and reuse them across sections, enable glossary extraction in the confirmation window to share the chosen wording across batches. The plugin remembers the last choice. Settings also let you adjust concurrent model requests from 1 to 8, with a default of 4.

**Where does my paper go?** PDF extraction, layout and attachment import run on your computer. Codex CLI sends the text for translation to the model service configured in your CLI, using your account's allowance. The default layout engine runs DocLayout-YOLO locally.

**What if Zotero cannot find Codex or uv?** Enter the executable paths in the plugin settings. On Windows, use `where.exe codex` and `where.exe uv` to locate them. The runtime field also accepts a Python interpreter with BabelDOC 0.8.1 installed.

**What about scanned papers and equations?** Image-only scans need an OCR text layer first. Check dense equations, figure legends and unusual fonts against the original. Interrupted jobs resume when Zotero reopens.

## Origin and license

This community project is maintained independently of Immersive Translate, Zotero and OpenAI. Its Zotero interface, task manager and shortcuts derive from the plugin by **Immersive Translate**. On **2026-12-06**, this project replaced the translation backend with the local Codex CLI and added per-job model and reasoning controls. **BabelDOC** provides PDF parsing and typesetting. [Upstream revision](https://github.com/immersive-translate/zotero-immersivetranslate/tree/d7bf50f516788e195fb841deb36f070e48b16da6) · [BabelDOC](https://github.com/funstory-ai/BabelDOC) · [Report an issue here](https://github.com/Cennyk-learner/zotero-codex-translate/issues)

This plugin is licensed under **AGPL-3.0-or-later**. Each release includes the installable XPI and its corresponding source. [License](LICENSE) · [Attribution and modifications](addon/content/NOTICE.txt) · [Build and test guide](CONTRIBUTING.md)
