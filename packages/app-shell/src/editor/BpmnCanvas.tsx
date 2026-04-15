import { Box, CircularProgress, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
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

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const editor = new EditorHost({
      container: containerRef.current,
      extensions,
      onDirtyChange,
      onViewportChange,
    });

    onReady(editor);
    setIsReady(true);

    return () => {
      try {
        editor.destroy();
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Failed to destroy editor.'));
      }
    };
  }, [extensions, onDirtyChange, onError, onReady, onViewportChange]);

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

