import { config, homepage } from "../../package.json";
import { getString } from "../utils/locale";
import { getPref, setPref } from "../utils/prefs";
import { showDialog } from "../utils/dialog";
import { getLanguages, getLanguageName } from "./language";
import {
  translateModes,
  dualModeOptions,
  fontFamilyOptions,
  ocrWorkaroundOptions,
  layoutModelOptions,
} from "../config";
import type { Language } from "./language/types";
import { mountModelControls } from "./model-controls";
import { checkRuntime } from "./translate/local-worker";
import {
  DEFAULT_SHORTCUTS,
  formatShortcutForDisplay,
  getShortcutFromKeyboardEvent,
  isBareShiftLetterShortcut,
  normalizeShortcutString,
} from "./shortcuts";

type ShortcutInputConfig = {
  inputId: string;
  resetId: string;
  prefKey: "shortcutTranslate" | "shortcutTaskManager";
  otherPrefKey: "shortcutTranslate" | "shortcutTaskManager";
};

export function registerPrefs() {
  Zotero.PreferencePanes.register({
    pluginID: addon.data.config.addonID,
    src: rootURI + "content/preferences.xhtml",
    label: getString("prefs-title"),
    image: `chrome://${addon.data.config.addonRef}/content/icons/icon.svg`,
  });
}

export async function registerPrefsScripts(_window: Window) {
  // This function is called when the prefs window is opened
  // See addon/content/preferences.xhtml onpaneload
  if (!addon.data.prefs) {
    addon.data.prefs = {
      window: _window,
    };
  } else {
    addon.data.prefs.window = _window;
  }
  buildPrefsPane();
  bindPrefEvents();
}

