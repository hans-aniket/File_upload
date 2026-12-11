import { useState, useMemo } from 'react';
import {
  Folder,
  FolderOpen,
  FileCode2,
  FileArchive,
  History,
  Edit3,
  Download,
  ChevronRight,
  ChevronDown,
  GitCommitHorizontal,
} from 'lucide-react';
import { buildFileTree, isBinaryFilename } from './fileUtils';
import CodeBlock from './CodeBlock';

function TreeNode({ node, depth, collapsed, onToggleFolder, selectedFileId, onSelectFile }) {
  if (node.type === 'folder') {
    const isCollapsed = collapsed.has(node.path);
    return (
      <div>
        <button
          type="button"
          onClick={() => onToggleFolder(node.path)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: `8px 14px 8px ${14 + depth * 18}px`,
            border: 'none',
            borderBottom: '1px solid var(--border-default)',
            background: 'var(--bg-subtle)',
            cursor: 'pointer',
            textAlign: 'left',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            fontFamily: 'inherit',
          }}
        >
          {isCollapsed ? <ChevronRight size={14} color="var(--text-muted)" /> : <ChevronDown size={14} color="var(--text-muted)" />}
          {isCollapsed ? <Folder size={15} color="#3b82f6" /> : <FolderOpen size={15} color="#3b82f6" />}
          <span>{node.name}</span>
        </button>
        {!isCollapsed &&
          node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              collapsed={collapsed}
              onToggleFolder={onToggleFolder}
              selectedFileId={selectedFileId}
              onSelectFile={onSelectFile}
            />
          ))}
      </div>
    );
  }

  const isSelected = selectedFileId === node.file.id;
  return (
    <button
      type="button"
      onClick={() => onSelectFile(node.file)}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: `9px 14px 9px ${14 + depth * 18}px`,
        border: 'none',
        borderLeft: isSelected ? '3px solid var(--accent-primary)' : '3px solid transparent',
        borderBottom: '1px solid var(--border-default)',
        background: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
        cursor: 'pointer',
        textAlign: 'left',
        fontSize: '13px',
        color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
        fontWeight: isSelected ? 600 : 400,
        fontFamily: 'inherit',
        transition: 'background-color 0.12s',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <FileCode2 size={15} color={isSelected ? 'var(--accent-primary)' : 'var(--text-muted)'} />
        <span className="mono">{node.name}</span>
      </span>
      <ChevronRight size={14} color="var(--text-muted)" />
    </button>
  );
}

export default function FileTree({
  branchName,
  headCommit,
  zipping,
  onDownloadZip,
  onLoadFilePreview,
  preview,
  onEditFile,
  onOpenEvolution,
  onDownloadFile,
}) {
  const [collapsed, setCollapsed] = useState(() => new Set());
  const files = useMemo(() => headCommit?.files || [], [headCommit]);
  const tree = useMemo(() => buildFileTree(files), [files]);

  const toggleFolder = (folderPath) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  if (!headCommit) {
    return (
      <div className="gh-card" style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
        No commits on <strong>{branchName}</strong> yet. Switch to <strong>Commits &amp; Graph</strong> to create the first commit.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="gh-card">
        <div
          className="gh-card-header"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <span className="branch-pill">{branchName}</span>
            <GitCommitHorizontal size={15} color="var(--text-muted)" />
            <strong style={{ fontSize: '13.5px' }}>{headCommit.message}</strong>
            <span className="badge">{files.length} file{files.length === 1 ? '' : 's'}</span>
          </div>
          <button
            type="button"
            onClick={() => onDownloadZip(headCommit, branchName)}
            disabled={zipping || files.length === 0}
            className="btn btn-outline btn-sm"
          >
            <FileArchive size={14} />
            {zipping ? 'Bundling ZIP...' : 'Download ZIP'}
          </button>
        </div>

        {files.length === 0 ? (
          <div className="gh-card-body" style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
            This commit snapshot has no files.
          </div>
        ) : (
          <div style={{ overflow: 'hidden', borderBottomLeftRadius: 'var(--radius-md)', borderBottomRightRadius: 'var(--radius-md)' }}>
            {tree.map((node) => (
              <TreeNode
                key={node.path}
                node={node}
                depth={0}
                collapsed={collapsed}
                onToggleFolder={toggleFolder}
                selectedFileId={preview?.fileId}
                onSelectFile={(f) => onLoadFilePreview(headCommit.id, f.id, f.filename)}
              />
            ))}
          </div>
        )}
      </div>

      {preview && preview.commitId === headCommit.id && (
        <div className="gh-card fade-in">
          <div
            className="gh-card-header"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileCode2 size={16} color="var(--accent-primary)" />
              <strong className="mono" style={{ fontSize: '13.5px' }}>{preview.filename}</strong>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {!isBinaryFilename(preview.filename) && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenEvolution(preview.filename)}
                    className="btn btn-outline btn-sm"
                  >
                    <History size={13} />
                    Evolution
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditFile(preview.fileId, preview.filename)}
                    className="btn btn-outline btn-sm"
                  >
                    <Edit3 size={13} />
                    Edit &amp; Commit
                  </button>
                </>
              )}
              <a
                href="#"
                onClick={(e) => onDownloadFile(e, preview.fileId, preview.filename)}
                className="btn btn-outline btn-sm"
              >
                <Download size={13} />
                Download
              </a>
            </div>
          </div>
          <div className="gh-card-body" style={{ backgroundColor: preview.type === 'text' ? 'var(--bg-subtle)' : 'var(--bg-surface)' }}>
            {preview.type === 'image' && (
              <div style={{ textAlign: 'center' }}>
                <img src={preview.url} alt={preview.filename} style={{ maxWidth: '100%', maxHeight: '420px', borderRadius: '6px' }} />
              </div>
            )}
            {preview.type === 'pdf' && (
              <iframe src={preview.url} title="PDF Viewer" style={{ width: '100%', height: '500px', border: 'none', display: 'block', borderRadius: '6px' }} />
            )}
            {preview.type === 'binary' && (
              <div style={{ textAlign: 'center', padding: '18px', color: 'var(--text-secondary)', fontSize: '14px' }}>
                Preview is not available for binary files (<code>{preview.filename}</code>). Click <strong>Download</strong> above to open it locally.
              </div>
            )}
            {preview.type === 'text' && (
              <CodeBlock code={preview.content} filename={preview.filename} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
