import { saveTranslationData } from "./persistence";
import { showTaskManager, updateTaskInList } from "./task-manager";
import type { TranslationTaskData } from "../../types";
import { getPref } from "../../utils/prefs";
import { showConfirmationDialog } from "./confirm-dialog";
import { translatePDF } from "./translate";
import { newJobID } from "./local-worker";
import { getString } from "../../utils/locale";
import { showDialog } from "../../utils/dialog";
import { Language } from "../language/types";

const ATTR_TAG = "BabelDOC_translated";

/**
 * Check if attachment is already in the translation task list
 */
export function isAttachmentInTaskList(attachmentId: number): boolean {
  return !!addon.data.task.translationTaskList?.find(
    (task) =>
      task.attachmentId === attachmentId &&
      (task.status === "queued" || task.status === "translating"),
  );
}

type ConfirmationArticleInfo = {
  count: number;
  title?: string;
  metadata?: string;
};

export async function addTasksToQueue() {
  await addTasksToQueueFromTasks(await getTranslationTasks());
}

export async function addTasksToQueueByIds(ids: number[]) {
  await addTasksToQueueFromTasks(await getTranslationTasksByIds(ids));
}

async function addTasksToQueueFromTasks(tasksToQueue: TranslationTaskData[]) {
  if (tasksToQueue.length === 0) {
    ztoolkit.log("No valid PDF attachments found to add to the queue.");
    showDialog({
      title: getString("task-no-pdf"),
    });
    return;
  }
  const translateMode = getPref("translateMode");
  const translateModel = getPref("translateModel");
  const targetLanguage = getPref("targetLanguage") as Language;
  const confirmResult = await showConfirmationDialog(
    getConfirmationArticleInfo(tasksToQueue),
  );
  if (confirmResult.action === "cancel") {
    return;
  }

  const seen = new Set<number>();
  const accepted = tasksToQueue.filter((task) => {
    if (
      seen.has(task.attachmentId) ||
      isAttachmentInTaskList(task.attachmentId)
    )
      return false;
    seen.add(task.attachmentId);
    return true;
  });
  for (const task of accepted) {
    task.translateMode = confirmResult.data?.translateMode ?? translateMode;
    task.translateModel = confirmResult.data?.translateModel ?? translateModel;
    task.reasoningEffort =
      confirmResult.data?.reasoningEffort ?? getPref("reasoningEffort");
    task.serviceTier = confirmResult.data?.serviceTier ?? task.serviceTier;
    task.autoExtractGlossary =
      confirmResult.data?.autoExtractGlossary ?? task.autoExtractGlossary;
    task.skipReferences =
      confirmResult.data?.skipReferences ?? task.skipReferences;
    task.targetLanguage = confirmResult.data?.targetLanguage ?? targetLanguage;
  }
  addon.data.task.translationGlobalQueue.push(...accepted);
  addon.data.task.translationTaskList.push(...accepted);
  // Save the updated queues
  saveTranslationData();

  startQueueProcessing();
}

// get translation tasks by specific attachment ids
async function getTranslationTasksByIds(
  ids: number[],
): Promise<TranslationTaskData[]> {
  const tasks: TranslationTaskData[] = [];

  for (const id of ids) {
    try {
      const item = Zotero.Items.get(id);
      if (!item) {
        ztoolkit.log(`Item with id ${id} not found, skipping.`);
        continue;
      }

      const itemTasks = await processItemForTranslation(item);
      tasks.push(...itemTasks);
    } catch (error) {
      ztoolkit.log(`Error processing item with id ${id}:`, error);
      continue;
    }
  }

  ztoolkit.log("Found tasks by ids (after refined deduplication):", tasks);
  return tasks;
}

// get translation tasks from selected items
async function getTranslationTasks(): Promise<TranslationTaskData[]> {
  const selectedItems = Zotero.getActiveZoteroPane().getSelectedItems();
  const tasks: TranslationTaskData[] = [];

  for (const item of selectedItems) {
    try {
      const itemTasks = await processItemForTranslation(item);
      tasks.push(...itemTasks);
    } catch (error) {
      ztoolkit.log(`Error processing selected item ${item.id}:`, error);
      continue;
    }
  }

  ztoolkit.log("Found tasks (after refined deduplication):", tasks);
  return tasks;
}

function getConfirmationArticleInfo(
  tasksToQueue: TranslationTaskData[],
): ConfirmationArticleInfo {
  const firstTask = tasksToQueue[0];
  const uniqueParentIds = new Set(
    tasksToQueue
      .map((task) => task.parentItemId || task.attachmentId)
      .filter((id): id is number => typeof id === "number"),
  );
  const parentItem = firstTask?.parentItemId
    ? Zotero.Items.get(firstTask.parentItemId)
    : undefined;
  const title = firstTask?.parentItemTitle || firstTask?.attachmentFilename;
  const metadataParts = [];
  if (parentItem?.firstCreator) {
    metadataParts.push(parentItem.firstCreator);
  }
  const date = parentItem?.getField("date", true, true) as string | undefined;
  const year = date?.substring(0, 4);
  if (year && year !== "0000") {
    metadataParts.push(year);
  }

  return {
    count: uniqueParentIds.size || tasksToQueue.length,
    title,
    metadata: metadataParts.join(" · "),
  };
}

