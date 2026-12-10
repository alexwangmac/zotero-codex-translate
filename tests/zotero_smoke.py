"""Exercise a built XPI through a disposable Zotero profile and library."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


def create_pdf(path):
    stream = (b"BT /F 20 Tf 44 724 Td (Bicycle motion in a city park) Tj ET\n"
              b"BT /F 12 Tf 44 665 Td (The blue bicycle travels along a quiet road.) Tj "
              b"0 -20 Td (The camera records the moving wheels.) Tj ET\n")
    bodies = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
              b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>",
              b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>",
              f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"endstream"]
    pdf = bytearray(b"%PDF-1.4\n")
    offsets = []
    for index, body in enumerate(bodies, 1):
        offsets.append(len(pdf))
        pdf.extend(f"{index} 0 obj\n".encode() + body + b"\nendobj\n")
    pos = len(pdf)
    pdf.extend(b"xref\n0 6\n0000000000 65535 f \n")
    for offset in offsets:
        pdf.extend(f"{offset:010} 00000 n \n".encode())
    pdf.extend(f"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{pos}\n%%EOF".encode())
    path.write_bytes(pdf)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("zotero", type=Path)
    parser.add_argument("--runtime", default="")
    parser.add_argument("--model")
    parser.add_argument("--effort", default="low")
    parser.add_argument("--service-tier", choices=["default", "fast"])
    parser.add_argument("--restart", action="store_true")
    parser.add_argument("--ui-only", action="store_true",
                        help="Exercise the confirmation controls with an isolated model catalog and no translation runtime.")
    parser.add_argument("--locale", help="Override the test profile's locale, for example en-US.")
    args = parser.parse_args()
    if not args.ui_only and not args.model:
        parser.error("--model is required for translation tests")
    if args.ui_only and args.restart:
        parser.error("--restart requires a translation runtime and cannot be used with --ui-only")
    work = ROOT / ".test-work"
    work.mkdir(exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="zotero-", dir=work))
    profile, data = folder / "profile", folder / "data"
    ext = profile / "extensions"
    ext.mkdir(parents=True)
    data.mkdir()
    pdf = folder / "Two columns 示例.pdf"
    create_pdf(pdf)
    env = None
    if args.ui_only:
        args.model = args.model or "gpt-6.2-sol"
        catalog = folder / "codex"
        catalog.mkdir()
        levels = [{"effort": level} for level in ("low", "medium", "high", "xhigh")]
        models = [{"slug": slug, "visibility": "list", "supported_reasoning_levels": levels}
                  for slug in dict.fromkeys(("gpt-6.2-astra", args.model, "gpt-5.6-sol"))]
        (catalog / "models_cache.json").write_text(json.dumps({"models": models}), encoding="utf-8")
        env = {**os.environ, "CODEX_HOME": str(catalog)}
        args.runtime = str(folder / "no-translation-runtime")
    if args.service_tier is None:
        args.service_tier = "fast" if args.ui_only else "default"
    fixture = dict(data=str(data), pdf=str(pdf), model=args.model, effort=args.effort, runtime=args.runtime,
                   serviceTier=args.service_tier, restart=args.restart, uiOnly=args.ui_only,
                   xpi=str(ROOT / "dist/zotero-codex-translate.xpi"))
    (profile / "fixture.json").write_text(json.dumps(fixture), encoding="utf-8")
    prefs = {"extensions.zotero.useDataDir": True, "extensions.zotero.dataDir": str(data),
             "extensions.zotero.firstRun2":False, "extensions.zotero.firstRunGuidance":False,
             "extensions.zotero.httpServer.enabled":False, "extensions.zotero.automaticScraperUpdates":False,
             "extensions.autoDisableScopes":0, "extensions.enabledScopes":15, "extensions.startupScanScopes":1,
             "extensions.update.enabled":False, "app.update.auto":False,
             "extensions.zoteroWinWordIntegration.skipInstallation":True,
             "extensions.zoteroMacWordIntegration.skipInstallation":True,
             "extensions.zoteroOpenOfficeIntegration.skipInstallation":True,
             "extensions.zotero.firstRun.skipFirefoxProfileAccessCheck":True,
             "extensions.logging.enabled":True}
    if args.locale:
        prefs["intl.locale.requested"] = args.locale
    (profile / "user.js").write_text("\n".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});" for k,v in prefs.items()))
    test_id = "codexpdf-smoke@local.test"
    fixture_xpi = ext / (test_id + ".xpi")
    with ZipFile(fixture_xpi, "w") as z:
        z.writestr("manifest.json", json.dumps({"manifest_version":2,"name":"Codex PDF fixture","version":"1.0",
                    "applications":{"zotero":{"id":test_id,"update_url":"https://updates.invalid/codexpdf.json","strict_min_version":"7.0","strict_max_version":"10.*"}}}))
        z.write(ROOT / "tests/zotero-smoke.js", "bootstrap.js")
    print("Test profile:", profile, flush=True)
    startup = None
    if hasattr(subprocess, "STARTUPINFO"):
        startup = subprocess.STARTUPINFO()
        startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    for attempt in range(2 if args.restart else 1):
        with (folder / "application.log").open("a", encoding="utf-8") as stream:
            proc = subprocess.Popen([str(args.zotero), "-no-remote", "-profile", str(profile),
                                     "-headless", "-ZoteroDebugText"], cwd=folder,
                                    stdout=stream, stderr=stream, startupinfo=startup, env=env)
            try:
                limit = time.monotonic() + 560
                while time.monotonic() < limit:
                    report = profile / "smoke.json"
                    if report.exists():
                        state = json.loads(report.read_text(encoding="utf-8"))
                        if state.get("step") == "restart requested" and attempt == 0 and args.restart:
                            break
                        if state.get("done") or state.get("error"):
                            print(json.dumps(state, ensure_ascii=True, indent=2), flush=True)
                            return 0 if state.get("done") else 1
                    if proc.poll() is not None:
                        raise RuntimeError(f"Test instance exited {proc.returncode}. See {stream.name}")
                    time.sleep(0.5)
                else:
                    raise TimeoutError(f"Test profile timed out. See {stream.name}")
            finally:
                try:
                    proc.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    proc.terminate()
                    proc.wait(timeout=15)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
