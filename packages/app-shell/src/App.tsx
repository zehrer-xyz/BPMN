import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import FitScreenRoundedIcon from '@mui/icons-material/FitScreenRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import RedoRoundedIcon from '@mui/icons-material/RedoRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import SchemaRoundedIcon from '@mui/icons-material/SchemaRounded';
import UndoRoundedIcon from '@mui/icons-material/UndoRounded';
import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded';
import ZoomOutRoundedIcon from '@mui/icons-material/ZoomOutRounded';
import {
  Alert,
  AppBar,
  Box,
  Button,
  ButtonGroup,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Link,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { createExtensionRegistry } from '@bpmn-fork/extensions-core';
import { DEFAULT_BPMN_XML, DEFAULT_DIAGRAM_NAME } from '@/defaultDiagram';
import { BpmnCanvas } from '@/editor/BpmnCanvas';
import { EditorHost } from '@/editor/EditorHost';
import { buildJsonSnapshot, inferFileType, parseJsonSnapshot } from '@/services/fileFormats';
import { createStorageAdapter } from '@/services/storageAdapter';
import { downloadBlob, downloadText } from '@/services/exporters';
import type { BpmnDocument, JsonSnapshotV1, ViewportState } from '@/types/documents';

const storageAdapter = createStorageAdapter();
const extensionRegistry = createExtensionRegistry();

const initialDocument: BpmnDocument = {
  name: DEFAULT_DIAGRAM_NAME,
  bpmnXml: DEFAULT_BPMN_XML,
  dirty: false,
  source: 'new',
};

function createSafeFileName(name: string, extension: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram'}.${extension}`;
}

export default function App() {
  const [editor, setEditor] = useState<EditorHost | null>(null);
  const [documentState, setDocumentState] = useState<BpmnDocument>(initialDocument);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [recoverySnapshot, setRecoverySnapshot] = useState<JsonSnapshotV1 | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recoveryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.title = 'BPMN Editor';
  }, []);

  useEffect(() => {
    if (!storageAdapter.isAvailable()) {
      setStorageWarning('Persistent autosave is unavailable under this browser or file:// security context. Manual export remains the reliable save path.');
      return;
    }

    const recovery = storageAdapter.loadRecovery();
    if (recovery) {
      setRecoverySnapshot(recovery);
    }
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!documentState.dirty) {
        return;
      }

      event.preventDefault();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [documentState.dirty]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    void editor.createDiagram(initialDocument.bpmnXml).catch((error: Error) => {
      setErrorMessage(error.message);
    });
  }, [editor]);

  useEffect(() => {
    if (!editor || !documentState.dirty) {
      return;
    }

    if (!storageAdapter.isAvailable()) {
      return;
    }

    if (recoveryTimerRef.current) {
      window.clearTimeout(recoveryTimerRef.current);
    }

    recoveryTimerRef.current = window.setTimeout(() => {
      void saveRecoverySnapshot();
    }, 700);

    return () => {
      if (recoveryTimerRef.current) {
        window.clearTimeout(recoveryTimerRef.current);
      }
    };
  }, [documentState.dirty, documentState.name, documentState.viewport, editor]);

  async function saveRecoverySnapshot() {
    if (!editor) {
      return;
    }

    try {
      const bpmnXml = await editor.saveXml();
      const snapshot = buildJsonSnapshot({
        ...documentState,
        bpmnXml,
      });
      storageAdapter.saveRecovery(snapshot);
      setRecoverySnapshot(snapshot);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Autosave failed.');
    }
  }

  function updateViewport(viewport: ViewportState) {
    setDocumentState((current) => ({
      ...current,
      viewport,
    }));
    setZoomPercent(Math.round(viewport.scale * 100));
  }

  function markDirty() {
    setDocumentState((current) => ({
      ...current,
      dirty: true,
    }));
  }

  function confirmDiscard(): boolean {
    if (!documentState.dirty) {
      return true;
    }

    return window.confirm('Discard unsaved changes?');
  }

  async function loadBpmnDocument(nextDocument: BpmnDocument, markAsDirty = false) {
    if (!editor) {
      return;
    }

    await editor.importXml(nextDocument.bpmnXml, nextDocument.viewport);
    setDocumentState({
      ...nextDocument,
      dirty: markAsDirty,
    });
    setInfoMessage(`Loaded ${nextDocument.name}`);
  }

  async function handleNewDiagram() {
    if (!editor || !confirmDiscard()) {
      return;
    }

    await loadBpmnDocument(initialDocument);
    storageAdapter.clearRecovery();
    setRecoverySnapshot(null);
  }

  async function handleOpenFile() {
    if (!confirmDiscard()) {
      return;
    }

    fileInputRef.current?.click();
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const contents = await file.text();
      const fileType = inferFileType(file.name, contents);

      if (fileType === 'json') {
        const snapshot = parseJsonSnapshot(contents);
        await loadBpmnDocument({
          name: snapshot.name,
          bpmnXml: snapshot.bpmnXml,
          dirty: false,
          source: 'json',
          viewport: snapshot.viewport,
        });
      } else {
        await loadBpmnDocument({
          name: file.name.replace(/\.[^.]+$/, '') || DEFAULT_DIAGRAM_NAME,
          bpmnXml: contents,
          dirty: false,
          source: 'xml',
        });
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Import failed.');
    } finally {
      event.target.value = '';
    }
  }

  async function handleSaveXml() {
    if (!editor) {
      return;
    }

    try {
      const bpmnXml = await editor.saveXml();
      downloadText(bpmnXml, createSafeFileName(documentState.name, 'bpmn'), 'application/xml;charset=utf-8');
      setDocumentState((current) => ({
        ...current,
        bpmnXml,
        dirty: false,
      }));
      storageAdapter.clearRecovery();
      setInfoMessage('BPMN XML exported.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'XML export failed.');
    }
  }

  async function handleSaveJson() {
    if (!editor) {
      return;
    }

    try {
      const bpmnXml = await editor.saveXml();
      const snapshot = buildJsonSnapshot({
        ...documentState,
        bpmnXml,
      });
      downloadText(
        JSON.stringify(snapshot, null, 2),
        createSafeFileName(documentState.name, 'json'),
        'application/json;charset=utf-8',
      );
      setDocumentState((current) => ({
        ...current,
        bpmnXml,
        dirty: false,
      }));
      setInfoMessage('JSON snapshot exported.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'JSON export failed.');
    }
  }

  async function handleExportSvg() {
    if (!editor) {
      return;
    }

    try {
      const svg = await editor.saveSvg();
      downloadText(svg, createSafeFileName(documentState.name, 'svg'), 'image/svg+xml;charset=utf-8');
      setInfoMessage('SVG exported.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'SVG export failed.');
    }
  }

  async function handleExportPng() {
    if (!editor) {
      return;
    }

    try {
      const pngBlob = await editor.savePng();
      downloadBlob(pngBlob, createSafeFileName(documentState.name, 'png'));
      setInfoMessage('PNG exported.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'PNG export failed.');
    }
  }

  async function handleRestoreRecovery() {
    if (!recoverySnapshot) {
      return;
    }

    await loadBpmnDocument({
      name: recoverySnapshot.name,
      bpmnXml: recoverySnapshot.bpmnXml,
      dirty: true,
      source: 'recovery',
      viewport: recoverySnapshot.viewport,
    }, true);
  }

  return (
    <Box className="bpmn-shell">
      <AppBar
        position="static"
        color="transparent"
        elevation={0}
        sx={{
          borderBottom: '1px solid rgba(39, 94, 79, 0.14)',
          backdropFilter: 'blur(18px)',
          backgroundColor: 'rgba(255, 249, 240, 0.76)',
        }}
      >
        <Toolbar sx={{ gap: 2, minHeight: 78 }}>
          <Paper
            elevation={0}
            sx={{
              width: 46,
              height: 46,
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              borderRadius: 3,
            }}
          >
            <SchemaRoundedIcon />
          </Paper>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6">BPMN Editor</Typography>
            <Typography variant="body2" color="text.secondary">
              {documentState.name}
            </Typography>
          </Box>
          <Button
            startIcon={<HelpOutlineRoundedIcon />}
            variant="text"
            color="inherit"
            onClick={() => setHelpOpen(true)}
          >
            Help
          </Button>
          <Chip
            label={documentState.dirty ? 'Unsaved changes' : 'Clean'}
            color={documentState.dirty ? 'secondary' : 'primary'}
            variant={documentState.dirty ? 'filled' : 'outlined'}
          />
        </Toolbar>
      </AppBar>

      <Container maxWidth={false} sx={{ py: 3 }}>
        <Stack spacing={2.5}>
          {recoverySnapshot && (
            <Alert
              severity="warning"
              action={
                <Button color="inherit" size="small" onClick={() => void handleRestoreRecovery()}>
                  Restore
                </Button>
              }
            >
              Recovery data from {new Date(recoverySnapshot.updatedAt).toLocaleString()} is available.
            </Alert>
          )}

          {storageWarning && <Alert severity="info">{storageWarning}</Alert>}

          <Paper
            sx={{
              p: 1.5,
              border: '1px solid rgba(39, 94, 79, 0.14)',
            }}
          >
            <Stack
              direction={{ xs: 'column', lg: 'row' }}
              spacing={1.2}
              useFlexGap
              alignItems={{ xs: 'stretch', lg: 'center' }}
            >
              <Button startIcon={<AddRoundedIcon />} variant="contained" color="primary" onClick={() => void handleNewDiagram()}>
                New
              </Button>
              <Button startIcon={<FolderOpenRoundedIcon />} variant="outlined" onClick={() => void handleOpenFile()}>
                Open
              </Button>
              <Button startIcon={<SaveRoundedIcon />} variant="outlined" onClick={() => void handleSaveXml()}>
                Save XML
              </Button>
              <Button startIcon={<DownloadRoundedIcon />} variant="outlined" onClick={() => void handleSaveJson()}>
                Save JSON
              </Button>
              <Divider flexItem orientation="vertical" sx={{ display: { xs: 'none', lg: 'block' }, mx: 0.5 }} />
              <Button startIcon={<ImageRoundedIcon />} variant="outlined" onClick={() => void handleExportSvg()}>
                Export SVG
              </Button>
              <Button startIcon={<ImageRoundedIcon />} variant="outlined" onClick={() => void handleExportPng()}>
                Export PNG
              </Button>
              <Divider flexItem orientation="vertical" sx={{ display: { xs: 'none', lg: 'block' }, mx: 0.5 }} />
              <ButtonGroup variant="text">
                <Tooltip title="Undo">
                  <IconButton onClick={() => editor?.undo()}>
                    <UndoRoundedIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Redo">
                  <IconButton onClick={() => editor?.redo()}>
                    <RedoRoundedIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Zoom out">
                  <IconButton onClick={() => editor?.zoom(-0.1)}>
                    <ZoomOutRoundedIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Zoom in">
                  <IconButton onClick={() => editor?.zoom(0.1)}>
                    <ZoomInRoundedIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Fit viewport">
                  <IconButton onClick={() => editor?.fitViewport()}>
                    <FitScreenRoundedIcon />
                  </IconButton>
                </Tooltip>
              </ButtonGroup>
            </Stack>
          </Paper>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '1fr',
            }}
          >
            <BpmnCanvas
              extensions={extensionRegistry.modules}
              onReady={setEditor}
              onDirtyChange={markDirty}
              onViewportChange={updateViewport}
              onError={(error) => setErrorMessage(error.message)}
            />
          </Box>

          <Paper
            sx={{
              p: 1.4,
              border: '1px solid rgba(39, 94, 79, 0.12)',
              bgcolor: 'rgba(255, 250, 242, 0.76)',
            }}
          >
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                BPMN 2.0.x XML is the primary interchange format. JSON snapshots wrap BPMN XML plus local view metadata.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {documentState.name} · Source {documentState.source} · Zoom {zoomPercent}% · Autosave {storageAdapter.isAvailable() ? 'best effort' : 'unavailable'} · {documentState.dirty ? 'Unsaved' : 'Saved'}
              </Typography>
            </Stack>
          </Paper>
        </Stack>
      </Container>

      <input
        ref={fileInputRef}
        type="file"
        hidden
        accept=".bpmn,.bpmn20.xml,.xml,.json"
        onChange={(event) => void handleImportFile(event)}
      />

      <Snackbar
        open={Boolean(errorMessage)}
        autoHideDuration={6000}
        onClose={() => setErrorMessage(null)}
      >
        <Alert severity="error" onClose={() => setErrorMessage(null)} sx={{ width: '100%' }}>
          {errorMessage}
        </Alert>
      </Snackbar>

      <Snackbar
        open={Boolean(infoMessage)}
        autoHideDuration={2800}
        onClose={() => setInfoMessage(null)}
      >
        <Alert
          severity="success"
          icon={<AutorenewRoundedIcon fontSize="inherit" />}
          onClose={() => setInfoMessage(null)}
          sx={{ width: '100%' }}
        >
          {infoMessage}
        </Alert>
      </Snackbar>

      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>BPMN Editor Help</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              This editor is built on top of the open-source `bpmn-io` ecosystem and stays vendor-neutral in its current scope.
            </Typography>
            <Box>
              <Typography variant="overline" color="secondary.main">
                Upstream Projects
              </Typography>
              <Stack spacing={1} sx={{ mt: 1 }}>
                <Link href="https://bpmn.io/" target="_blank" rel="noreferrer">
                  bpmn.io
                </Link>
                <Link href="https://github.com/bpmn-io/bpmn-js" target="_blank" rel="noreferrer">
                  bpmn-js GitHub repository
                </Link>
                <Link href="https://github.com/bpmn-io" target="_blank" rel="noreferrer">
                  bpmn-io GitHub organization
                </Link>
              </Stack>
            </Box>
            <Box>
              <Typography variant="overline" color="secondary.main">
                Local Usage
              </Typography>
              <Stack spacing={1} sx={{ mt: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Use the left palette and context pad to create BPMN elements.
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Manual export is the reliable persistence path, especially under `file://`.
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  The status bar shows source, zoom, autosave availability, and save state.
                </Typography>
              </Stack>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHelpOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
