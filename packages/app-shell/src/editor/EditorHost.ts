import BpmnModeler from 'bpmn-js/lib/Modeler';
import type { ExtensionModule } from '@bpmn-fork/extensions-core';
import type { ViewportState } from '@/types/documents';
import { svgToPngBlob } from '@/services/exporters';

interface EditorHostOptions {
  container: HTMLElement;
  extensions?: ExtensionModule[];
  onDirtyChange?: () => void;
  onViewportChange?: (viewport: ViewportState) => void;
}

export class EditorHost {
  private modeler: any;

  constructor(options: EditorHostOptions) {
    const additionalModules = options.extensions?.flatMap((extension) => extension.additionalModules ?? []) ?? [];
    const moddleExtensions = Object.assign(
      {},
      ...options.extensions?.map((extension) => extension.moddleExtensions ?? {}) ?? [],
    );

    this.modeler = new BpmnModeler({
      container: options.container,
      additionalModules,
      moddleExtensions,
      keyboard: {
        bindTo: document,
      },
    });

    this.modeler.on('commandStack.changed', () => {
      options.onDirtyChange?.();
      options.onViewportChange?.(this.getViewport());
    });

    this.modeler.on('canvas.viewbox.changed', () => {
      options.onViewportChange?.(this.getViewport());
    });
  }

  async createDiagram(xml: string): Promise<void> {
    await this.modeler.importXML(xml);
    this.fitViewport();
  }

  async importXml(xml: string, viewport?: ViewportState): Promise<void> {
    await this.modeler.importXML(xml);

    if (viewport) {
      this.setViewport(viewport);
      return;
    }

    this.fitViewport();
  }

  async saveXml(): Promise<string> {
    const result = await this.modeler.saveXML({ format: true });
    return result.xml as string;
  }

  async saveSvg(): Promise<string> {
    const result = await this.modeler.saveSVG();
    return result.svg as string;
  }

  async savePng(): Promise<Blob> {
    const svg = await this.saveSvg();
    return svgToPngBlob(svg);
  }

  undo(): void {
    this.modeler.get('commandStack').undo();
  }

  redo(): void {
    this.modeler.get('commandStack').redo();
  }

  zoom(step: number): void {
    const canvas = this.modeler.get('canvas');
    const currentZoom = canvas.zoom();
    canvas.zoom(Math.max(0.2, Math.min(4, currentZoom + step)));
  }

  fitViewport(): void {
    this.modeler.get('canvas').zoom('fit-viewport');
  }

  getViewport(): ViewportState {
    const viewbox = this.modeler.get('canvas').viewbox();
    return {
      scale: viewbox.scale,
      x: viewbox.x,
      y: viewbox.y,
    };
  }

  setViewport(viewport: ViewportState): void {
    this.modeler.get('canvas').viewbox(viewport);
  }

  destroy(): void {
    this.modeler.destroy();
  }
}

