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

export async function mountModelControls(
  host: Element,
  changed: (model: string, effort: string, serviceTier: string) => void,
) {
  const doc = host.ownerDocument!;
  const catalog = await readModels();
  let model = getPref("translateModel") || "";
  let effort = getPref("reasoningEffort") || "";
  let serviceTier = getPref("serviceTier") || "";
  const standard = getString("codex-default");
  function menu(labelKey: string) {
    const row = doc.createElementNS(html, "div") as HTMLDivElement;
    row.style.cssText = "display:flex;align-items:center;gap:10px;margin:6px 0";
    const label = doc.createElementNS(html, "label");
    label.textContent = getString(labelKey);
    const list = doc.createElementNS(html, "select") as HTMLSelectElement;
    list.id = addon.data.config.addonRef + "-" + labelKey;
    list.setAttribute("aria-label", label.textContent);
    list.style.minWidth = "180px";
    label.setAttribute("for", list.id);
    row.append(label, list);
    host.appendChild(row);
    return { list, row };
  }
  function option(list: HTMLSelectElement, value: string, label: string) {
    const item = doc.createElementNS(html, "option") as HTMLOptionElement;
    item.value = value;
    item.textContent = label;
    list.appendChild(item);
  }
  host.replaceChildren();
  const models = menu("codex-model");
  const useDefault = "@default",
    custom = "@custom";
  option(models.list, useDefault, standard);
  for (const { slug } of catalog) option(models.list, slug, slug);
  option(models.list, custom, getString("codex-custom"));
  const input = doc.createElementNS(html, "input") as HTMLInputElement;
  input.type = "text";
  input.setAttribute("aria-label", getString("codex-custom"));
  input.placeholder = getString("codex-custom");
  input.style.width = "180px";
  models.row.after(input);
  models.list.value = !model
    ? useDefault
    : catalog.some((m) => m.slug === model)
      ? model
      : custom;
  input.hidden = models.list.value !== custom;
  input.value = input.hidden ? "" : model;
  const efforts = menu("codex-effort");
  const speed = menu("codex-speed");
  option(speed.list, useDefault, standard);
  option(speed.list, "default", getString("codex-speed-standard"));
  option(speed.list, "fast", getString("codex-speed-fast"));
  speed.list.value = serviceTier || useDefault;
  function refreshEfforts() {
    const allowed = catalog
      .find((m) => m.slug === model)
      ?.supported_reasoning_levels?.map((e) => e.effort);
    const choices = allowed?.length ? allowed : fallbackEfforts;
    efforts.list.replaceChildren();
    option(efforts.list, useDefault, standard);
    for (const value of choices) option(efforts.list, value, value);
    if (!choices.includes(effort)) effort = "";
    efforts.list.value = effort || useDefault;
  }
  refreshEfforts();
  models.list.addEventListener("change", () => {
    const selected = models.list.value;
    input.hidden = selected !== custom;
    model =
      selected === custom
        ? input.value.trim()
        : selected === useDefault
          ? ""
          : selected;
    if (!input.hidden) input.focus();
    refreshEfforts();
    changed(model, effort, serviceTier);
  });
  input.addEventListener("input", () => {
    model = input.value.trim();
    refreshEfforts();
    changed(model, effort, serviceTier);
  });
  efforts.list.addEventListener("change", () => {
    effort = efforts.list.value === useDefault ? "" : efforts.list.value;
    changed(model, effort, serviceTier);
  });
  speed.list.addEventListener("change", () => {
    serviceTier = speed.list.value === useDefault ? "" : speed.list.value;
    changed(model, effort, serviceTier);
  });
}
