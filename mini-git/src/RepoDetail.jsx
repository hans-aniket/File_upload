import { useState, useContext, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  GitBranch,
  GitMerge,
  GitCommitHorizontal,
  Code2,
  Plus,
  Trash2,
  UploadCloud,
  FileCode2,
  FileArchive,
  Eye,
  EyeOff,
  History,
  Edit3,
  Download,
  AlertCircle,
  CheckCircle2,
  GitCompare,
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
  onBack,
  onAddCommit,
  onCreateBranch,
  onMergeBranch,
  onDeleteRepo,
}) {
  const branches = useMemo(
    () => (repo.branches && repo.branches.length > 0 ? repo.branches : [{ id: 0, name: 'main' }]),
    [repo.branches]
  );

  const [activeTab, setActiveTab] = useState('files');
  const [activeBranch, setActiveBranch] = useState(() => branches[0]?.name || 'main');
  const [branchFilter, setBranchFilter] = useState('all');
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [mergeSource, setMergeSource] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [commitMode, setCommitMode] = useState('editor');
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
  const commitFormRef = useRef(null);
  const evolutionRef = useRef(null);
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

  const handleViewFile = async (commitId, fileId, filename) => {
    const extension = filename.split('.').pop().toLowerCase();
    const fileUrl = `${API_BASE}/files/${fileId}`;
    const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp'];

    try {
      setActionError(null);
      if (imageExts.includes(extension) || extension === 'pdf') {
        const res = await authFetch(fileUrl);
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        setViewingFile({
          commitId,
          fileId,
          type: imageExts.includes(extension) ? 'image' : 'pdf',
          filename,
          url: objUrl,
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

  const handleEditInBrowser = async (fileId, filename) => {
    try {
      setActionError(null);
      const res = await authFetch(`${API_BASE}/files/${fileId}`);
      const text = await res.text();
      setActiveTab('commits');
      setCommitMode('editor');
      setInlineFilename(filename);
      setInlineContent(text);
      setMessage(`Update ${filename}`);
      setTimeout(() => {
        commitFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    } catch (err) {
      setActionError(err.message || 'Could not load file into editor');
    }
  };

  const handleOpenEvolution = (filename) => {
    setEvolutionFile(filename);
    setTimeout(() => {
      evolutionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleRestoreFromEvolution = (filename, content, sourceCommitId) => {
    setEvolutionFile(null);
    setActiveTab('commits');
    setCommitMode('editor');
    setInlineFilename(filename);
    setInlineContent(content);
    setMessage(`Restore ${filename} from commit #${sourceCommitId}`);
    setTimeout(() => {
      commitFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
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

  return (
    <div className="repo-detail fade-in">
      {/* Breadcrumb */}
      <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
        <button type="button" onClick={onBack} className="btn btn-outline btn-sm">
          <ArrowLeft size={13} />
          Repositories
        </button>
        <span className="text-muted">/</span>
        <strong style={{ color: 'var(--text-primary)' }}>{repo.name}</strong>
      </div>

      {/* Repo Header Card */}
      <div className="gh-card" style={{ marginBottom: '16px' }}>
        <div className="gh-card-header" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--accent-primary)', margin: 0 }}>
              {repo.name}
            </h2>
            <span className="badge">{repo.language || 'Unknown'}</span>
            <span className="badge">
              <GitBranch size={12} />
              {branches.length} branch{branches.length === 1 ? '' : 'es'}
            </span>
          </div>
          {confirmDelete ? (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button onClick={() => onDeleteRepo(repo.id)} className="btn btn-danger btn-sm">
                Confirm Delete
              </button>
              <button onClick={() => setConfirmDelete(false)} className="btn btn-outline btn-sm">
                Cancel
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="btn btn-danger btn-sm">
              <Trash2 size={13} />
              Delete Repo
            </button>
          )}
        </div>
        <div className="gh-card-body">
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14.5px', lineHeight: 1.5 }}>
            {repo.description || 'No description provided.'}
          </p>
        </div>
      </div>

      {actionError && (
        <div className="alert-error">
          <AlertCircle size={15} />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="alert-success">
          <CheckCircle2 size={15} />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Branch & Merge Control Bar */}
      <div className="gh-card" style={{ marginBottom: '18px' }}>
        <div className="gh-card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <GitBranch size={15} color="var(--accent-primary)" />
            <select
              id="branch-select"
              value={currentBranch}
              onChange={(e) => setActiveBranch(e.target.value)}
              className="form-control mono"
              style={{ width: 'auto', minWidth: '150px', fontSize: '13px', padding: '6px 10px' }}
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
              className="btn btn-outline btn-sm"
            >
              <Plus size={13} />
              {showNewBranch ? 'Cancel' : 'New Branch'}
            </button>

            {activeTab === 'commits' && (
              <button
                type="button"
                onClick={() => setBranchFilter(branchFilter === 'all' ? 'active' : 'all')}
                className="btn btn-outline btn-sm"
              >
                Showing: {branchFilter === 'all' ? 'All Branches' : currentBranch}
              </button>
            )}
          </div>

          {otherBranches.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <select
                value={effectiveMergeSource}
                onChange={(e) => setMergeSource(e.target.value)}
                className="form-control mono"
                style={{ width: 'auto', minWidth: '140px', fontSize: '13px', padding: '6px 10px' }}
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
                className="btn btn-outline btn-sm"
              >
                <GitMerge size={13} />
                Merge into {currentBranch}
              </button>
            </div>
          )}
        </div>

        {showNewBranch && (
          <form
            onSubmit={handleCreateBranchSubmit}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '0 18px 14px', alignItems: 'center' }}
          >
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder={`New branch from ${currentBranch} (e.g. feature/ui)`}
              className="form-control"
              style={{ flex: '1 1 220px' }}
              required
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Create Branch
            </button>
          </form>
        )}
      </div>

      {/* GitHub-style Underline Tabs */}
      <div className="tab-bar">
        <button
          type="button"
          onClick={() => setActiveTab('files')}
          className={`tab-btn ${activeTab === 'files' ? 'active' : ''}`}
        >
          <Code2 size={15} />
          Files
          <span className="badge">{headCommit?.files?.length || 0}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('commits')}
          className={`tab-btn ${activeTab === 'commits' ? 'active' : ''}`}
        >
          <GitCommitHorizontal size={15} />
          Commits &amp; Graph
          <span className="badge">{repo.commits?.length || 0}</span>
        </button>
      </div>

      {evolutionFile && (
        <div ref={evolutionRef}>
          <FileEvolution
            repoId={repo.id}
            filename={evolutionFile}
            onClose={() => setEvolutionFile(null)}
            onRestoreVersion={handleRestoreFromEvolution}
          />
        </div>
      )}

      {activeTab === 'files' ? (
        <FileTree
          branchName={currentBranch}
          headCommit={headCommit}
          zipping={headCommit ? zippingId === headCommit.id : false}
          onDownloadZip={handleDownloadZip}
          onLoadFilePreview={handleViewFile}
          preview={viewingFile}
          onEditFile={handleEditInBrowser}
          onOpenEvolution={handleOpenEvolution}
          onDownloadFile={handleDownloadFile}
        />
      ) : (
        <>
          {/* New Commit Section */}
          <div className="gh-card" style={{ marginBottom: '24px' }} ref={commitFormRef}>
            <div className="gh-card-header" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <GitCommitHorizontal size={16} color="var(--accent-primary)" />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Create a new commit</h3>
                <span className="branch-pill">{currentBranch}</span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setCommitMode('editor')}
                  className={`btn btn-sm ${commitMode === 'editor' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <Edit3 size={13} />
                  Write / Edit File
                </button>
                <button
                  type="button"
                  onClick={() => setCommitMode('upload')}
                  className={`btn btn-sm ${commitMode === 'upload' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <UploadCloud size={13} />
                  Upload Files
                </button>
              </div>
            </div>

            <div className="gh-card-body" style={{ backgroundColor: 'var(--bg-subtle)', borderBottomLeftRadius: 'var(--radius-md)', borderBottomRightRadius: 'var(--radius-md)' }}>
              <form onSubmit={handleSubmitCommit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {commitMode === 'editor' ? (
                  <>
                    <input
                      type="text"
                      value={inlineFilename}
                      onChange={(e) => setInlineFilename(e.target.value)}
                      placeholder="Filename or path (e.g. src/app.js or README.md — leave blank for empty commit)"
                      className="form-control mono"
                    />
                    {inlineFilename.trim() && (
                      <textarea
                        value={inlineContent}
                        onChange={(e) => setInlineContent(e.target.value)}
                        placeholder="Write or edit file content here..."
                        className="code-editor"
                      />
                    )}
                  </>
                ) : (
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
                    <UploadCloud size={24} color="var(--accent-primary)" style={{ marginBottom: '6px' }} />
                    <div style={{ fontSize: '13.5px', fontWeight: 500 }}>
                      {selectedFiles.length > 0
                        ? `${selectedFiles.length} file${selectedFiles.length === 1 ? '' : 's'} ready: ${selectedFiles.map((f) => f.name).join(', ')}`
                        : 'Drag & drop files here, or click to browse'}
                    </div>
                    <div className="text-small text-muted" style={{ marginTop: '4px' }}>
                      Supports multiple files • Max 15 MB per file (automatically chunked in D1)
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Commit message (e.g. Implement rate limiter)..."
                    className="form-control"
                    style={{ flex: '1 1 240px' }}
                    required
                  />
                  <button type="submit" disabled={submitting} className="btn btn-primary">
                    <GitCommitHorizontal size={15} />
                    {submitting ? 'Committing...' : `Commit to ${currentBranch}`}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Commit History Section */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 600, margin: 0 }}>Commit History</h3>
            {(repo.commits?.length || 0) >= 2 && (
              <button
                type="button"
                onClick={handleCompareClick}
                disabled={selectedCommits.length !== 2}
                className={`btn btn-sm ${selectedCommits.length === 2 ? 'btn-primary' : 'btn-outline'}`}
              >
                <GitCompare size={14} />
                Compare Selected ({selectedCommits.length}/2)
              </button>
            )}
          </div>

          <div style={{ marginBottom: '28px' }}>
            {visibleCommits.length > 0 ? (
              <div className="commit-timeline">
                {visibleCommits.map((commit) => (
                  <div key={commit.id} className="commit-entry">
                    <div className="commit-avatar">
                      {commit.merge_parent_id ? <GitMerge size={15} /> : <GitCommitHorizontal size={15} />}
                    </div>
                    <div className="gh-card">
                      <div className="gh-card-header" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                          <input
                            type="checkbox"
                            checked={selectedCommits.includes(commit.id)}
                            onChange={() => handleSelectCommit(commit.id)}
                            disabled={!selectedCommits.includes(commit.id) && selectedCommits.length >= 2}
                            style={{ cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
                          />
                          <span className="badge mono" style={{ fontSize: '11px' }}>#{commit.id}</span>
                          <span className="branch-pill">{commit.branch_name || 'main'}</span>
                          <strong style={{ fontSize: '14px' }}>{commit.message}</strong>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span className="text-small text-muted">
                            {new Date(commit.created_at).toLocaleString()}
                          </span>
                          {commit.files && commit.files.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleDownloadZip(commit, `commit-${commit.id}`)}
                              disabled={zippingId === commit.id}
                              className="btn btn-outline btn-sm"
                            >
                              <FileArchive size={13} />
                              {zippingId === commit.id ? 'Zipping...' : 'ZIP'}
                            </button>
                          )}
                        </div>
                      </div>

                      {commit.files && commit.files.length > 0 && (
                        <div className="gh-card-body" style={{ padding: '0' }}>
                          <div className="file-list" style={{ border: 'none', borderRadius: 0 }}>
                            {commit.files.map((f) => {
                              const isBinary = isBinaryFilename(f.filename);
                              const isViewing =
                                viewingFile && viewingFile.fileId === f.id && viewingFile.commitId === commit.id;
                              return (
                                <div key={f.id} style={{ display: 'flex', flexDirection: 'column', borderBottom: '1px solid var(--border-default)' }}>
                                  <div className="file-list-item" style={{ borderBottom: 'none' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <FileCode2 size={15} color="var(--text-muted)" />
                                      <span className="mono">{f.filename}</span>
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                      <button
                                        onClick={() => {
                                          if (isViewing) setViewingFile(null);
                                          else handleViewFile(commit.id, f.id, f.filename);
                                        }}
                                        className="btn btn-outline btn-sm"
                                      >
                                        {isViewing ? <EyeOff size={13} /> : <Eye size={13} />}
                                        {isViewing ? 'Close' : 'View'}
                                      </button>
                                      {!isBinary && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => handleOpenEvolution(f.filename)}
                                            className="btn btn-outline btn-sm"
                                          >
                                            <History size={13} />
                                            Evolution
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleEditInBrowser(f.id, f.filename)}
                                            className="btn btn-outline btn-sm"
                                          >
                                            <Edit3 size={13} />
                                            Edit &amp; Commit
                                          </button>
                                        </>
                                      )}
                                      <a
                                        href="#"
                                        onClick={(e) => handleDownloadFile(e, f.id, f.filename)}
                                        className="btn btn-outline btn-sm"
                                      >
                                        <Download size={13} />
                                        Download
                                      </a>
                                    </div>
                                  </div>

                                  {isViewing && (
                                    <div style={{ padding: '16px', borderTop: '1px solid var(--border-default)', backgroundColor: viewingFile.type === 'text' ? 'var(--bg-subtle)' : 'var(--bg-surface)' }}>
                                      {viewingFile.type === 'image' && (
                                        <div style={{ textAlign: 'center' }}>
                                          <img src={viewingFile.url} alt={viewingFile.filename} style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '6px' }} />
                                        </div>
                                      )}

                                      {viewingFile.type === 'pdf' && (
                                        <iframe src={viewingFile.url} title="PDF Viewer" style={{ width: '100%', height: '500px', border: 'none', display: 'block', borderRadius: '6px' }} />
                                      )}

                                      {viewingFile.type === 'binary' && (
                                        <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-secondary)', fontSize: '14px' }}>
                                          Preview is not available for binary files (<code>{viewingFile.filename}</code>). Click <strong>Download</strong> above to open it locally.
                                        </div>
                                      )}

                                      {viewingFile.type === 'text' && (
                                        <CodeBlock code={viewingFile.content} filename={viewingFile.filename} />
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="gh-card" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                No commits yet.
              </div>
            )}
          </div>

          {/* Commit Graph */}
          <div className="gh-card" style={{ marginBottom: '24px' }}>
            <div className="gh-card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <GitBranch size={16} color="var(--accent-primary)" />
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Commit Graph (Branches &amp; Merges)</h3>
            </div>
            <div className="gh-card-body">
              <CommitGraph commits={repo.commits} theme={theme} />
            </div>
          </div>

          {/* Compare Commits */}
          <div className="gh-card" style={{ marginBottom: '32px' }}>
            <div className="gh-card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <GitCompare size={16} color="var(--accent-primary)" />
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Compare Commits</h3>
            </div>
            <div className="gh-card-body">
              {compareCommits ? (
                <DiffViewer commitA={compareCommits.base} commitB={compareCommits.target} />
              ) : (
                <div style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text-muted)', fontSize: '13.5px' }}>
                  Select any two commits from the history above and click <strong>Compare Selected</strong> to view line-by-line differences.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
