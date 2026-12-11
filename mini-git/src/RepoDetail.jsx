import { useState, useContext, useMemo, useRef, useEffect } from 'react';
import {
  GitBranch,
  GitMerge,
  GitCommitHorizontal,
  Plus,
  Trash2,
  UploadCloud,
  FileCode2,
  FileArchive,
  History,
  Edit3,
  Download,
  AlertCircle,
  CheckCircle2,
  GitCompare,
  Maximize2,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-react';
import { AuthContext } from './AuthContext';
import DiffViewer from './DiffViewer';
import CommitGraph from './CommitGraph';
import CodeBlock from './CodeBlock';
import FileTree from './FileTree';
import FileEvolution from './FileEvolution.jsx';
import { downloadCommitAsZip, isBinaryFilename } from './fileUtils';
import { API_BASE } from './api';

export default function RepoDetail({
  repo,
  theme,
  onRegisterActions,
  onAddCommit,
  onCreateBranch,
  onMergeBranch,
  onDeleteRepo,
}) {
  const branches = useMemo(
    () => (repo.branches && repo.branches.length > 0 ? repo.branches : [{ id: 0, name: 'main' }]),
    [repo.branches]
  );

  const [activeBranch, setActiveBranch] = useState(() => branches[0]?.name || 'main');
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [mergeSource, setMergeSource] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Center pane mode: 'code' | 'commit' | 'evolution' | 'diff' | 'graph'
  const [centerMode, setCenterMode] = useState('code');
  // Right pane mode: 'timeline' | 'graph'
  const [rightMode, setRightMode] = useState('timeline');
  const [branchFilter, setBranchFilter] = useState('all'); // 'all' | 'active'
  const [expandedCommitId, setExpandedCommitId] = useState(null);
  // Mobile active pane: 'files' | 'center' | 'history'
  const [mobilePane, setMobilePane] = useState('center');

  const [commitMode, setCommitMode] = useState('editor'); // 'editor' | 'upload'
  const [message, setMessage] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [inlineFilename, setInlineFilename] = useState('');
  const [inlineContent, setInlineContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [zippingId, setZippingId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  const [viewingFile, setViewingFile] = useState(null);
  const [evolutionFile, setEvolutionFile] = useState(null);
  const [selectedCommits, setSelectedCommits] = useState([]);
  const [compareCommits, setCompareCommits] = useState(null);

  const { authFetch } = useContext(AuthContext);
  const fileInputRef = useRef(null);

  const currentBranchObj = branches.find((b) => b.name === activeBranch) || branches[0];
  const currentBranch = currentBranchObj.name;

  const headCommit = useMemo(() => {
    const all = repo.commits || [];
    if (currentBranchObj.head_commit_id) {
      const match = all.find((c) => c.id === currentBranchObj.head_commit_id);
      if (match) return match;
    }
    return all.find((c) => (c.branch_name || 'main') === currentBranch) || all[0] || null;
  }, [repo.commits, currentBranchObj, currentBranch]);

  const otherBranches = branches.filter((b) => b.name !== currentBranch);
  const effectiveMergeSource = otherBranches.some((b) => b.name === mergeSource)
    ? mergeSource
    : otherBranches[0]?.name || '';

  const visibleCommits = useMemo(() => {
    const all = repo.commits || [];
    if (branchFilter === 'active') {
      return all.filter((c) => (c.branch_name || 'main') === currentBranch);
    }
    return all;
  }, [repo.commits, branchFilter, currentBranch]);

  // Auto-open the first readable file in the current branch's head commit
  useEffect(() => {
    const firstFile = headCommit?.files?.[0];
    if (!headCommit || !firstFile) return;

    let cancelled = false;
    const ext = firstFile.filename.split('.').pop().toLowerCase();
    const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp'];

    if (isBinaryFilename(firstFile.filename) && !imageExts.includes(ext) && ext !== 'pdf') {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setViewingFile({
            commitId: headCommit.id,
            fileId: firstFile.id,
            type: 'binary',
            filename: firstFile.filename,
          });
        }
      });
      return () => {
        cancelled = true;
      };
    }

    authFetch(`${API_BASE}/files/${firstFile.id}`)
      .then(async (res) => {
        if (!res.ok) return null;
        if (imageExts.includes(ext) || ext === 'pdf') {
          const blob = await res.blob();
          return {
            commitId: headCommit.id,
            fileId: firstFile.id,
            type: imageExts.includes(ext) ? 'image' : 'pdf',
            filename: firstFile.filename,
            url: URL.createObjectURL(blob),
          };
        }
        const text = await res.text();
        return {
          commitId: headCommit.id,
          fileId: firstFile.id,
          type: 'text',
          filename: firstFile.filename,
          content: text,
        };
      })
      .then((loaded) => {
        if (!cancelled && loaded) {
          setViewingFile(loaded);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [repo.id, currentBranch, headCommit, authFetch]);

  const handleViewFile = async (commitId, fileId, filename) => {
    const extension = filename.split('.').pop().toLowerCase();
    const fileUrl = `${API_BASE}/files/${fileId}`;
    const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp'];

    try {
      setActionError(null);
      setCenterMode('code');
      setMobilePane('center');

      if (imageExts.includes(extension) || extension === 'pdf') {
        const res = await authFetch(fileUrl);
        const blob = await res.blob();
        setViewingFile({
          commitId,
          fileId,
          type: imageExts.includes(extension) ? 'image' : 'pdf',
          filename,
          url: URL.createObjectURL(blob),
        });
      } else if (isBinaryFilename(filename)) {
        setViewingFile({ commitId, fileId, type: 'binary', filename });
      } else {
        const res = await authFetch(fileUrl);
        const text = await res.text();
        setViewingFile({ commitId, fileId, type: 'text', filename, content: text });
      }
    } catch (err) {
      setActionError(err.message || 'Error fetching file');
    }
  };

  const handleOpenCommitComposer = (mode = 'editor', prefillName = '', prefillText = '', prefillMsg = '') => {
    setCommitMode(mode);
    setInlineFilename(prefillName);
    setInlineContent(prefillText);
    setMessage(prefillMsg);
    setCenterMode('commit');
    setMobilePane('center');
  };

  const handleEditInBrowser = async (fileId, filename) => {
    try {
      setActionError(null);
      const res = await authFetch(`${API_BASE}/files/${fileId}`);
      const text = await res.text();
      handleOpenCommitComposer('editor', filename, text, `Update ${filename}`);
    } catch (err) {
      setActionError(err.message || 'Could not load file into editor');
    }
  };

  const handleOpenEvolution = (filename) => {
    setEvolutionFile(filename);
    setCenterMode('evolution');
    setMobilePane('center');
  };

  const handleRestoreFromEvolution = (filename, content, sourceCommitId) => {
    handleOpenCommitComposer(
      'editor',
      filename,
      content,
      `Restore ${filename} from commit #${sourceCommitId}`
    );
  };

  const handleSubmitCommit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    try {
      setSubmitting(true);
      setActionError(null);
      setActionSuccess(null);

      if (commitMode === 'editor') {
        const trimmedName = inlineFilename.trim();
        const inlineFiles = trimmedName
          ? [{ filename: trimmedName, content: inlineContent }]
          : [];
        await onAddCommit(repo.id, message.trim(), {
          branchName: currentBranch,
          inlineFiles,
        });
        setInlineFilename('');
        setInlineContent('');
      } else {
        await onAddCommit(repo.id, message.trim(), {
          branchName: currentBranch,
          files: selectedFiles,
        });
        setSelectedFiles([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }

      setMessage('');
      setCenterMode('code');
      setActionSuccess(`Committed to "${currentBranch}".`);
    } catch (err) {
      setActionError(err.message || 'Commit failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBranchSubmit = async (e) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    try {
      setActionError(null);
      setActionSuccess(null);
      const created = await onCreateBranch(repo.id, newBranchName.trim(), currentBranch);
      setActiveBranch(created.name);
      setNewBranchName('');
      setShowNewBranch(false);
      setActionSuccess(`Switched to new branch "${created.name}".`);
    } catch (err) {
      setActionError(err.message || 'Failed to create branch');
    }
  };

  const handleMergeClick = async () => {
    if (!effectiveMergeSource) return;
    try {
      setSubmitting(true);
      setActionError(null);
      setActionSuccess(null);
      await onMergeBranch(repo.id, effectiveMergeSource, currentBranch);
      setActionSuccess(`Merged "${effectiveMergeSource}" into "${currentBranch}".`);
    } catch (err) {
      setActionError(err.message || 'Merge failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadFile = async (e, fileId, filename) => {
    e.preventDefault();
    try {
      const res = await authFetch(`${API_BASE}/files/${fileId}?action=download`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename.split('/').pop();
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err.message || 'Error downloading file');
    }
  };

  const handleDownloadZip = async (commit, label) => {
    try {
      setActionError(null);
      setZippingId(commit.id);
      await downloadCommitAsZip({
        files: commit.files || [],
        repoName: repo.name,
        label: label || `commit-${commit.id}`,
        authFetch,
        apiBase: API_BASE,
      });
    } catch (err) {
      setActionError(err.message || 'Error creating ZIP archive');
    } finally {
      setZippingId(null);
    }
  };

  const handleSelectCommit = (id) => {
    if (selectedCommits.includes(id)) {
      setSelectedCommits(selectedCommits.filter((c) => c !== id));
    } else if (selectedCommits.length < 2) {
      setSelectedCommits([...selectedCommits, id]);
    }
  };

  const handleCompareClick = () => {
    if (selectedCommits.length === 2) {
      const all = repo.commits || [];
      const idx0 = all.findIndex((c) => c.id === selectedCommits[0]);
      const idx1 = all.findIndex((c) => c.id === selectedCommits[1]);
      if (idx0 > idx1) {
        setCompareCommits({ base: selectedCommits[0], target: selectedCommits[1] });
      } else {
        setCompareCommits({ base: selectedCommits[1], target: selectedCommits[0] });
      }
      setCenterMode('diff');
      setMobilePane('center');
    }
  };

  const handleDropFiles = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer?.files || []);
    if (dropped.length > 0) {
      setSelectedFiles(dropped);
    }
  };

  useEffect(() => {
    if (!onRegisterActions) return;
    onRegisterActions({
      openFile: (file) => {
        if (headCommit) handleViewFile(headCommit.id, file.id, file.filename);
      },
      openEvolution: (filename) => handleOpenEvolution(filename),
      switchBranch: (branchName) => setActiveBranch(branchName),
      openCommit: () => handleOpenCommitComposer('editor', '', '', ''),
      openGraph: () => {
        setCenterMode('graph');
        setMobilePane('center');
      },
    });
    return () => onRegisterActions(null);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Top 40px Repo Toolbar */}
      <div className="topbar">
        <div className="topbar-group">
          <GitBranch size={13} color="var(--text-primary)" />
          <select
            value={currentBranch}
            onChange={(e) => setActiveBranch(e.target.value)}
            className="select"
            aria-label="Active branch"
          >
            {branches.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewBranch(!showNewBranch)}
            className="btn"
            title="Create branch"
          >
            <Plus size={12} />
            Branch
          </button>

          {otherBranches.length > 0 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <select
                value={effectiveMergeSource}
                onChange={(e) => setMergeSource(e.target.value)}
                className="select"
                aria-label="Source branch to merge"
              >
                {otherBranches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleMergeClick}
                disabled={submitting}
                className="btn"
              >
                <GitMerge size={12} />
                Merge → {currentBranch}
              </button>
            </div>
          )}

          <span className="pill mono">{repo.language || 'repo'}</span>
        </div>

        <div className="topbar-group">
          {headCommit && (headCommit.files?.length || 0) > 0 && (
            <button
              type="button"
              onClick={() => handleDownloadZip(headCommit, currentBranch)}
              disabled={zippingId === headCommit.id}
              className="btn"
            >
              <FileArchive size={13} />
              {zippingId === headCommit.id ? 'Zipping...' : 'ZIP'}
            </button>
          )}
          {confirmDelete ? (
            <>
              <button onClick={() => onDeleteRepo(repo.id)} className="btn btn-danger">
                Confirm Delete
              </button>
              <button onClick={() => setConfirmDelete(false)} className="btn">
                Cancel
              </button>
            </>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="btn btn-ghost" title="Delete repository">
              <Trash2 size={13} color="var(--danger-fg)" />
            </button>
          )}
        </div>
      </div>

      {/* Inline New Branch Bar */}
      {showNewBranch && (
        <form
          onSubmit={handleCreateBranchSubmit}
          style={{
            padding: '7px 14px',
            borderBottom: '1px solid var(--border-hairline)',
            backgroundColor: 'var(--bg-pane)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
          }}
        >
          <span className="mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            New branch from <strong>{currentBranch}</strong>:
          </span>
          <input
            type="text"
            value={newBranchName}
            onChange={(e) => setNewBranchName(e.target.value)}
            placeholder="feature/name"
            className="input mono"
            style={{ width: '220px' }}
            required
          />
          <button type="submit" className="btn btn-primary">Create</button>
          <button type="button" onClick={() => setShowNewBranch(false)} className="btn">Cancel</button>
        </form>
      )}

      {actionError && (
        <div className="banner-error">
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} />
            {actionError}
          </span>
          <button type="button" onClick={() => setActionError(null)} className="btn btn-ghost" style={{ height: '20px', padding: '0 4px' }}>
            <X size={13} />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="banner-success">
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={14} />
            {actionSuccess}
          </span>
          <button type="button" onClick={() => setActionSuccess(null)} className="btn btn-ghost" style={{ height: '20px', padding: '0 4px' }}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Mobile Pane Switcher */}
      <div className="mobile-pane-bar">
        <div className="seg-tabs" style={{ width: '100%' }}>
          <button
            type="button"
            onClick={() => setMobilePane('files')}
            className={`seg-tab ${mobilePane === 'files' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            Files ({headCommit?.files?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('center')}
            className={`seg-tab ${mobilePane === 'center' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('history')}
            className={`seg-tab ${mobilePane === 'history' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            History ({repo.commits?.length || 0})
          </button>
        </div>
      </div>

      {/* 3-Pane Split Workspace */}
      <div className={`split-workspace ${centerMode === 'graph' ? 'wide-center' : ''}`}>
        {/* LEFT PANE: File Explorer */}
        <section className={`pane pane-left ${mobilePane !== 'files' ? 'pane-hidden-mobile' : ''}`}>
          <div className="pane-header">
            <span>Files ({headCommit?.files?.length || 0})</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                onClick={() => handleOpenCommitComposer('editor', '', '', '')}
                className="btn btn-ghost"
                style={{ height: '22px', padding: '0 6px' }}
                title="Write or create new file"
              >
                <Plus size={13} />
              </button>
              <button
                type="button"
                onClick={() => handleOpenCommitComposer('upload', '', '', '')}
                className="btn btn-ghost"
                style={{ height: '22px', padding: '0 6px' }}
                title="Upload files"
              >
                <UploadCloud size={13} />
              </button>
            </div>
          </div>

          <div className="pane-scroll">
            <FileTree
              files={headCommit?.files || []}
              selectedFilename={centerMode === 'code' ? viewingFile?.filename : evolutionFile}
              onSelectFile={(f) => handleViewFile(headCommit.id, f.id, f.filename)}
            />
          </div>

          <div
            style={{
              padding: '8px 10px',
              borderTop: '1px solid var(--border-hairline)',
              fontSize: '11px',
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <button
              type="button"
              onClick={() => handleOpenCommitComposer('editor', '', '', '')}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              <Edit3 size={12} />
              New Commit
            </button>
          </div>
        </section>

        {/* CENTER PANE: Code / Editor / Evolution / Diff / Expanded Graph */}
        <section className={`pane pane-center ${mobilePane !== 'center' ? 'pane-hidden-mobile' : ''}`}>
          <div className="pane-header" style={{ textTransform: 'none', letterSpacing: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              {centerMode === 'code' && viewingFile && (
                <>
                  <FileCode2 size={14} color="var(--accent-primary)" />
                  <span className="mono" style={{ fontSize: '12.5px', color: 'var(--text-primary)', fontWeight: 600 }}>
                    {viewingFile.filename}
                  </span>
                  <span className="pill mono" style={{ fontSize: '10px' }}>commit #{viewingFile.commitId}</span>
                </>
              )}
              {centerMode === 'code' && !viewingFile && (
                <span>Select a file from the left tree or create a commit</span>
              )}
              {centerMode === 'commit' && (
                <>
                  <GitCommitHorizontal size={14} color="var(--accent-primary)" />
                  <span style={{ fontSize: '12.5px', color: 'var(--text-primary)', fontWeight: 600 }}>
                    New Commit on <span className="mono">{currentBranch}</span>
                  </span>
                </>
              )}
              {centerMode === 'evolution' && (
                <>
                  <History size={14} color="var(--accent-primary)" />
                  <span style={{ fontSize: '12.5px', color: 'var(--text-primary)', fontWeight: 600 }}>
                    Evolution &amp; Churn: <span className="mono">{evolutionFile}</span>
                  </span>
                </>
              )}
              {centerMode === 'diff' && compareCommits && (
                <>
                  <GitCompare size={14} color="var(--accent-primary)" />
                  <span className="mono" style={{ fontSize: '12.5px', color: 'var(--text-primary)', fontWeight: 600 }}>
                    Compare #{compareCommits.base}..#{compareCommits.target}
                  </span>
                </>
              )}
              {centerMode === 'graph' && (
                <>
                  <GitBranch size={14} color="var(--accent-primary)" />
                  <span style={{ fontSize: '12.5px', color: 'var(--text-primary)', fontWeight: 600 }}>
                    Branch &amp; Merge DAG
                  </span>
                </>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {centerMode === 'code' && viewingFile && (
                <>
                  {!isBinaryFilename(viewingFile.filename) && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenEvolution(viewingFile.filename)}
                        className="btn"
                        style={{ height: '24px', fontSize: '11.5px' }}
                      >
                        <History size={12} />
                        Evolution
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditInBrowser(viewingFile.fileId, viewingFile.filename)}
                        className="btn"
                        style={{ height: '24px', fontSize: '11.5px' }}
                      >
                        <Edit3 size={12} />
                        Edit
                      </button>
                    </>
                  )}
                  <a
                    href="#"
                    onClick={(e) => handleDownloadFile(e, viewingFile.fileId, viewingFile.filename)}
                    className="btn"
                    style={{ height: '24px', fontSize: '11.5px' }}
                  >
                    <Download size={12} />
                  </a>
                </>
              )}

              {centerMode === 'commit' && (
                <div className="seg-tabs">
                  <button
                    type="button"
                    onClick={() => setCommitMode('editor')}
                    className={`seg-tab ${commitMode === 'editor' ? 'active' : ''}`}
                  >
                    <Edit3 size={11} />
                    Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommitMode('upload')}
                    className={`seg-tab ${commitMode === 'upload' ? 'active' : ''}`}
                  >
                    <UploadCloud size={11} />
                    Upload
                  </button>
                </div>
              )}

              {centerMode !== 'code' && (
                <button
                  type="button"
                  onClick={() => setCenterMode('code')}
                  className="btn btn-ghost"
                  style={{ height: '24px', padding: '0 6px' }}
                  title="Close view"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Center Body */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {centerMode === 'code' && (
              viewingFile ? (
                viewingFile.type === 'text' ? (
                  <CodeBlock code={viewingFile.content} filename={viewingFile.filename} />
                ) : viewingFile.type === 'image' ? (
                  <div className="pane-scroll" style={{ padding: '24px', textAlign: 'center', backgroundColor: 'var(--bg-code)' }}>
                    <img src={viewingFile.url} alt={viewingFile.filename} style={{ maxWidth: '100%', maxHeight: '72vh' }} />
                  </div>
                ) : viewingFile.type === 'pdf' ? (
                  <iframe src={viewingFile.url} title="PDF Viewer" style={{ width: '100%', flex: 1, border: 'none' }} />
                ) : (
                  <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <div style={{ marginBottom: '12px' }}>
                      Preview unavailable for binary file <code className="mono">{viewingFile.filename}</code>.
                    </div>
                    <a
                      href="#"
                      onClick={(e) => handleDownloadFile(e, viewingFile.fileId, viewingFile.filename)}
                      className="btn btn-primary"
                    >
                      <Download size={13} />
                      Download File
                    </a>
                  </div>
                )
              ) : (
                <div style={{ padding: '56px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ marginBottom: '12px' }}>No files selected.</div>
                  <button type="button" onClick={() => handleOpenCommitComposer('editor', 'README.md', '# New Repo\n', 'Initial commit')} className="btn btn-primary">
                    <Plus size={13} />
                    Create First File &amp; Commit
                  </button>
                </div>
              )
            )}

            {centerMode === 'commit' && (
              <form onSubmit={handleSubmitCommit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                {commitMode === 'editor' ? (
                  <>
                    <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-hairline)', background: 'var(--bg-pane)' }}>
                      <input
                        type="text"
                        value={inlineFilename}
                        onChange={(e) => setInlineFilename(e.target.value)}
                        placeholder="path/to/file.js (or leave blank for empty commit)"
                        className="input mono"
                      />
                    </div>
                    <textarea
                      value={inlineContent}
                      onChange={(e) => setInlineContent(e.target.value)}
                      placeholder="// Write or edit file contents..."
                      className="code-editor"
                    />
                  </>
                ) : (
                  <div style={{ flex: 1, padding: '20px', backgroundColor: 'var(--bg-code)' }}>
                    <div
                      className={`dropzone ${isDragging ? 'dragging' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDropFiles}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        style={{ display: 'none' }}
                        onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                      />
                      <UploadCloud size={26} color="var(--accent-primary)" style={{ marginBottom: '8px' }} />
                      <div style={{ fontWeight: 600, fontSize: '13px' }}>
                        {selectedFiles.length > 0
                          ? `${selectedFiles.length} file${selectedFiles.length === 1 ? '' : 's'} selected: ${selectedFiles.map((f) => f.name).join(', ')}`
                          : 'Drop files here or click to choose'}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Multi-file snapshot • Max 15 MB per file (750 KB chunked in D1)
                      </div>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    padding: '10px 12px',
                    borderTop: '1px solid var(--border-hairline)',
                    backgroundColor: 'var(--bg-pane)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px',
                    alignItems: 'center',
                  }}
                >
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={`Commit message to ${currentBranch}...`}
                    className="input"
                    style={{ flex: '1 1 220px' }}
                    required
                  />
                  <button type="submit" disabled={submitting} className="btn btn-primary">
                    <GitCommitHorizontal size={13} />
                    {submitting ? 'Committing...' : `Commit (${currentBranch})`}
                  </button>
                </div>
              </form>
            )}

            {centerMode === 'evolution' && evolutionFile && (
              <FileEvolution
                repoId={repo.id}
                filename={evolutionFile}
                onClose={() => setCenterMode('code')}
                onRestoreVersion={handleRestoreFromEvolution}
              />
            )}

            {centerMode === 'diff' && compareCommits && (
              <DiffViewer commitA={compareCommits.base} commitB={compareCommits.target} />
            )}

            {centerMode === 'graph' && (
              <CommitGraph commits={repo.commits} theme={theme} />
            )}
          </div>
        </section>

        {/* RIGHT PANE: Commit Timeline & Live DAG */}
        {centerMode !== 'graph' && (
          <section className={`pane pane-right ${mobilePane !== 'history' ? 'pane-hidden-mobile' : ''}`}>
            <div className="pane-header">
              <div className="seg-tabs">
                <button
                  type="button"
                  onClick={() => setRightMode('timeline')}
                  className={`seg-tab ${rightMode === 'timeline' ? 'active' : ''}`}
                >
                  Timeline ({repo.commits?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setRightMode('graph')}
                  className={`seg-tab ${rightMode === 'graph' ? 'active' : ''}`}
                >
                  Graph
                </button>
              </div>

              <div style={{ display: 'flex', gap: '4px' }}>
                {rightMode === 'timeline' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setBranchFilter(branchFilter === 'all' ? 'active' : 'all')}
                      className="btn"
                      style={{ height: '24px', fontSize: '11px', padding: '0 7px' }}
                      title="Toggle branch filter"
                    >
                      {branchFilter === 'all' ? 'All' : currentBranch}
                    </button>
                    <button
                      type="button"
                      onClick={handleCompareClick}
                      disabled={selectedCommits.length !== 2}
                      className={`btn ${selectedCommits.length === 2 ? 'btn-primary' : ''}`}
                      style={{ height: '24px', fontSize: '11px', padding: '0 8px' }}
                    >
                      Diff ({selectedCommits.length}/2)
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCenterMode('graph');
                      setMobilePane('center');
                    }}
                    className="btn"
                    style={{ height: '24px', fontSize: '11px', padding: '0 8px' }}
                    title="Expand DAG to full center pane"
                  >
                    <Maximize2 size={11} />
                    Expand
                  </button>
                )}
              </div>
            </div>

            {rightMode === 'graph' ? (
              <div style={{ flex: 1, minHeight: 0 }}>
                <CommitGraph commits={repo.commits} theme={theme} />
              </div>
            ) : (
              <div className="pane-scroll">
                {visibleCommits.length === 0 ? (
                  <div style={{ padding: '24px 14px', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No commits yet.
                  </div>
                ) : (
                  visibleCommits.map((commit) => {
                    const isExpanded = expandedCommitId === commit.id;
                    const isChecked = selectedCommits.includes(commit.id);
                    return (
                      <div
                        key={commit.id}
                        style={{
                          borderBottom: '1px solid var(--border-hairline)',
                          backgroundColor: isExpanded ? 'var(--bg-surface)' : 'transparent',
                        }}
                      >
                        <div
                          style={{
                            padding: '9px 12px',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '8px',
                            cursor: 'pointer',
                          }}
                          onClick={() => setExpandedCommitId(isExpanded ? null : commit.id)}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleSelectCommit(commit.id)}
                            onClick={(e) => e.stopPropagation()}
                            disabled={!isChecked && selectedCommits.length >= 2}
                            style={{ marginTop: '3px', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
                            title="Select two commits to compare"
                          />

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px', flexWrap: 'wrap' }}>
                              {commit.merge_parent_id ? (
                                <GitMerge size={12} color="#bc8cff" />
                              ) : (
                                <GitCommitHorizontal size={12} color="var(--accent-primary)" />
                              )}
                              <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                                #{commit.id}
                              </span>
                              <span className="branch-pill" style={{ height: '17px', fontSize: '10px', padding: '0 5px' }}>
                                {commit.branch_name || 'main'}
                              </span>
                            </div>

                            <div style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                              {commit.message}
                            </div>

                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span>{new Date(commit.created_at).toLocaleDateString()}</span>
                              <span className="mono">{commit.files?.length || 0} file{(commit.files?.length || 0) === 1 ? '' : 's'}</span>
                            </div>
                          </div>

                          <div style={{ color: 'var(--text-muted)', paddingTop: '2px' }}>
                            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </div>
                        </div>

                        {isExpanded && (
                          <div style={{ padding: '0 12px 10px 32px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {(commit.files || []).map((f) => {
                              const isBinary = isBinaryFilename(f.filename);
                              return (
                                <div
                                  key={f.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '6px',
                                    padding: '4px 6px',
                                    borderRadius: '2px',
                                    backgroundColor: 'var(--bg-code)',
                                    border: '1px solid var(--border-hairline)',
                                    fontSize: '11.5px',
                                  }}
                                >
                                  <span
                                    className="mono"
                                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer', color: 'var(--text-primary)' }}
                                    onClick={() => handleViewFile(commit.id, f.id, f.filename)}
                                    title={f.filename}
                                  >
                                    {f.filename}
                                  </span>
                                  <div style={{ display: 'flex', gap: '3px', flexShrink: 0 }}>
                                    {!isBinary && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenEvolution(f.filename)}
                                          className="btn btn-ghost"
                                          style={{ height: '20px', padding: '0 4px' }}
                                          title="Evolution & Churn Heatmap"
                                        >
                                          <History size={11} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleEditInBrowser(f.id, f.filename)}
                                          className="btn btn-ghost"
                                          style={{ height: '20px', padding: '0 4px' }}
                                          title="Edit & Commit"
                                        >
                                          <Edit3 size={11} />
                                        </button>
                                      </>
                                    )}
                                    <a
                                      href="#"
                                      onClick={(e) => handleDownloadFile(e, f.id, f.filename)}
                                      className="btn btn-ghost"
                                      style={{ height: '20px', padding: '0 4px' }}
                                      title="Download"
                                    >
                                      <Download size={11} />
                                    </a>
                                  </div>
                                </div>
                              );
                            })}
                            {(commit.files?.length || 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => handleDownloadZip(commit, `commit-${commit.id}`)}
                                disabled={zippingId === commit.id}
                                className="btn"
                                style={{ height: '24px', fontSize: '11px', marginTop: '4px', alignSelf: 'flex-start' }}
                              >
                                <FileArchive size={11} />
                                {zippingId === commit.id ? 'Zipping...' : 'Download Commit ZIP'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
