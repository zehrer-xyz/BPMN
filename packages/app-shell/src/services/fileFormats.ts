import type { BpmnDocument, JsonSnapshotV1 } from '@/types/documents';

export function buildJsonSnapshot(document: BpmnDocument): JsonSnapshotV1 {
  return {
    version: 1,
    kind: 'bpmn-fork-editor',
    name: document.name,
    bpmnXml: document.bpmnXml,
    viewport: document.viewport,
    updatedAt: new Date().toISOString(),
  };
}

export function parseJsonSnapshot(raw: string): JsonSnapshotV1 {
  const parsed = JSON.parse(raw) as Partial<JsonSnapshotV1>;

  if (parsed.version !== 1 || parsed.kind !== 'bpmn-fork-editor') {
    throw new Error('Unsupported JSON snapshot format.');
  }

  if (!parsed.name || !parsed.bpmnXml) {
    throw new Error('JSON snapshot is missing required fields.');
  }

  return {
    version: 1,
    kind: 'bpmn-fork-editor',
    name: parsed.name,
    bpmnXml: parsed.bpmnXml,
    viewport: parsed.viewport,
    updatedAt: parsed.updatedAt ?? new Date().toISOString(),
  };
}

export function inferFileType(fileName: string, contents: string): 'json' | 'xml' {
  const lowerName = fileName.toLowerCase();

  if (lowerName.endsWith('.json')) {
    return 'json';
  }

  const trimmed = contents.trim();
  if (trimmed.startsWith('{')) {
    return 'json';
  }

  return 'xml';
}

