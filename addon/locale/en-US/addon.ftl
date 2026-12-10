startup-begin = Addon is loading
startup-finish = Addon is ready
menuitem-translate = Translate PDF with Codex
menuView-tasks = View Codex PDF translation tasks
pref-test-success = Test successfully
pref-test-failed = Test failed
pref-shortcut-duplicate-error = This shortcut is already used by another plugin action. Plugin shortcuts must be unique.
pref-shortcut-native-conflict-error = Shift+letter is reserved by Zotero item-list navigation and cannot be used as a plugin shortcut.
pref-shortcut-conflict-guidance = Custom shortcuts may conflict with Zotero or system shortcuts. Conflicting values are allowed, but Zotero or the system may handle them first.

prefs-title = Bilingual PDF Translate
item-filed-status = Translation Status

translateMode-all = Bilingual mode & Translation only
translateMode-dua = Bilingual mode
translateMode-translation = Translation only


auto = Auto
ocr_workaround_enable = Enable
ocr_workaround_disable = Disable

font_family_serif = Serif
font_family_sans-serif = Sans-serif
font_family_script = Script

dual_mode_lort = Side-by-side: Original | Translation
dual_mode_ltro = Side-by-side: Translation | Original
dual_mode_uodt = Page Alternation: Original Text First
dual_mode_utdo = Page Alternation: Translation First

layoutModel-version-2 = Local RPC v2
layoutModel-version-3 = Local RPC v3

confirm-title = Translate Confirm
confirm-options = Options
confirm-article-single = Selected article
confirm-article-multiple = { $count } selected items. First item shown below.
confirm-article-unknown = Untitled article
confirm-article-metadata-unknown = Author/year unavailable
confirm-enable-compatibility = Enable compatibility mode
confirm-enable-compatibility-description = Enabling this will improve PDF compatibility, but will increase the output file size.
confirm-enable-ocr-workaround = Enable OCR temporary solution
confirm-enable-ocr-workaround-description = When your scanned/image-based PDF file has undergone OCR processing and is in black text on a white background, you can try enabling the OCR version of the temporary solution. This solution will add white rectangular blocks below the translated text to cover the original content.
confirm-translate-model = Translation model
confirm-translate-mode = Translation mode
confirm-target-language = Target language
confirm-yes = Confirm
confirm-skip-references = Skip references and all subsequent content
confirm-glossary = Extract terms first for consistent wording across batches (slower)
confirm-cancel = Cancel

task-no-pdf = No PDF found for translation

column-item = Item
column-attachment = Attachment
column-target-language = Target Language
column-translate-model = Translation Model
column-translate-mode = Translation Mode
column-pdfId =  Task ID
column-status = Task Status
column-stage = Current Stage
column-progress = Translate Progress
column-error = Error Message

task-uncomplete = Task not completed
task-select-tip = Please select a task
task-copy-success = Task ID Copied!
task-cancel-success = Task canceled successfully
task-cancel-tip = Only unstarted tasks can be canceled

task-status-queued = Pending start
task-status-translating = Translating
task-status-success = Success
task-status-failed = Failed
task-status-canceled = Canceled

task-stage-queued = Queuing
task-stage-parse-pdf = Parsing PDF
task-stage-DetectScannedFile= Checking if it is a scanned version
task-stage-ParseLayout= Parsing page layout
task-stage-ParseParagraphs= Parsing paragraphs
task-stage-ParseFormulasAndStyles = Parsing formulas & styles
task-stage-RemoveCharDescent = Correcting character offset
task-stage-TranslateParagraphs = Translating paragraphs
task-stage-ExtractGlossary = Extracting terms
task-stage-Typesetting = Typesetting
task-stage-AddFonts = Adding fonts
task-stage-GenerateDrawingInstructions = Exporting PDF
task-stage-SubsetFont = Subsetting font
task-stage-SavePDF = Generating PDF
task-stage-prepareFileDownload = Processing file
task-stage-ParseTable = Parsing table
task-stage-WaitingInLine = Queuing
task-stage-CreateTask = Creating task
task-stage-completed = Translate completed

task-retry-success = Task retry queued successfully
task-retry-tip = Only failed tasks can be retried


codex-model = Codex model
codex-effort = Reasoning effort
codex-speed = Speed
codex-speed-standard = Standard
codex-speed-fast = Fast (priority, higher usage)
codex-default = Use Codex default
codex-custom = Enter a model ID
layoutModel-local = Local DocLayout-YOLO
codex-runtime-missing = Could not find uv. Select its executable or a Python environment containing BabelDOC 0.8.1 in the plugin settings.
task-stage-importing = Adding translated attachments