// 处理单个条目，提取其中的PDF附件并创建翻译任务
async function processItemForTranslation(
  item: Zotero.Item,
): Promise<TranslationTaskData[]> {
  const tasks: TranslationTaskData[] = [];
  let parentItem: Zotero.Item | null = null;
  const attachmentsToProcess: Zotero.Item[] = [];

  if (item.isRegularItem()) {
    parentItem = item;
    const attachmentIds = item.getAttachments(false);
    // 只处理PDF附件
    for (const attachmentId of attachmentIds) {
      const attachment = Zotero.Items.get(attachmentId);
      if (shouldSkipAttachment(attachment)) {
        continue;
      }
      if (attachment && attachment.isPDFAttachment()) {
        attachmentsToProcess.push(attachment);
      }
    }
  } else if (item.isPDFAttachment()) {
    if (shouldSkipAttachment(item)) {
      return tasks;
    }
    const parentItemId = item.parentItemID;

    if (parentItemId) {
      const potentialParent = Zotero.Items.get(parentItemId);
      if (potentialParent && potentialParent.isRegularItem()) {
        parentItem = potentialParent;
        attachmentsToProcess.push(item);
      } else {
        ztoolkit.log(
          `Attachment ${item.id} has no valid parent item, skipping.`,
        );
        return tasks;
      }
    } else {
      attachmentsToProcess.push(item);
    }
  }

  for (const attachment of attachmentsToProcess) {
    const task = await createTranslationTask(attachment, parentItem);
    if (task) {
      tasks.push(task);
    }
  }

  return tasks;
}

// 检查附件是否应该跳过
export function shouldSkipAttachment(attachment: Zotero.Item): boolean {
  const hasTranslatedTag = attachment
    .getTags()
    .find((tagItem) => tagItem.tag === ATTR_TAG);
  const hasNameSuffix =
    attachment.attachmentFilename?.endsWith("_dual.pdf") ||
    attachment.attachmentFilename?.endsWith("_translation.pdf");
  if (hasTranslatedTag || hasNameSuffix) {
    ztoolkit.log(
      `Attachment ${attachment.id} is already a translation result, skipping.`,
    );
    return true;
  }
  return false;
}

// 为单个附件创建翻译任务
async function createTranslationTask(
  attachment: Zotero.Item,
  parentItem: Zotero.Item | null,
): Promise<TranslationTaskData | null> {
  const attachmentId = attachment.id;
  const attachmentFilename =
    attachment.attachmentFilename || `Attachment ${attachmentId}`;

  // Check attachment is already in the translation task list?
  const isInTaskList = isAttachmentInTaskList(attachmentId);
  // TODO 检查是否是已成功的翻译任务，给予提示
  // 1. 在 tasklist 中，并且状态是成功
  // 2. 有同名称的带 babeldoc tag 的翻译结果附件
  if (isInTaskList) {
    ztoolkit.log(
      `Attachment ${attachmentId} (${attachmentFilename}) is already in the translation task list, skipping.`,
    );
    return null;
  }
  // --- End Deduplication Checks ---

  // Proceed only if not deduplicated
  const exists = await attachment.fileExists();
  if (!exists) {
    ztoolkit.log(
      `Attachment file does not exist for ${attachmentId}, skipping.`,
    );
    return null;
  }

  const filePath = await attachment.getFilePathAsync();
  if (!filePath || !attachmentFilename) {
    ztoolkit.log(
      `Could not get path or valid filename for attachment ${attachmentId}, skipping.`,
    );
    return null;
  }

  const translateMode = getPref("translateMode");
  const translateModel = getPref("translateModel");
  const targetLanguage = getPref("targetLanguage") as Language;
  return {
    pdfId: newJobID(),
    reasoningEffort: getPref("reasoningEffort"),
    serviceTier: getPref("serviceTier"),
    requestConcurrency: getPref("requestConcurrency"),
    dualMode: getPref("dualMode"),
    enhanceCompatibility: getPref("enhanceCompatibility"),
    ocrWorkaround: getPref("ocrWorkaround"),
    autoExtractGlossary: getPref("autoExtractGlossary"),
    skipReferences: getPref("skipReferences"),
    richTextTranslate: getPref("richTextTranslate"),
    primaryFontFamily: getPref("primaryFontFamily"),
    layoutModel: getPref("layoutModel"),
    layoutAddress: getPref("layoutAddress"),
    customSystemPrompt: getPref("customSystemPrompt"),
    parentItemId: parentItem?.id,
    parentItemTitle: parentItem?.getField("title"),
    attachmentId: attachmentId,
    attachmentFilename: attachmentFilename,
    attachmentPath: filePath,
    status: "queued",
    targetLanguage: targetLanguage,
    translateModel: translateModel,
    translateMode: translateMode,
  };
}

export async function startQueueProcessing() {
  const state = addon.data.task;
  if (state.isQueueProcessing || !state.translationGlobalQueue.length) return;
  state.isQueueProcessing = true;
  void showTaskManager().catch((error) => Zotero.logError(error));
  try {
    while (addon.data.alive && state.translationGlobalQueue.length) {
      const task = state.translationGlobalQueue.shift()!;
      try {
        await translatePDF(task);
      } catch (error) {
        if (addon.data.alive)
          updateTaskInList(task.pdfId, {
            status: "failed",
            error: String(error),
          });
      }
    }
  } finally {
    state.isQueueProcessing = false;
  }
}
