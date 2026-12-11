import { useState, useMemo } from 'react';
import { Folder, FolderOpen, FileCode2, ChevronRight, ChevronDown } from 'lucide-react';
import { buildFileTree } from './fileUtils';

function TreeNode({ node, depth, collapsed, onToggleFolder, selectedFilename, onSelectFile }) {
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
            gap: '6px',
            padding: `5px 10px 5px ${10 + depth * 14}px`,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            textAlign: 'left',
            fontSize: '12.5px',
            fontWeight: 500,
            color: 'var(--text-secondary)',
            fontFamily: 'inherit',
          }}
        >
          {isCollapsed ? <ChevronRight size={13} color="var(--text-muted)" /> : <ChevronDown size={13} color="var(--text-muted)" />}
          {isCollapsed ? <Folder size={14} color="var(--accent-primary)" /> : <FolderOpen size={14} color="var(--accent-primary)" />}
          <span className="mono">{node.name}</span>
        </button>
        {!isCollapsed &&
          node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              collapsed={collapsed}
              onToggleFolder={onToggleFolder}
              selectedFilename={selectedFilename}
              onSelectFile={onSelectFile}
            />
          ))}
      </div>
    );
  }

  const isSelected = selectedFilename === node.file.filename;
  return (
    <button
      type="button"
      onClick={() => onSelectFile(node.file)}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        padding: `5px 10px 5px ${16 + depth * 14}px`,
        border: 'none',
        borderLeft: isSelected ? '2px solid var(--accent-primary)' : '2px solid transparent',
        background: isSelected ? 'var(--bg-active)' : 'transparent',
        cursor: 'pointer',
        textAlign: 'left',
        fontSize: '12.5px',
        color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
        fontWeight: isSelected ? 600 : 400,
        fontFamily: 'inherit',
      }}
    >
      <FileCode2 size={14} color={isSelected ? 'var(--accent-primary)' : 'var(--text-muted)'} style={{ flexShrink: 0 }} />
      <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {node.name}
      </span>
    </button>
  );
}

export default function FileTree({ files, selectedFilename, onSelectFile }) {
  const [collapsed, setCollapsed] = useState(() => new Set());
  const tree = useMemo(() => buildFileTree(files || []), [files]);

  const toggleFolder = (folderPath) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  if (!files || files.length === 0) {
    return (
      <div style={{ padding: '16px 12px', fontSize: '12px', color: 'var(--text-muted)' }}>
        No files in this branch yet.
      </div>
    );
  }

  return (
    <div style={{ padding: '4px 0' }}>
      {tree.map((node) => (
        <TreeNode
          key={node.path}
          node={node}
          depth={0}
          collapsed={collapsed}
          onToggleFolder={toggleFolder}
          selectedFilename={selectedFilename}
          onSelectFile={onSelectFile}
        />
      ))}
    </div>
  );
}
