import { describe, expect, it } from 'vitest';
import { buildJsonSnapshot, inferFileType, parseJsonSnapshot } from './fileFormats';

describe('fileFormats', () => {
  it('builds and parses a JSON snapshot', () => {
    const snapshot = buildJsonSnapshot({
      name: 'Order Flow',
      bpmnXml: '<xml />',
      dirty: false,
      source: 'xml',
      viewport: { scale: 1, x: 12, y: 24 },
    });

    const parsed = parseJsonSnapshot(JSON.stringify(snapshot));

    expect(parsed.name).toBe('Order Flow');
    expect(parsed.bpmnXml).toBe('<xml />');
    expect(parsed.viewport).toEqual({ scale: 1, x: 12, y: 24 });
  });

  it('rejects unsupported snapshots', () => {
    expect(() => parseJsonSnapshot(JSON.stringify({ version: 2 }))).toThrow(
      'Unsupported JSON snapshot format.',
    );
  });

  it('infers file types from name and contents', () => {
    expect(inferFileType('diagram.json', '<xml />')).toBe('json');
    expect(inferFileType('diagram.bpmn', '{"version":1}')).toBe('json');
    expect(inferFileType('diagram.bpmn', '<xml />')).toBe('xml');
  });
});
