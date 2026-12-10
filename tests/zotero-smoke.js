/* global PathUtils, IOUtils, Zotero, Services, Ci, ChromeUtils */
/* Loaded as a separate test extension exclusively in the runner's disposable profile. */
function install() {}
function uninstall() {}
function shutdown() {}
function startup() {
  runSmoke().catch((error) => Zotero.logError(error));
}

async function runSmoke() {
  const profile = PathUtils.profileDir;
  const report = PathUtils.join(profile, "smoke.json");
  const config = await IOUtils.readJSON(
    PathUtils.join(profile, "fixture.json"),
  );
  const log = { step: "startup", done: false };
  async function step(name) {
    log.step = name;
    await IOUtils.writeJSON(report, log, { tmpPath: report + ".tmp" });
  }
  async function waitFor(test, name, ms = 45000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const value = test();
      if (value) return value;
      await Zotero.Promise.delay(180);
    }
    throw Error("Timed out waiting for " + name);
  }
  try {
    await step("initialization");
    await Zotero.initializationPromise;
    await Zotero.uiReadyPromise;
    if (Zotero.DataDirectory.dir !== config.data)
      throw Error("Test database path mismatch");
    await step("installing XPI");
    const { AddonManager } = ChromeUtils.importESModule(
      "resource://gre/modules/AddonManager.sys.mjs",
    );
    if (
      !(await AddonManager.getAddonByID("codex-pdf-translate@local.zotero"))
    ) {
      const installation = await AddonManager.getInstallForFile(
        Zotero.File.pathToFile(config.xpi),
      );
      await installation.install();
    }
    const win = Zotero.getMainWindow();
    const plugin = await waitFor(
      () => Zotero.CodexPDFTranslate?.data.locale && Zotero.CodexPDFTranslate,
      "plugin startup",
    );
    const menu = await waitFor(
      () => win.document.getElementById("zotero-itemmenu-codexpdf-translate"),
      "context menu",
    );
    let parent, source;
    const resumePath = PathUtils.join(profile, "resume.json");
    const resume =
      (await IOUtils.exists(resumePath)) &&
      (await IOUtils.readJSON(resumePath));
    if (!resume) {
      const pref = (key, value) =>
        Zotero.Prefs.set("extensions.zotero.codexpdf." + key, value, true);
      pref("runtimePath", config.runtime);
      pref("translateMode", "all");
      pref("targetLanguage", "zh-CN");
      pref("autoExtractGlossary", true);
      const pane = Zotero.PreferencePanes.pluginPanes.find(
        (p) => p.pluginID === "codex-pdf-translate@local.zotero",
      );
      const prefs = Zotero.Utilities.Internal.openPreferences(pane.id);
      const custom = await waitFor(
        () => prefs.document.getElementById("codexpdf-codex-model"),
        "preferences model control",
      );
      function checkSelectors(doc) {
        for (const key of ["model", "effort", "speed"]) {
          const control = doc.getElementById("codexpdf-codex-" + key);
          if (
            control?.localName !== "select" ||
            control.options.length < 2 ||
            !control.selectedOptions[0]?.textContent.trim() ||
            !control.getBoundingClientRect().width ||
            !control.getBoundingClientRect().height
          )
            throw Error("Empty or collapsed " + key + " selector");
        }
      }
      checkSelectors(prefs.document);
      custom.value = "@custom";
      custom.dispatchEvent(new prefs.Event("change", { bubbles: true }));
      const field = prefs.document.querySelector(
        "#codexpdf-model-controls input",
      );
      field.value = config.model;
      field.dispatchEvent(new prefs.Event("input", { bubbles: true }));
      const strength = prefs.document.getElementById("codexpdf-codex-effort");
      strength.value = "medium";
      strength.dispatchEvent(new prefs.Event("change", { bubbles: true }));
      if (
        Zotero.Prefs.get("extensions.zotero.codexpdf.reasoningEffort", true) !==
        "medium"
      )
        throw Error("Preferences did not persist the effort");
      const speed = prefs.document.getElementById("codexpdf-codex-speed");
      if (speed.value !== "@default") throw Error("Unexpected initial speed");
      speed.value = "default";
      speed.dispatchEvent(new prefs.Event("change", { bubbles: true }));
      if (
        Zotero.Prefs.get("extensions.zotero.codexpdf.serviceTier", true) !==
        "default"
      )
        throw Error("Preferences did not persist Standard speed");
      log.preferences = true;
      const parallel = prefs.document.getElementById(
        "codexpdf-request-concurrency",
      );
      if (!parallel || parallel.valueAsNumber !== 4)
        throw Error("Missing default concurrency");
      parallel.value = "3";
      parallel.dispatchEvent(new prefs.Event("change", { bubbles: true }));
      if (
        Zotero.Prefs.get(
          "extensions.zotero.codexpdf.requestConcurrency",
          true,
        ) !== 3
      )
        throw Error("Concurrency preference was not saved as a number");
      const installed = await AddonManager.getAddonByID(pane.pluginID);
      const launch = Zotero.launchURL;
      try {
        Zotero.launchURL = (url) => {
          log.sourceLink = url;
        };
        prefs.document
          .getElementById("codexpdf-source")
          .dispatchEvent(new prefs.Event("command", { bubbles: true }));
      } finally {
        Zotero.launchURL = launch;
      }
      if (
        log.sourceLink !==
        installed.homepageURL + "/tree/v" + installed.version
      )
        throw Error("The source link does not match the installed version");
      prefs.close();
      await step("selecting a PDF");
      parent = new Zotero.Item("journalArticle");
      parent.setField("title", "Codex PDF integration fixture");
      await parent.saveTx();
      source = await Zotero.Attachments.importFromFile({
        file: config.pdf,
        parentItemID: parent.id,
        contentType: "application/pdf",
      });
      await win.ZoteroPane.selectItem(parent.id);
      menu.doCommand();
      const dlg = await waitFor(
        () => plugin.data.dialog?.window,
        "confirmation dialog",
      );
      const d = dlg.document;
      const model = await waitFor(
        () => d.getElementById("codexpdf-codex-model"),
        "model selector",
      );
      const effort = d.getElementById("codexpdf-codex-effort");
      checkSelectors(d);
      log.models = Array.from(model.options, (option) => option.value);
      function choose(list, value) {
        list.value = value;
        list.dispatchEvent(new dlg.Event("change", { bubbles: true }));
      }
      if (log.models.includes(config.model)) choose(model, config.model);
      else {
        choose(model, "@custom");
        const input = d.querySelector("#codexpdf-model-controls input");
        input.value = config.model;
        input.dispatchEvent(new dlg.Event("input", { bubbles: true }));
      }
      choose(effort, config.effort);
      const speedControl = d.getElementById("codexpdf-codex-speed");
      if (speedControl.value !== "default") throw Error("Missing saved speed");
      choose(speedControl, config.serviceTier);
      const glossary = d.getElementById("codexpdf-glossary");
      if (!glossary?.checked) throw Error("Missing saved glossary choice");
      glossary.click();
      const skipReferences = d.getElementById("codexpdf-skip-references");
      if (!skipReferences || skipReferences.checked)
        throw Error("References should be translated by default");
      skipReferences.click();
      await step("confirming translation");
      d.getElementById("confirm").click();
    } else {
      parent = Zotero.Items.get(resume.parent);
      source = Zotero.Items.get(resume.source);
      Object.assign(log, {
        resumed: true,
        preferences: resume.preferences,
        sourceLink: resume.sourceLink,
        models: resume.models,
      });
    }
    const manager = await waitFor(
      () => plugin.data.task.window,
      "task manager",
    );
    const task = await waitFor(
      () => plugin.data.task.translationTaskList[0],
      "queued task",
    );
    if (
      task.translateModel !== config.model ||
      task.reasoningEffort !== config.effort ||
      task.serviceTier !== config.serviceTier ||
      Zotero.Prefs.get("extensions.zotero.codexpdf.serviceTier", true) !==
        config.serviceTier ||
      task.requestConcurrency !== 3 ||
      task.autoExtractGlossary !== false ||
      task.skipReferences !== true ||
      Zotero.Prefs.get("extensions.zotero.codexpdf.skipReferences", true) !==
        true ||
      Zotero.Prefs.get(
        "extensions.zotero.codexpdf.autoExtractGlossary",
        true,
      ) !== false
    )
      throw Error("Job options differ from the confirmation");
    log.jobID = task.pdfId;
    log.serviceTier = task.serviceTier;
    log.requestConcurrency = task.requestConcurrency;
    log.autoExtractGlossary = task.autoExtractGlossary;
    if (resume && task.pdfId !== resume.job)
      throw Error("Recovered a different job");
    if (config.restart && !resume) {
      await waitFor(() => {
        if (task.status === "failed") throw Error(task.error);
        return task.status === "translating";
      }, "running job to restart");
      await IOUtils.writeJSON(resumePath, {
        job: task.pdfId,
        parent: parent.id,
        source: source.id,
        preferences: log.preferences,
        sourceLink: log.sourceLink,
        models: log.models,
      });
      await step("restart requested");
      return;
    }
    await step("translating");
    await waitFor(
      () => ["success", "failed"].includes(task.status),
      "translation",
      480000,
    );
    if (task.status !== "success") throw Error(task.error);
    const outputs = parent
      .getAttachments()
      .filter((id) => id !== source.id)
      .map((id) => Zotero.Items.get(id));
    if (
      outputs.length !== 2 ||
      outputs.some((a) => !a.hasTag("BabelDOC_translated"))
    )
      throw Error("Expected two tagged sibling attachments");
    log.outputs = await Promise.all(
      outputs.map(async (a) => ({
        name: a.attachmentFilename,
        path: await a.getFilePathAsync(),
      })),
    );
    await waitFor(
      () => outputs.every((item) => win.Zotero_Tabs.getTabIDByItemID(item.id)),
      "both reader tabs",
    );
    const selection = plugin.data.task.tableHelper.treeInstance.selection;
    selection.select(0);
    manager.document.getElementById("view-pdf").click();
    await waitFor(
      () =>
        Zotero.Reader.getByTabID(win.Zotero_Tabs.selectedID)?.itemID ===
        task.resultAttachmentId,
      "open bilingual result from manager",
    );
    log.readerOpened = true;
    log.done = true;
    await step("passed");
    manager.close();
  } catch (error) {
    log.error = String(error);
    log.stack = error.stack;
    await step("failed at " + log.step);
  } finally {
    Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
  }
}