function buildPrefsPane() {
  const doc = addon.data.prefs?.window?.document;
  if (!doc) {
    return;
  }
  ztoolkit.UI.replaceElement(
    {
      tag: "menulist",
      id: `${config.addonRef}-target-language`,
      attributes: {
        value: getPref("targetLanguage") as string,
        native: "true",
      },
      styles: {
        maxWidth: "250px",
      },
      children: [
        {
          tag: "menupopup",
          children: getLanguages().map((lang) => {
            const nativeLang = getLanguageName(lang, Zotero.locale as Language);
            return {
              tag: "menuitem",
              attributes: {
                label: nativeLang,
                value: lang,
              },
            };
          }),
        },
      ],
      listeners: [
        {
          type: "command",
          listener: (e: Event) => {
            ztoolkit.log(e);
            setPref("targetLanguage", (e.target as XUL.MenuList).value);
          },
        },
      ],
    },
    doc.querySelector(`#${config.addonRef}-target-language-placeholder`)!,
  );

  ztoolkit.UI.replaceElement(
    {
      tag: "menulist",
      id: `${config.addonRef}-translate-mode`,
      attributes: {
        value: getPref("translateMode") as string,
        native: "true",
      },
      styles: {
        maxWidth: "250px",
      },
      children: [
        {
          tag: "menupopup",
          children: translateModes.map((item) => {
            return {
              tag: "menuitem",
              attributes: {
                label: getString(item.label),
                value: item.value,
              },
            };
          }),
        },
      ],
      listeners: [
        {
          type: "command",
          listener: (e: Event) => {
            ztoolkit.log(e);
            setPref("translateMode", (e.target as XUL.MenuList).value);
          },
        },
      ],
    },
    doc.querySelector(`#${config.addonRef}-translate-mode-placeholder`)!,
  );

  ztoolkit.UI.replaceElement(
    {
      tag: "menulist",
      id: `${config.addonRef}-enable-ocr-workaround`,
      attributes: {
        value: getPref("ocrWorkaround") as string,
        native: "true",
      },
      styles: {
        maxWidth: "250px",
      },
      children: [
        {
          tag: "menupopup",
          children: ocrWorkaroundOptions.map((item) => {
            return {
              tag: "menuitem",
              attributes: {
                label: getString(item.label),
                value: item.value,
              },
            };
          }),
        },
      ],
      listeners: [
        {
          type: "command",
          listener: (e: Event) => {
            ztoolkit.log(e);
            setPref("ocrWorkaround", (e.target as XUL.MenuList).value);
          },
        },
      ],
    },
    doc.querySelector(`#${config.addonRef}-enable-ocr-workaround-placeholder`)!,
  );

  ztoolkit.UI.replaceElement(
    {
      tag: "menulist",
      id: `${config.addonRef}-font-family`,
      attributes: {
        value: getPref("primaryFontFamily") as string,
        native: "true",
      },
      styles: {
        maxWidth: "250px",
      },
      children: [
        {
          tag: "menupopup",
          children: fontFamilyOptions.map((item) => {
            return {
              tag: "menuitem",
              attributes: {
                label: getString(item.label),
                value: item.value,
              },
            };
          }),
        },
      ],
      listeners: [
        {
          type: "command",
          listener: (e: Event) => {
            ztoolkit.log(e);
            setPref("primaryFontFamily", (e.target as XUL.MenuList).value);
          },
        },
      ],
    },
    doc.querySelector(`#${config.addonRef}-font-family-placeholder`)!,
  );

  ztoolkit.UI.replaceElement(
    {
      tag: "menulist",
      id: `${config.addonRef}-dual-mode`,
      attributes: {
        value: getPref("dualMode") as string,
        native: "true",
      },
      styles: {
        maxWidth: "250px",
      },
      children: [
        {
          tag: "menupopup",
          children: dualModeOptions.map((item) => {
            return {
              tag: "menuitem",
              attributes: {
                label: getString(item.label),
                value: item.value,
              },
            };
          }),
        },
      ],
      listeners: [
        {
          type: "command",
          listener: (e: Event) => {
            ztoolkit.log(e);
            setPref("dualMode", (e.target as XUL.MenuList).value);
          },
        },
      ],
    },
    doc.querySelector(`#${config.addonRef}-dual-mode-placeholder`)!,
  );

  ztoolkit.UI.replaceElement(
    {
      tag: "menulist",
      id: `${config.addonRef}-layout-model`,
      attributes: {
        value: getPref("layoutModel") as string,
        native: "true",
      },
      styles: {
        maxWidth: "250px",
      },
      children: [
        {
          tag: "menupopup",
          children: layoutModelOptions.map((item) => {
            return {
              tag: "menuitem",
              attributes: {
                label: getString(item.label),
                value: item.value,
              },
            };
          }),
        },
      ],
      listeners: [
        {
          type: "command",
          listener: (e: Event) => {
            ztoolkit.log(e);
            setPref("layoutModel", (e.target as XUL.MenuList).value);
          },
        },
      ],
    },
    doc.querySelector(`#${config.addonRef}-layout-model-placeholder`)!,
  );
}

function bindPrefEvents() {
  bindShortcutPrefEvents();

  const doc = addon.data.prefs!.window.document;
  const parallel = doc.querySelector<HTMLInputElement>(
    `#${config.addonRef}-request-concurrency`,
  );
  if (parallel) {
    parallel.value = String(getPref("requestConcurrency"));
    parallel.addEventListener("change", () => {
      const count = parallel.valueAsNumber;
      if (Number.isInteger(count) && parallel.validity.valid)
        setPref("requestConcurrency", count);
      else parallel.value = String(getPref("requestConcurrency"));
    });
  }
  doc
    .getElementById(config.addonRef + "-source")
    ?.addEventListener("command", () => Zotero.launchURL(homepage));
  const host = doc.getElementById(config.addonRef + "-model-controls");
  if (host)
    void mountModelControls(host, (model, effort, serviceTier) => {
      setPref("translateModel", model);
      setPref("reasoningEffort", effort);
      setPref("serviceTier", serviceTier);
    });
  const button = doc.getElementById(
    config.addonRef + "-check",
  ) as HTMLButtonElement;
  button?.addEventListener("command", async () => {
    button.disabled = true;
    try {
      const message = await checkRuntime();
      showDialog({ title: getString("pref-test-success"), message });
    } catch (error) {
      showDialog({
        title: getString("pref-test-failed"),
        message: String(error),
      });
    } finally {
      button.disabled = false;
    }
  });
}

