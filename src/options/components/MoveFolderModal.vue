<script setup lang="ts">
import { uiLocale } from '../../shared/i18n/locale';
import { editorText as t } from '../../shared/i18n/editor';
import { computed, ref, watch } from 'vue';
import type { CloudFolderRecord } from '../../shared/types';
import FileIcon from '../../shared/FileIcon.vue';
import ToolbarIconButton from './ToolbarIconButton.vue';

const props = defineProps<{
  visible: boolean;
  folders: CloudFolderRecord[];
  itemCount: number;
  currentFolderId: number;
  excludeFolderIds?: number[];
  moving?: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'confirm', targetFolderId: number): void;
  (e: 'create-folder', payload: { parentId: number; name: string }): void;
}>();

interface FolderTreeNode {
  id: number;
  name: string;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  disabled: boolean;
}

const selectedTargetId = ref(0);
const expandedIds = ref<Set<number>>(new Set([0]));
const newFolderName = ref('');
const creating = ref(false);

const excludedSet = computed(() => {
  const excluded = new Set<number>(props.excludeFolderIds ?? []);
  if (excluded.size === 0) return excluded;
  const byParent = new Map<number, number[]>();
  for (const f of props.folders) {
    if (!f.id) continue;
    const list = byParent.get(f.parentId ?? 0) ?? [];
    list.push(f.id);
    byParent.set(f.parentId ?? 0, list);
  }
  const queue = Array.from(excluded);
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const childId of byParent.get(id) ?? []) {
      if (!excluded.has(childId)) {
        excluded.add(childId);
        queue.push(childId);
      }
    }
  }
  return excluded;
});

function expandAncestors(folderId: number) {
  const byId = new Map<number, CloudFolderRecord>();
  for (const f of props.folders) {
    if (f.id) byId.set(f.id, f);
  }
  const next = new Set(expandedIds.value);
  next.add(0);
  let cursor = folderId;
  const guard = new Set<number>();
  while (cursor > 0 && !guard.has(cursor)) {
    guard.add(cursor);
    next.add(cursor);
    cursor = byId.get(cursor)?.parentId ?? 0;
  }
  expandedIds.value = next;
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      selectedTargetId.value = excludedSet.value.has(props.currentFolderId)
        ? 0
        : props.currentFolderId;
      expandedIds.value = new Set([0]);
      expandAncestors(props.currentFolderId);
      newFolderName.value = '';
      creating.value = false;
    }
  }
);

const treeNodes = computed<FolderTreeNode[]>(() => {
  const byParent = new Map<number, CloudFolderRecord[]>();
  for (const folder of props.folders) {
    const pid = folder.parentId ?? 0;
    const list = byParent.get(pid) ?? [];
    list.push(folder);
    byParent.set(pid, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name, uiLocale));
  }

  const rootChildren = byParent.get(0) ?? [];
  const rootExpanded = expandedIds.value.has(0);
  const result: FolderTreeNode[] = [
    {
      id: 0,
      name: t.myFiles,
      depth: 0,
      hasChildren: rootChildren.length > 0,
      expanded: rootExpanded,
      disabled: false
    }
  ];

  if (!rootExpanded) return result;

  const visited = new Set<number>();
  function walk(parentId: number, depth: number) {
    const children = byParent.get(parentId) ?? [];
    for (const child of children) {
      if (!child.id || visited.has(child.id)) continue;
      visited.add(child.id);
      const subChildren = byParent.get(child.id) ?? [];
      const isExpanded = expandedIds.value.has(child.id);
      result.push({
        id: child.id,
        name: child.name,
        depth,
        hasChildren: subChildren.length > 0,
        expanded: isExpanded,
        disabled: excludedSet.value.has(child.id)
      });
      if (isExpanded && subChildren.length > 0) {
        walk(child.id, depth + 1);
      }
    }
  }

  walk(0, 1);
  return result;
});

