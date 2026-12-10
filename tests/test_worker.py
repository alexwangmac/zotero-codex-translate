import asyncio
import importlib.util
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

worker_path = Path(__file__).resolve().parents[1] / "addon/content/worker.py"
spec = importlib.util.spec_from_file_location("worker", worker_path)
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)


class WorkerContract(unittest.TestCase):
    def test_contextual_rule_only_changes_the_template_for_an_automatic_glossary(self):
        rule = "## Glossary\nIf a glossary is provided:\n- Always use the exact target term."
        table = "\n### Glossary: auto_extracted_glossary\n| rollout | A / B |"
        boundary = "\n## Here is the input:\n"
        source = rule + table
        prompt = rule + table + boundary + source
        changed, _, kept_source = worker.contextual_glossary_prompt(prompt).partition(boundary)
        self.assertIn("choose only the sense", changed)
        self.assertEqual(kept_source, source)
        for untouched in [None, "plain text", rule + boundary + source, rule + table,
                          rule + table.replace("auto_extracted_glossary", "manual") + boundary + source]:
            self.assertEqual(worker.contextual_glossary_prompt(untouched), untouched)

    def test_glossary_and_concurrency_defaults_and_saved_jobs(self):
        self.assertFalse(worker.layout_options({})["auto_extract_glossary"])
        self.assertTrue(worker.layout_options({"autoExtractGlossary": True})["auto_extract_glossary"])
        self.assertEqual(worker.request_concurrency({}), 4)
        for value, expected in [(1, 1), (6, 6), (100, 8), (-1, 1), (True, 4), ("bad", 4)]:
            with self.subTest(value=value):
                self.assertEqual(worker.request_concurrency({"requestConcurrency": value}), expected)

    def test_four_layouts_including_compatibility(self):
        for order in ["lort", "ltro", "uodt", "utdo"]:
            for compat in [True, False]:
                with self.subTest(order=order, compat=compat):
                    args = worker.layout_options({"dualMode": order, "enhanceCompatibility": compat})
                    self.assertEqual(args["dual_translate_first"], order in ["ltro", "utdo"])
                    self.assertEqual(args["use_alternating_pages_dual"], order in ["uodt", "utdo"])
                    self.assertEqual(args["skip_clean"], compat)

    def test_output_selection(self):
        for mode, flags in [("dual", (False, True)), ("translation", (True, False)), ("all", (False, False))]:
            opts = worker.layout_options({"translateMode": mode})
            self.assertEqual((opts["no_dual"], opts["no_mono"]), flags)

    def test_cli_boundary(self):
        observed = []
        def fake(argv, **kwargs):
            observed.append((argv, kwargs))
            Path(argv[argv.index("--output-last-message") + 1]).write_text("译文", encoding="utf-8")
            return subprocess.CompletedProcess(argv, 0, "", "")
        with patch.object(worker.subprocess, "run", side_effect=fake):
            self.assertEqual(worker.run_codex(["codex"], {"mcp_servers":{"example":{}}},
                                              "example-model", "high", "text with punct. & quotes"), "译文")
        argv, kwargs = observed[0]
        self.assertEqual(argv[argv.index("--model") + 1], "example-model")
        self.assertIn('model_reasoning_effort="high"', argv)
        self.assertIn('mcp_servers={"example"={enabled=false}}', argv)
        self.assertIn("features.plugins=false", argv)
        self.assertNotIn(kwargs["input"], argv)
        self.assertFalse(any(arg.startswith("service_tier=") for arg in argv))
        self.assertEqual(worker.model_arguments("", ""), [])
        for args in [("--config", "low"), ("abc", "invented"), ("abc", "low", "invented")]:
            with self.assertRaises(ValueError):
                worker.model_arguments(*args)

    def test_speed_is_an_independent_cli_override(self):
        def fake(argv, **kwargs):
            Path(argv[argv.index("--output-last-message") + 1]).write_text("ok")
            return subprocess.CompletedProcess(argv, 0, "", "")
        for tier in ("default", "fast"):
            with self.subTest(tier=tier), patch.object(worker.subprocess, "run", side_effect=fake) as run:
                worker.run_codex(["codex"], {}, "sample", "medium", "text", tier)
                argv = run.call_args.args[0]
                self.assertIn('model_reasoning_effort="medium"', argv)
                self.assertIn(f'service_tier="{tier}"', argv)
                self.assertEqual(worker.model_arguments("", "", tier), ["-c", f'service_tier="{tier}"'])

    def test_runtime_check_uses_the_translation_tier(self):
        with tempfile.TemporaryDirectory() as tmp:
            job = Path(tmp)
            worker.write_json(job / "request.json", dict(translateModel="sample", reasoningEffort="low",
                                                         serviceTier="fast"))
            with patch("sys.argv", ["worker", "check", str(job)]), patch.object(worker, "check_engine"), \
                    patch.object(worker, "codex_command", return_value=["codex"]), \
                    patch.object(worker, "read_config", return_value={}), patch.object(worker.subprocess, "run"), \
                    patch.object(worker, "run_codex", return_value="ok") as call:
                worker.main()
            self.assertEqual(call.call_args.args[2:4], ("sample", "low"))
            self.assertEqual(call.call_args.args[-1], "fast")
            self.assertEqual(json.loads((job / "status.json").read_text(encoding="utf-8"))["state"], "ready")

    def test_failure_and_empty_response_are_not_success(self):
        def empty(argv, **kwargs):
            Path(argv[argv.index("--output-last-message") + 1]).write_text(" ")
            return subprocess.CompletedProcess(argv, 0, "", "")
        failed = subprocess.CompletedProcess([], 1, json.dumps({"type":"turn.failed", "error":{"message":"Unsupported model"}}), "")
        with patch.object(worker.subprocess, "run", return_value=failed):
            with self.assertRaisesRegex(RuntimeError, "Unsupported model"):
                worker.run_codex(["codex"], {}, "", "", "test")
        with patch.object(worker.subprocess, "run", side_effect=empty):
            with self.assertRaisesRegex(RuntimeError, "empty"):
                worker.run_codex(["codex"], {}, "", "", "test")

    def test_explicit_fast_surfaces_a_cli_tier_warning(self):
        message = "Configured service tier `priority` is not advertised as supported for model `sample` and will be omitted from requests."
        def fake(argv, **kwargs):
            Path(argv[argv.index("--output-last-message") + 1]).write_text("ok")
            event = {"type": "item.completed", "item": {"type": "error", "message": message}}
            return subprocess.CompletedProcess(argv, 0, json.dumps(event), "")
        with patch.object(worker.subprocess, "run", side_effect=fake):
            with self.assertRaisesRegex(RuntimeError, "supports Fast"):
                worker.run_codex(["codex"], {}, "sample", "medium", "text", "fast")
            self.assertEqual(worker.run_codex(["codex"], {}, "sample", "medium", "text"), "ok")
    def test_completed_worker_job_is_reused_on_restart(self):
        with tempfile.TemporaryDirectory() as tmp:
            job = Path(tmp)
            (job / "output").mkdir()
            (job / "output/dual.pdf").write_bytes(b"%PDF-1.7")
            worker.write_json(job / "request.json", {})
            worker.write_json(job / "status.json", {"state":"ready", "files":{"dual":"dual.pdf"}})
            with patch("sys.argv", ["worker", "run", str(job)]), patch.object(worker, "translate") as translate:
                worker.main()
                translate.assert_not_called()


