import { getString } from "../utils/locale";
import { getPref } from "../utils/prefs";

type Model = {
  slug: string;
  supported_reasoning_levels?: { effort: string }[];
};
const fallbackEfforts = [
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "ultra",
];
const html = "http://www.w3.org/1999/xhtml";

async function readModels(): Promise<Model[]> {
  try {
    const env = Cc["@mozilla.org/process/environment;1"].getService(
      Ci.nsIEnvironment,
    );
    const home =
      env.get("CODEX_HOME") ||
      PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".codex");
    const data = JSON.parse(
      await IOUtils.readUTF8(PathUtils.join(home, "models_cache.json")),
    );
    return data.models.filter(
      (m: Model & { visibility?: string }) =>
        typeof m.slug === "string" && m.visibility !== "hide",
    );
  } catch {
    return [];
  }
}

type Choice = readonly [value: string, label: string];

export async function mountModelControls(
  host: Element,
  changed: (model: string, effort: string, serviceTier: string) => void,
  { inline = false } = {},
) {
  const doc = host.ownerDocument!;
  const catalog = await readModels();
  let model = getPref("translateModel") || "";
  let effort = getPref("reasoningEffort") || "";
  let serviceTier = getPref("serviceTier") || "";
  const useDefault = "@default";
  const custom = "@custom";
  const defaultChoice: Choice = [useDefault, getString("codex-default")];
  const customLabel = getString("codex-custom");
  function element<K extends keyof HTMLElementTagNameMap>(tag: K) {
    return doc.createElementNS(html, tag) as HTMLElementTagNameMap[K];
  }

  function choiceGroup(key: string, onChange: (value: string) => void) {
    const id = addon.data.config.addonRef + "-" + key;
    const title = getString(key);
    const row = element("div");
    const label = element("label");
    label.textContent = title;
    row.style.margin = "6px 0";
    row.appendChild(label);
    host.appendChild(row);

    if (!inline) {
      row.style.cssText += ";display:flex;align-items:center;gap:10px";
      const select = element("select");
      select.id = id;
      select.style.minWidth = "180px";
      label.htmlFor = id;
      row.appendChild(select);
      select.addEventListener("change", () => onChange(select.value));
      return {
        row,
        populate(choices: Choice[], current: string) {
          select.replaceChildren();
          for (const [value, text] of choices) {
            const option = element("option");
            option.value = value;
            option.textContent = text;
            select.appendChild(option);
          }
          select.value = current;
        },
      };
    }

    const group = element("div");
    group.id = id + "-options";
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", title);
    group.style.cssText = "display:flex;flex-wrap:wrap;gap:4px 10px";
    let summary: HTMLElement | undefined;
    if (key === "codex-model") {
      const details = element("details");
      summary = element("summary");
      summary.id = id;
      summary.style.cssText =
        "display:list-item;cursor:pointer;padding:4px 8px;border:1px solid var(--fill-tertiary, currentColor);border-radius:4px";
      summary.setAttribute("aria-labelledby", id + "-label " + id);
      group.style.cssText =
        "display:flex;flex-direction:column;max-height:9em;overflow:auto;padding:4px 8px;gap:3px";
      details.append(summary, group);
      row.appendChild(details);
    } else {
      row.appendChild(group);
    }
    label.id = id + "-label";
    label.style.display = "block";
    return {
      row,
      populate(choices: Choice[], current: string) {
        group.replaceChildren();
        for (const [value, text] of choices) {
          const caption = element("label");
          caption.style.cssText =
            "display:inline-flex;align-items:center;gap:4px;cursor:pointer";
          const radio = element("input");
          radio.type = "radio";
          radio.name = id;
          radio.value = value;
          radio.checked = value === current;
          radio.style.cssText = "appearance:auto;margin:0";
          caption.append(radio, doc.createTextNode(text));
          group.appendChild(caption);
          if (summary && radio.checked) summary.textContent = text;
          radio.addEventListener("change", () => {
            if (radio.checked) {
              if (summary) summary.textContent = text;
              onChange(value);
            }
          });
        }
      },
    };
  }

  host.replaceChildren();
  const input = element("input");
  input.id = addon.data.config.addonRef + "-codex-model-custom";
  input.type = "text";
  input.setAttribute("aria-label", customLabel);
  input.placeholder = customLabel;
  input.style.width = "180px";

  const models = choiceGroup("codex-model", (selected) => {
    input.hidden = selected !== custom;
    if (selected === custom) input.focus();
    model =
      selected === custom
        ? input.value.trim()
        : selected === useDefault
          ? ""
          : selected;
    refreshEfforts();
    changed(model, effort, serviceTier);
  });
  const modelChoice = !model
    ? useDefault
    : catalog.some((m) => m.slug === model)
      ? model
      : custom;
  models.populate(
    [
      defaultChoice,
      ...catalog.map(({ slug }): Choice => [slug, slug]),
      [custom, customLabel],
    ],
    modelChoice,
  );
  models.row.after(input);
  input.hidden = modelChoice !== custom;
  input.value = input.hidden ? "" : model;
  input.addEventListener("input", () => {
    model = input.value.trim();
    refreshEfforts();
    changed(model, effort, serviceTier);
  });

  const efforts = choiceGroup("codex-effort", (selected) => {
    effort = selected === useDefault ? "" : selected;
    changed(model, effort, serviceTier);
  });
  const speed = choiceGroup("codex-speed", (selected) => {
    serviceTier = selected === useDefault ? "" : selected;
    changed(model, effort, serviceTier);
  });
  speed.populate(
    [
      defaultChoice,
      ["default", getString("codex-speed-standard")],
      ["fast", getString("codex-speed-fast")],
    ],
    serviceTier || useDefault,
  );
  function refreshEfforts() {
    const allowed = catalog
      .find((m) => m.slug === model)
      ?.supported_reasoning_levels?.map((e) => e.effort);
    const choices = allowed?.length ? allowed : fallbackEfforts;
    if (!choices.includes(effort)) effort = "";
    efforts.populate(
      [defaultChoice, ...choices.map((value): Choice => [value, value])],
      effort || useDefault,
    );
  }
  refreshEfforts();
}