function bindShortcutPrefEvents() {
  const doc = addon.data.prefs!.window.document;
  const shortcutInputs: ShortcutInputConfig[] = [
    {
      inputId: `zotero-prefpane-${config.addonRef}-shortcut-translate`,
      resetId: `zotero-prefpane-${config.addonRef}-shortcut-translate-reset`,
      prefKey: "shortcutTranslate",
      otherPrefKey: "shortcutTaskManager",
    },
    {
      inputId: `zotero-prefpane-${config.addonRef}-shortcut-task-manager`,
      resetId: `zotero-prefpane-${config.addonRef}-shortcut-task-manager-reset`,
      prefKey: "shortcutTaskManager",
      otherPrefKey: "shortcutTranslate",
    },
  ];

  shortcutInputs.forEach((shortcutInput) => {
    const input = doc.querySelector<HTMLInputElement>(
      `#${shortcutInput.inputId}`,
    );
    const resetButton = doc.querySelector(`#${shortcutInput.resetId}`);
    if (!input || !resetButton) {
      return;
    }

    input.value = formatShortcutForDisplay(getPref(shortcutInput.prefKey));
    input.placeholder = formatShortcutForDisplay(
      DEFAULT_SHORTCUTS[shortcutInput.prefKey],
    );

    input.addEventListener("keydown", (event) => {
      const keyboardEvent = event as KeyboardEvent;
      if (keyboardEvent.key === "Backspace" || keyboardEvent.key === "Delete") {
        return;
      }
      keyboardEvent.preventDefault();
      const shortcutValue = normalizeShortcutFromInputEvent(keyboardEvent);
      if (shortcutValue) {
        input.value = shortcutValue;
        saveShortcutPref(shortcutInput, input);
      }
    });
    input.addEventListener("change", () =>
      saveShortcutPref(shortcutInput, input),
    );
    input.addEventListener("input", () =>
      saveShortcutPref(shortcutInput, input),
    );
    resetButton.addEventListener("command", () => {
      input.value = formatShortcutForDisplay(
        DEFAULT_SHORTCUTS[shortcutInput.prefKey],
      );
      saveShortcutPref(shortcutInput, input);
    });
  });
}

function normalizeShortcutFromInputEvent(event: KeyboardEvent): string {
  return getShortcutFromKeyboardEvent(event);
}

function saveShortcutPref(
  shortcutInput: ShortcutInputConfig,
  input: HTMLInputElement,
) {
  const normalizedValue = normalizeShortcutString(input.value);
  const otherValue = normalizeShortcutString(
    getPref(shortcutInput.otherPrefKey),
  );
  if (normalizedValue !== "" && normalizedValue === otherValue) {
    input.value = formatShortcutForDisplay(getPref(shortcutInput.prefKey));
    setShortcutFeedback(getString("pref-shortcut-duplicate-error"));
    return;
  }
  if (isBareShiftLetterShortcut(normalizedValue)) {
    input.value = formatShortcutForDisplay(getPref(shortcutInput.prefKey));
    setShortcutFeedback(getString("pref-shortcut-native-conflict-error"));
    return;
  }
  input.value = formatShortcutForDisplay(normalizedValue);
  setPref(shortcutInput.prefKey, normalizedValue);
  setShortcutFeedback(getString("pref-shortcut-conflict-guidance"));
}

function setShortcutFeedback(message: string) {
  const feedback = addon.data.prefs!.window.document.querySelector(
    `#zotero-prefpane-${config.addonRef}-shortcut-feedback`,
  );
  if (feedback) {
    feedback.textContent = message;
  }
}
