import { Box, CircularProgress, Typography } from '@mui/material';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ExtensionModule } from '@bpmn-fork/extensions-core';
import type { ViewportState } from '@/types/documents';
import { EditorHost } from './EditorHost';

interface BpmnCanvasProps {
  extensions: ExtensionModule[];
  onReady: (editor: EditorHost) => void;
  onDirtyChange: () => void;
  onViewportChange: (viewport: ViewportState) => void;
  onError: (error: Error) => void;
}

export function BpmnCanvas({
  extensions,
  onReady,
  onDirtyChange,
  onViewportChange,
  onError,
}: BpmnCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isReady, setIsReady] = useState(false);
  const emitReady = useEffectEvent(onReady);
  const emitDirtyChange = useEffectEvent(onDirtyChange);
  const emitViewportChange = useEffectEvent(onViewportChange);
  const emitError = useEffectEvent(onError);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const editor = new EditorHost({
      container: containerRef.current,
      extensions,
      onDirtyChange: () => emitDirtyChange(),
      onViewportChange: (viewport) => emitViewportChange(viewport),
    });

    emitReady(editor);
    setIsReady(true);

    return () => {
      setIsReady(false);

      try {
        editor.destroy();
      } catch (error) {
        emitError(error instanceof Error ? error : new Error('Failed to destroy editor.'));
      }
    };
  }, [extensions]);

  return (
    <Box className="bpmn-canvas">
      {!isReady && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            gap: 1,
            zIndex: 1,
          }}
        >
          <CircularProgress color="secondary" />
          <Typography variant="body2" color="text.secondary">
            Loading BPMN modeler…
          </Typography>
        </Box>
      )}
      <div ref={containerRef} />
    </Box>
  );
}
