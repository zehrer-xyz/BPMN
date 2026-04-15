import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DeleteSweepRoundedIcon from '@mui/icons-material/DeleteSweepRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import FitScreenRoundedIcon from '@mui/icons-material/FitScreenRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import LaunchRoundedIcon from '@mui/icons-material/LaunchRounded';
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
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  ListItemIcon,
  ListItemText,
  Link,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Toolbar,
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
  type MenuName = 'file' | 'edit' | 'view' | 'help';
  const [editor, setEditor] = useState<EditorHost | null>(null);
  const [documentState, setDocumentState] = useState<BpmnDocument>(initialDocument);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [recoverySnapshot, setRecoverySnapshot] = useState<JsonSnapshotV1 | null>(null);
  const [recoveryNoticeDismissed, setRecoveryNoticeDismissed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<MenuName | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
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
      setRecoveryNoticeDismissed(false);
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
    setRecoveryNoticeDismissed(false);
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
      setRecoverySnapshot(null);
      setRecoveryNoticeDismissed(false);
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
    storageAdapter.clearRecovery();
    setRecoverySnapshot(null);
    setRecoveryNoticeDismissed(false);
    setInfoMessage('Recovery snapshot restored.');
  }

  function handleDismissRecoveryNotice() {
    setRecoveryNoticeDismissed(true);
  }

  function handleClearRecoveryData() {
    storageAdapter.clearRecovery();
    setRecoverySnapshot(null);
    setRecoveryNoticeDismissed(false);
    setInfoMessage('Recovery snapshot removed.');
  }

  function openMenu(name: MenuName, event: React.MouseEvent<HTMLElement>) {
    setActiveMenu(name);
    setMenuAnchor(event.currentTarget);
  }

  function closeMenu() {
    setActiveMenu(null);
    setMenuAnchor(null);
  }

  return (
    <Box className="bpmn-shell">
      <AppBar
        position="static"
        color="transparent"
        elevation={0}
        sx={{
          borderBottom: '1px solid rgba(95, 99, 104, 0.2)',
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
        }}
      >
        <Toolbar
          sx={{
            gap: 1.5,
            minHeight: 56,
            borderBottom: '1px solid rgba(95, 99, 104, 0.16)',
          }}
        >
          <Box
            sx={{
              width: 28,
              height: 28,
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              borderRadius: 0,
              flexShrink: 0,
            }}
          >
            <SchemaRoundedIcon sx={{ fontSize: 18 }} />
          </Box>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
              BPMN Editor
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {documentState.name}
            </Typography>
          </Box>
        </Toolbar>
        <Toolbar
          variant="dense"
          sx={{
            minHeight: 38,
            gap: 0.5,
            bgcolor: 'rgba(248, 249, 250, 0.98)',
          }}
        >
          <Button color="inherit" size="small" onClick={(event) => openMenu('file', event)}>
            File
          </Button>
          <Button color="inherit" size="small" onClick={(event) => openMenu('edit', event)}>
            Edit
          </Button>
          <Button color="inherit" size="small" onClick={(event) => openMenu('view', event)}>
            View
          </Button>
          <Button color="inherit" size="small" onClick={(event) => openMenu('help', event)}>
            Help
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth={false} sx={{ py: 3 }}>
        <Stack spacing={2.5}>
          {recoverySnapshot && !recoveryNoticeDismissed && (
            <Alert
              severity="warning"
              onClose={handleDismissRecoveryNotice}
              action={
                <Stack direction="row" spacing={0.5}>
                  <Button color="inherit" size="small" onClick={() => void handleRestoreRecovery()}>
                    Restore
                  </Button>
                  <Button color="inherit" size="small" onClick={handleDismissRecoveryNotice}>
                    Dismiss
                  </Button>
                </Stack>
              }
            >
              Recovery data from {new Date(recoverySnapshot.updatedAt).toLocaleString()} is available.
            </Alert>
          )}

          {storageWarning && <Alert severity="info">{storageWarning}</Alert>}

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
              px: 1.5,
              py: 1,
              border: '1px solid rgba(95, 99, 104, 0.18)',
              bgcolor: 'rgba(255, 255, 255, 0.98)',
            }}
          >
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} justifyContent="space-between">
              <Typography variant="caption" color="text.secondary">
                BPMN 2.0.x XML primary format · JSON snapshot fallback · SVG/PNG export available
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {documentState.name} · Source {documentState.source} · Zoom {zoomPercent}% · Autosave {storageAdapter.isAvailable() ? 'best effort' : 'unavailable'} · {documentState.dirty ? 'Unsaved' : 'Saved'}
              </Typography>
            </Stack>
          </Paper>
        </Stack>
      </Container>

      <Menu
        anchorEl={menuAnchor}
        open={activeMenu === 'file'}
        onClose={closeMenu}
        MenuListProps={{ dense: true }}
      >
        <MenuItem onClick={() => { closeMenu(); void handleNewDiagram(); }}>
          <ListItemIcon><AddRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>New</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => { closeMenu(); void handleOpenFile(); }}>
          <ListItemIcon><FolderOpenRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Open…</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => { closeMenu(); void handleSaveXml(); }}>
          <ListItemIcon><SaveRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Save BPMN XML</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => { closeMenu(); void handleSaveJson(); }}>
          <ListItemIcon><DownloadRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Save JSON Snapshot</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => { closeMenu(); void handleExportSvg(); }}>
          <ListItemIcon><ImageRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Export SVG</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => { closeMenu(); void handleExportPng(); }}>
          <ListItemIcon><ImageRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Export PNG</ListItemText>
        </MenuItem>
        {recoverySnapshot && (
          <>
            <Divider />
            <MenuItem onClick={() => { closeMenu(); void handleRestoreRecovery(); }}>
              <ListItemIcon><AutorenewRoundedIcon fontSize="small" /></ListItemIcon>
              <ListItemText>Restore Recovery</ListItemText>
            </MenuItem>
            <MenuItem onClick={() => { closeMenu(); handleDismissRecoveryNotice(); }}>
              <ListItemIcon><CloseRoundedIcon fontSize="small" /></ListItemIcon>
              <ListItemText>Dismiss Recovery Notice</ListItemText>
            </MenuItem>
            <MenuItem onClick={() => { closeMenu(); handleClearRecoveryData(); }}>
              <ListItemIcon><DeleteSweepRoundedIcon fontSize="small" /></ListItemIcon>
              <ListItemText>Delete Recovery Data</ListItemText>
            </MenuItem>
          </>
        )}
      </Menu>

      <Menu
        anchorEl={menuAnchor}
        open={activeMenu === 'edit'}
        onClose={closeMenu}
        MenuListProps={{ dense: true }}
      >
        <MenuItem onClick={() => { closeMenu(); editor?.undo(); }}>
          <ListItemIcon><UndoRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Undo</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => { closeMenu(); editor?.redo(); }}>
          <ListItemIcon><RedoRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Redo</ListItemText>
        </MenuItem>
      </Menu>

      <Menu
        anchorEl={menuAnchor}
        open={activeMenu === 'view'}
        onClose={closeMenu}
        MenuListProps={{ dense: true }}
      >
        <MenuItem onClick={() => { closeMenu(); editor?.zoom(0.1); }}>
          <ListItemIcon><ZoomInRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Zoom In</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => { closeMenu(); editor?.zoom(-0.1); }}>
          <ListItemIcon><ZoomOutRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Zoom Out</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => { closeMenu(); editor?.fitViewport(); }}>
          <ListItemIcon><FitScreenRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Fit to View</ListItemText>
        </MenuItem>
      </Menu>

      <Menu
        anchorEl={menuAnchor}
        open={activeMenu === 'help'}
        onClose={closeMenu}
        MenuListProps={{ dense: true }}
      >
        <MenuItem onClick={() => { closeMenu(); setHelpOpen(true); }}>
          <ListItemIcon><HelpOutlineRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Help and Links</ListItemText>
        </MenuItem>
        <MenuItem
          component="a"
          href="https://bpmn.io/"
          target="_blank"
          rel="noreferrer"
          onClick={closeMenu}
        >
          <ListItemIcon><LaunchRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>bpmn.io</ListItemText>
        </MenuItem>
        <MenuItem
          component="a"
          href="https://github.com/bpmn-io/bpmn-js"
          target="_blank"
          rel="noreferrer"
          onClick={closeMenu}
        >
          <ListItemIcon><LaunchRoundedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>bpmn-js on GitHub</ListItemText>
        </MenuItem>
      </Menu>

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
