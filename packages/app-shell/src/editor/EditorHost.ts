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
  private destroyed = false;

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
      if (this.destroyed) {
        return;
      }

      options.onDirtyChange?.();
      const viewport = this.getViewport();
      if (viewport) {
        options.onViewportChange?.(viewport);
      }
    });

    this.modeler.on('canvas.viewbox.changed', () => {
      if (this.destroyed) {
        return;
      }

      const viewport = this.getViewport();
      if (viewport) {
        options.onViewportChange?.(viewport);
      }
    });
  }

  async createDiagram(xml: string): Promise<void> {
    if (this.destroyed) {
      return;
    }

    await this.modeler.importXML(xml);

    if (this.destroyed) {
      return;
    }

    this.fitViewport();
  }

  async importXml(xml: string, viewport?: ViewportState): Promise<void> {
    if (this.destroyed) {
      return;
    }

    await this.modeler.importXML(xml);

    if (this.destroyed) {
      return;
    }

    if (viewport) {
      this.setViewport(viewport);
      return;
    }

    this.fitViewport();
  }

  async saveXml(): Promise<string> {
    if (this.destroyed) {
      throw new Error('Editor has already been destroyed.');
    }

    const result = await this.modeler.saveXML({ format: true });
    return result.xml as string;
  }

  async saveSvg(): Promise<string> {
    if (this.destroyed) {
      throw new Error('Editor has already been destroyed.');
    }

    const result = await this.modeler.saveSVG();
    return result.svg as string;
  }

  async savePng(): Promise<Blob> {
    const svg = await this.saveSvg();
    return svgToPngBlob(svg);
  }

  undo(): void {
    if (this.destroyed) {
      return;
    }

    this.modeler.get('commandStack').undo();
  }

  redo(): void {
    if (this.destroyed) {
      return;
    }

    this.modeler.get('commandStack').redo();
  }

  zoom(step: number): void {
    if (this.destroyed) {
      return;
    }

    const canvas = this.modeler.get('canvas');
    const currentZoom = canvas.zoom();
    canvas.zoom(Math.max(0.2, Math.min(4, currentZoom + step)));
  }

  fitViewport(): void {
    if (this.destroyed) {
      return;
    }

    this.modeler.get('canvas').zoom('fit-viewport');
  }

  getViewport(): ViewportState | null {
    if (this.destroyed) {
      return null;
    }

    const viewbox = this.modeler.get('canvas').viewbox();
    return {
      scale: viewbox.scale,
      x: viewbox.x,
      y: viewbox.y,
    };
  }

  setViewport(viewport: ViewportState): void {
    if (this.destroyed) {
      return;
    }

    this.modeler.get('canvas').viewbox(viewport);
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;
    this.modeler.destroy();
  }
}
