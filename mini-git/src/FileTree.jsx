import { useState, useMemo } from 'react';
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
            padding: `7px 12px 7px ${12 + depth * 18}px`,
            border: 'none',
            borderBottom: '1px solid var(--gh-border)',
            background: '#f6f8fa',
            cursor: 'pointer',
            textAlign: 'left',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--gh-text-primary)',
          }}
        >
          <span style={{ fontFamily: 'monospace', width: '14px' }}>
            {isCollapsed ? '▸' : '▾'}
          </span>
          <span>📁 {node.name}</span>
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
        padding: `7px 12px 7px ${12 + depth * 18}px`,
        border: 'none',
        borderBottom: '1px solid var(--gh-border)',
        background: isSelected ? '#ddf4ff' : '#ffffff',
        cursor: 'pointer',
        textAlign: 'left',
        fontSize: '13px',
        color: isSelected ? '#0969da' : 'var(--gh-text-primary)',
        fontWeight: isSelected ? 600 : 400,
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ opacity: 0.6, fontFamily: 'monospace' }}>{'</>'}</span>
        {node.name}
      </span>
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
  const files = headCommit?.files || [];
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
      <div className="gh-card" style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--gh-text-secondary)' }}>
        No commits on <strong>{branchName}</strong> yet. Switch to <strong>Commits &amp; Graph</strong> to create the first commit.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="gh-card">
        <div
          className="gh-card-header"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <span className="branch-pill">{branchName}</span>
            <strong style={{ fontSize: '14px' }}>{headCommit.message}</strong>
            <span className="badge">{files.length} file{files.length === 1 ? '' : 's'}</span>
          </div>
          <button
            type="button"
            onClick={() => onDownloadZip(headCommit, branchName)}
            disabled={zipping || files.length === 0}
            className="btn btn-outline"
            style={{ fontSize: '12px', padding: '4px 12px' }}
          >
            {zipping ? 'Bundling ZIP...' : 'Download ZIP'}
          </button>
        </div>

        {files.length === 0 ? (
          <div className="gh-card-body" style={{ color: 'var(--gh-text-secondary)', fontSize: '14px' }}>
            This commit snapshot has no files.
          </div>
        ) : (
          <div style={{ overflow: 'hidden', borderBottomLeftRadius: '6px', borderBottomRightRadius: '6px' }}>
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
            <strong style={{ fontSize: '14px', fontFamily: 'monospace' }}>{preview.filename}</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {!isBinaryFilename(preview.filename) && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenEvolution(preview.filename)}
                    className="btn btn-outline"
                    style={{ padding: '3px 10px', fontSize: '12px' }}
                  >
                    Evolution
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditFile(preview.fileId, preview.filename)}
                    className="btn btn-outline"
                    style={{ padding: '3px 10px', fontSize: '12px' }}
                  >
                    Edit &amp; Commit
                  </button>
                </>
              )}
              <a
                href="#"
                onClick={(e) => onDownloadFile(e, preview.fileId, preview.filename)}
                className="btn btn-outline"
                style={{ padding: '3px 10px', fontSize: '12px', textDecoration: 'none' }}
              >
                Download
              </a>
            </div>
          </div>
          <div className="gh-card-body" style={{ backgroundColor: preview.type === 'text' ? '#f6f8fa' : '#ffffff' }}>
            {preview.type === 'image' && (
              <div style={{ textAlign: 'center' }}>
                <img src={preview.url} alt={preview.filename} style={{ maxWidth: '100%', maxHeight: '420px' }} />
              </div>
            )}
            {preview.type === 'pdf' && (
              <iframe src={preview.url} title="PDF Viewer" style={{ width: '100%', height: '500px', border: 'none', display: 'block' }} />
            )}
            {preview.type === 'binary' && (
              <div style={{ textAlign: 'center', padding: '16px', color: 'var(--gh-text-secondary)', fontSize: '14px' }}>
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
