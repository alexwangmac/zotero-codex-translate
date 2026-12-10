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
      if (config.uiOnly) {
        // Seed the starting state; the confirmation choices below use Gecko input events.
        pref("translateModel", "");
        pref("reasoningEffort", "medium");
        pref("serviceTier", "default");
        pref("requestConcurrency", 3);
      } else {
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
          Zotero.Prefs.get(
            "extensions.zotero.codexpdf.reasoningEffort",
            true,
          ) !== "medium"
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
      }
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
      function rect(element) {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      }
      async function press(element) {
        if (!element) throw Error("Expected a visible control");
        element.scrollIntoView({ block: "nearest" });
        await new Promise((resolve) => dlg.requestAnimationFrame(resolve));
        const { x, y, width, height } = rect(element);
        const cx = x + width / 2;
        const cy = y + height / 2;
        const hit = d.elementFromPoint(cx, cy);
        if (!width || !height || !element.contains(hit))
          throw Error(
            "Control cannot be clicked: " +
              (element.id || element.value || element.localName),
          );
        dlg.windowUtils.sendMouseEvent("mousedown", cx, cy, 0, 1, 0);
        dlg.windowUtils.sendMouseEvent("mouseup", cx, cy, 0, 1, 0);
        await Zotero.Promise.delay(35);
      }
      function option(key, value) {
        return Array.from(
          d.querySelectorAll(
            "#codexpdf-codex-" + key + "-options input[type=radio]",
          ),
        ).find((radio) => radio.value === value);
      }
      if (model.localName !== "summary" || model.parentElement.open)
        throw Error("Expected a collapsed model disclosure");
      await press(model);
      if (!model.parentElement.open)
        throw Error("Model disclosure did not open");
      log.models = Array.from(
        d.querySelectorAll("#codexpdf-codex-model-options input"),
        (input) => input.value,
      );
      if (!log.models.includes("@default") || !log.models.includes("@custom"))
        throw Error("Model choices unavailable");
      await press(option("model", "@default"));
      const requested =
        option("model", config.model) || option("model", "@custom");
      await press(requested);
      if (!requested.checked || !model.parentElement.open)
        throw Error("Model choice failed to remain selected and visible");
      const selectedEffort = option("effort", config.effort);
      await press(selectedEffort);
      if (!selectedEffort.checked)
        throw Error("Could not set reasoning effort");
      const selectedSpeed = option("speed", config.serviceTier);
      await press(selectedSpeed);
      if (!selectedSpeed.checked) throw Error("Could not set speed");
      const glossary = d.getElementById("codexpdf-glossary");
      if (!glossary?.checked) throw Error("Missing saved glossary choice");
      await press(glossary);
      const skipReferences = d.getElementById("codexpdf-skip-references");
      if (!skipReferences || skipReferences.checked)
        throw Error("References should be translated by default");
      await press(skipReferences);
      if (config.uiOnly) {
        log.layout = {
          viewport: [dlg.innerWidth, dlg.innerHeight],
          document: [
            d.documentElement.scrollWidth,
            d.documentElement.scrollHeight,
          ],
          model: rect(model),
          modelChoices: rect(d.getElementById("codexpdf-codex-model-options")),
          selectedModel: rect(requested),
          effort: rect(selectedEffort),
          speed: rect(selectedSpeed),
          confirm: rect(d.getElementById("confirm")),
        };
        const snapshot =
          await dlg.browsingContext.currentWindowGlobal.drawSnapshot(
            null,
            1,
            "white",
          );
        const canvas = d.createElementNS(
          "http://www.w3.org/1999/xhtml",
          "canvas",
        );
        canvas.width = snapshot.width;
        canvas.height = snapshot.height;
        canvas.getContext("2d").drawImage(snapshot, 0, 0);
        snapshot.close();
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/png"),
        );
        await IOUtils.write(
          PathUtils.join(profile, "confirm-open.png"),
          new Uint8Array(await blob.arrayBuffer()),
        );
      }
      await step("confirming translation");
      await press(d.getElementById("confirm"));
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
    if (config.uiOnly) {
      log.selection = {
        model: task.translateModel,
        effort: task.reasoningEffort,
        speed: task.serviceTier,
      };
      log.done = true;
      await step("confirmation controls passed");
      return;
    }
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