function toggleExpand(id: number) {
  const next = new Set(expandedIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedIds.value = next;
}

function selectNode(node: FolderTreeNode) {
  if (node.disabled) return;
  selectedTargetId.value = node.id;
}

function handleCreateInline() {
  const trimmed = newFolderName.value.trim();
  if (!trimmed) return;
  const parentId = excludedSet.value.has(selectedTargetId.value) ? 0 : selectedTargetId.value;
  const next = new Set(expandedIds.value);
  next.add(parentId);
  expandedIds.value = next;
  emit('create-folder', { parentId, name: trimmed });
  newFolderName.value = '';
  creating.value = false;
}
</script>

<template>
  <div v-if="visible" class="modal-mask" @click.self="emit('close')">
    <div class="modal-card move-modal">
      <div class="modal-header">
        <div class="h-row">
          <h3 class="modal-title">{{ t.moveTo }}</h3>
          <span class="move-count-pill">{{ t.selected(itemCount) }}</span>
        </div>
        <ToolbarIconButton icon="close" :label="t.close" @click="emit('close')" />
      </div>

      <div class="folder-tree-list" role="tree" :aria-label="t.destination">
        <div
          v-for="node in treeNodes"
          :key="node.id"
          role="treeitem"
          :aria-selected="selectedTargetId === node.id"
          :aria-expanded="node.hasChildren ? node.expanded : undefined"
          class="folder-tree-item"
          :class="{
            'folder-tree-selected': selectedTargetId === node.id,
            'folder-tree-disabled': node.disabled
          }"
          :style="{ paddingLeft: `${8 + node.depth * 18}px` }"
          @click="selectNode(node)"
          @dblclick="node.hasChildren && toggleExpand(node.id)"
        >
          <button
            v-if="node.hasChildren"
            type="button"
            class="tree-toggle"
            :aria-label="node.expanded ? t.collapse : t.expand"
            @click.stop="toggleExpand(node.id)"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              :class="{ 'chevron-open': node.expanded }"
              aria-hidden="true"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
          <span v-else class="tree-toggle-spacer" aria-hidden="true" />

          <FileIcon kind="folder" :size="16" class="folder-tree-icon" />
          <span class="folder-tree-name">{{ node.name }}</span>

          <svg
            v-if="selectedTargetId === node.id"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="folder-tree-check"
            aria-hidden="true"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
      </div>

      <div v-if="creating" class="move-create-row h-row">
        <input
          v-model="newFolderName"
          type="text"
          class="ctl-input move-create-input"
          :placeholder="t.folderName"
          @keyup.enter="handleCreateInline"
          @keyup.escape="creating = false"
        />
        <button type="button" class="ctl-btn ctl-btn-primary" @click="handleCreateInline">
          {{ t.create }}
        </button>
        <button type="button" class="ctl-btn" @click="creating = false">{{ t.cancel }}</button>
      </div>

      <div class="move-footer h-row">
        <button type="button" class="ctl-btn" @click="creating = !creating">
          {{ t.newFolder }}
        </button>
        <div class="h-row">
          <button type="button" class="ctl-btn" @click="emit('close')">{{ t.cancel }}</button>
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="moving || excludedSet.has(selectedTargetId)"
            @click="emit('confirm', selectedTargetId)"
          >
            {{ moving ? t.moving : t.confirm }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.move-modal {
  width: 480px;
  max-width: 94vw;
}

.move-count-pill {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #f3f4f6;
  color: #4b5563;
}

.folder-tree-list {
  max-height: 290px;
  min-height: 180px;
  overflow-y: auto;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #f9fafb;
  padding: 6px;
  margin-bottom: 10px;
}

.folder-tree-item {
  width: 100%;
  height: 30px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  padding-right: 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: #1f2937;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
  margin-bottom: 4px;
  user-select: none;
}

.folder-tree-item:last-child {
  margin-bottom: 0;
}

.folder-tree-item:hover:not(.folder-tree-disabled) {
  background: #f3f4f6;
}

.folder-tree-item.folder-tree-selected {
  background: #e0f2fe;
  border-color: #06a7ff;
  color: #0284c7;
  font-weight: 600;
}

.folder-tree-item.folder-tree-disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.tree-toggle {
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  background: transparent;
  color: #6b7280;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  margin-right: 4px;
  border-radius: 4px;
}

.tree-toggle:hover {
  background: rgba(15, 23, 42, 0.06);
  color: #111827;
}

.tree-toggle svg {
  transition: transform 0.14s ease;
}

.tree-toggle svg.chevron-open {
  transform: rotate(90deg);
}

.tree-toggle-spacer {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  margin-right: 4px;
}

.folder-tree-icon {
  margin-right: 8px;
  flex-shrink: 0;
}

.folder-tree-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder-tree-check {
  margin-left: 8px;
  color: #0284c7;
  flex-shrink: 0;
}

.move-create-row {
  margin-bottom: 10px;
}

.move-create-input {
  flex: 1;
  min-width: 0;
}

.move-footer {
  justify-content: space-between;
}
</style>