@unittest.skipUnless(importlib.util.find_spec("pymupdf"), "Requires BabelDOC's PyMuPDF dependency")
class ReferencesTest(unittest.TestCase):
    def setUp(self):
        import pymupdf
        self.pdf = pymupdf
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.directory = Path(self.tmp.name)
        self.source = self.directory / "paper.pdf"

    def document(self, pages):
        with self.pdf.open() as doc:
            for texts in pages:
                page = doc.new_page(width=600, height=800)
                for x, y, text in texts:
                    font = "china-s" if "文" in text else "helv"
                    page.insert_text((x, y), text, fontname=font, fontsize=10)
            doc.save(self.source)

    def run_filter(self):
        original_hash = hashlib.sha256(self.source.read_bytes()).digest()
        result = worker.body_before_references(self.source, self.directory)
        self.assertEqual(hashlib.sha256(self.source.read_bytes()).digest(), original_hash)
        with self.pdf.open(result) as d:
            return result, [p.get_text() for p in d]

    def test_drops_heading_page_with_just_running_title_and_following_appendix(self):
        self.document([[(35, 35, "Running title"), (35, 120, "Body text")],
                       [(35, 35, "Running title"), (35, 100, "8. BIBLIOGRAPHY:"),
                        (35, 140, "[1] Author. Journal. 2020.")], [(35, 100, "Appendix")]])
        _, texts = self.run_filter()
        self.assertEqual(len(texts), 1)
        self.assertIn("Body text", texts[0])

    def test_keeps_conclusion_above_chinese_heading_on_same_page(self):
        self.document([[(35, 110, "Body"), (35, 150, "Conclusion retained"),
                        (35, 350, "参考文献"), (35, 380, "[1] Entry removed.")]])
        _, texts = self.run_filter()
        self.assertEqual(len(texts), 1)
        self.assertIn("Conclusion retained", texts[0])
        self.assertNotIn("Entry", texts[0])

    def test_right_column_reference_preserves_left_column_conclusion_below_heading(self):
        self.document([[(35, 90, "A long left column paragraph of body text."),
                        (35, 390, "The last left column paragraph should stay."),
                        (325, 90, "The first right column paragraph stays."),
                        (325, 150, "VI. References"), (325, 180, "[1] Entry to be removed, published in 2020.")]])
        _, texts = self.run_filter()
        self.assertIn("The last left", texts[0])
        self.assertIn("first right", texts[0])
        self.assertNotIn("References", texts[0])
        self.assertNotIn("Entry", texts[0])

    def test_toc_and_inline_mention_leave_original_untouched(self):
        self.document([[(35, 100, "Table of Contents"), (35, 140, "References"),
                        (35, 200, "Data from 2020")],
                       [(35, 100, "Detailed references are in the online supplement."),
                        (35, 160, "Body continues.")]])
        result, _ = self.run_filter()
        self.assertEqual(result, self.source)

    def test_separate_page_number_in_contents_and_heading_without_evidence(self):
        self.document([[(35, 100, "References"), (470, 100, "19"), (35, 170, "Study 2020")],
                       [(35, 100, "References"), (35, 170, "Body continues.")]])
        result, _ = self.run_filter()
        self.assertEqual(result, self.source)

    def test_worker_passes_scoped_input_to_translator_only_when_requested(self):
        self.document([[(30, 100, "Body")], [(30, 100, "References"), (30, 150, "[1] Entry 2022")]])
        seen = []

        async def inspect_input(folder, settings, source):
            with self.pdf.open(source) as doc:
                seen.append((source == self.source, len(doc)))

        with patch.object(worker, "translate_source", new=inspect_input):
            for opts in [{}, {"skipReferences": False}, {"skipReferences": True}]:
                asyncio.run(worker.translate(self.directory, {"attachmentPath": str(self.source), **opts}))
        self.assertEqual(seen, [(True, 2), (True, 2), (False, 1)])

    def test_changed_scope_cannot_reuse_completed_full_translation(self):
        job = self.directory
        (job / "output").mkdir()
        (job / "output/dual.pdf").write_bytes(b"placeholder")
        worker.write_json(job / "request.json", {"skipReferences": True})
        worker.write_json(job / "status.json", {"state": "ready", "files": {"dual": "dual.pdf"}})
        with patch("sys.argv", ["worker", "run", str(job)]), patch.object(worker, "translate") as translate:
            worker.main()
            translate.assert_awaited_once()
