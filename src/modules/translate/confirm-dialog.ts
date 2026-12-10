import { translateModes } from "../../config";
import { mountModelControls } from "../model-controls";
import { getString } from "../../utils/locale";
import { getPref, setPref } from "../../utils/prefs";
import { getLanguageOptions } from "../language";
import type { Language } from "../language/types";

export type ConfirmationArticleInfo = {
  count: number;
  title?: string;
  metadata?: string;
};

export async function showConfirmationDialog(
  articleInfo?: ConfirmationArticleInfo,
): Promise<{
  action: "confirm" | "cancel";
  data?: {
    targetLanguage: Language;
    translateMode: string;
    translateModel: string;
    reasoningEffort: string;
    serviceTier: string;
    autoExtractGlossary: boolean;
    skipReferences: boolean;
  };
}> {
  const dialogData: { [key: string | number]: any } = {
    targetLanguage: getPref("targetLanguage"),
    translateMode: getPref("translateMode"),
    translateModel: getPref("translateModel"),
    reasoningEffort: getPref("reasoningEffort"),
    serviceTier: getPref("serviceTier"),
    autoExtractGlossary: getPref("autoExtractGlossary"),
    skipReferences: getPref("skipReferences"),
  };
  const articleTitle =
    articleInfo?.title || getString("confirm-article-unknown");
  const articleMetadata = articleInfo?.metadata;
  const articleSummary =
    articleInfo && articleInfo.count > 1
      ? getString("confirm-article-multiple", {
          args: { count: articleInfo.count },
        })
      : getString("confirm-article-single");

  const selectField = (
    id: string,
    label: string,
    choices: { value: string; label: string }[],
  ) => ({
    tag: "div",
    namespace: "html" as const,
    classList: ["codexpdf-field"],
    children: [
      {
        tag: "label",
        namespace: "html" as const,
        attributes: { for: id },
        properties: { textContent: label },
      },
      {
        tag: "select",
        namespace: "html" as const,
        id,
        attributes: { "data-bind": id, "data-prop": "value" },
        children: choices.map(({ value, label }) => ({
          tag: "option",
          namespace: "html" as const,
          properties: { value, textContent: label },
        })),
      },
    ],
  });

  const checkbox = (id: string, preference: string, label: string) => ({
    tag: "label",
    namespace: "html" as const,
    classList: ["codexpdf-check"],
    children: [
      {
        tag: "input",
        namespace: "html" as const,
        id,
        attributes: {
          type: "checkbox",
          "data-bind": preference,
          "data-prop": "checked",
        },
      },
      {
        tag: "span",
        namespace: "html" as const,
        properties: { textContent: label },
      },
    ],
  });

  const screen = Zotero.getMainWindow().screen;
  const dialogHelper = new ztoolkit.Dialog(1, 1)
    .addCell(0, 0, {
      tag: "div",
      namespace: "html",
      id: "codexpdf-confirm-form",
      children: [
        {
          tag: "style",
          namespace: "html",
          properties: {
            textContent: `
            html, body { height: 100%; margin: 0; overflow: hidden; }
            #codexpdf-confirm-shell {
              display: grid; grid-template-rows: minmax(0, 1fr) auto;
              height: 100%; width: 100%; box-sizing: border-box;
            }
            #codexpdf-confirm-shell > :first-child,
            #codexpdf-confirm-shell > :first-child > :first-child {
              display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr);
              min-width: 0; min-height: 0;
            }
            #codexpdf-confirm-form {
              overflow: auto; padding: 14px 18px; box-sizing: border-box;
              min-height: 0; min-width: 0; display: grid;
              grid-template-columns: minmax(0, 1fr); align-content: start; gap: 12px;
            }
            .codexpdf-article { border-bottom: 1px solid var(--fill-quinary); padding-bottom: 10px; }
            .codexpdf-article small { display: block; color: var(--fill-secondary); }
            .codexpdf-article strong {
              display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
              overflow: hidden; overflow-wrap: anywhere; margin: 3px 0;
            }
            .codexpdf-field { display: grid; gap: 4px; }
            .codexpdf-field select { width: 100%; min-width: 0; margin: 0; min-height: 26px; }
            .codexpdf-check { display: flex; align-items: baseline; gap: 8px; overflow-wrap: anywhere; }
            .codexpdf-check input { flex: none; margin: 0; }
            #codexpdf-confirm-footer {
              display: flex; justify-content: flex-end; gap: 8px; padding: 10px 18px;
              border-top: 1px solid var(--fill-quinary); box-sizing: border-box;
            }
            #codexpdf-confirm-footer > * { margin: 0 !important; }
          `,
          },
        },
        {
          tag: "header",
          namespace: "html",
          classList: ["codexpdf-article"],
          children: [
            {
              tag: "small",
              namespace: "html",
              properties: { textContent: articleSummary },
            },
            {
              tag: "strong",
              namespace: "html",
              attributes: { title: articleTitle },
              properties: { textContent: articleTitle },
            },
            ...(articleMetadata
              ? [
                  {
                    tag: "small",
                    namespace: "html" as const,
                    properties: { textContent: articleMetadata },
                  },
                ]
              : []),
          ],
        },
        selectField(
          "targetLanguage",
          getString("confirm-target-language"),
          getLanguageOptions(Zotero.locale as Language),
        ),
        selectField(
          "translateMode",
          getString("confirm-translate-mode"),
          translateModes.map(({ value, label }) => ({
            value,
            label: getString(label),
          })),
        ),
        { tag: "div", namespace: "html", id: "codexpdf-model-controls" },
        checkbox(
          "codexpdf-glossary",
          "autoExtractGlossary",
          getString("confirm-glossary"),
        ),
        checkbox(
          "codexpdf-skip-references",
          "skipReferences",
          getString("confirm-skip-references"),
        ),
      ],
    })
    .addButton(getString("confirm-yes"), "confirm")
    .addButton(getString("confirm-cancel"), "cancel")
    .setDialogData(dialogData)
    .open(getString("confirm-title"), {
      centerscreen: true,
      resizable: true,
      fitContent: false,
      width: Math.min(480, screen.availWidth - 32),
      height: Math.min(600, screen.availHeight - 80),
    });

  addon.data.dialog = dialogHelper;
  await dialogData.loadLock.promise;
  const doc = dialogHelper.window.document;
  // The toolkit places the form in a row and the action buttons in its sibling.
  const footer = doc.getElementById("confirm")?.parentElement?.parentElement;
  if (footer?.parentElement) {
    footer.id = "codexpdf-confirm-footer";
    footer.parentElement.id = "codexpdf-confirm-shell";
  }
  const host = doc.getElementById("codexpdf-model-controls");
  if (host) {
    await mountModelControls(
      host,
      (model, effort, serviceTier) => {
        dialogData.translateModel = model;
        dialogData.reasoningEffort = effort;
        dialogData.serviceTier = serviceTier;
      },
      { inline: true },
    );
  }
  await dialogData.unloadLock.promise;
  addon.data.dialog = undefined;
  if (addon.data.alive) {
    if (dialogData._lastButtonId === "confirm") {
      setPref("targetLanguage", dialogData.targetLanguage);
      setPref("translateMode", dialogData.translateMode);
      setPref("translateModel", dialogData.translateModel);
      setPref("reasoningEffort", dialogData.reasoningEffort);
      setPref("serviceTier", dialogData.serviceTier);
      setPref("autoExtractGlossary", dialogData.autoExtractGlossary);
      setPref("skipReferences", dialogData.skipReferences);
      return {
        action: "confirm",
        data: dialogData as {
          targetLanguage: Language;
          translateMode: string;
          translateModel: string;
          reasoningEffort: string;
          serviceTier: string;
          autoExtractGlossary: boolean;
          skipReferences: boolean;
        },
      };
    } else {
      return {
        action: "cancel",
      };
    }
  }
  return {
    action: "cancel",
  };
}
