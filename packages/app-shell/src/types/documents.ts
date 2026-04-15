export type DocumentSource = 'new' | 'xml' | 'json' | 'recovery';

export interface ViewportState {
  scale: number;
  x: number;
  y: number;
}

export interface BpmnDocument {
  name: string;
  bpmnXml: string;
  dirty: boolean;
  source: DocumentSource;
  viewport?: ViewportState;
}

export interface JsonSnapshotV1 {
  version: 1;
  kind: 'bpmn-fork-editor';
  name: string;
  bpmnXml: string;
  viewport?: ViewportState;
  updatedAt: string;
}

