import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, CornerDownLeft } from 'lucide-react';

export default function CommandPalette({ isOpen, onClose, items, onSelectItem }) {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.group || '').toLowerCase().includes(q) ||
        (item.hint || '').toLowerCase().includes(q)
    );
  }, [items, query]);

  const safeIdx = Math.min(selectedIdx, Math.max(0, filtered.length - 1));

  if (!isOpen) return null;

  const handleClose = () => {
    setQuery('');
    setSelectedIdx(0);
    onClose();
  };

  const handlePick = (item) => {
    setQuery('');
    setSelectedIdx(0);
    onClose();
    if (item.onSelect) item.onSelect();
    else if (onSelectItem) onSelectItem(item);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      handleClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) setSelectedIdx((safeIdx + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) setSelectedIdx((safeIdx - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Enter' && filtered[safeIdx]) {
      e.preventDefault();
      handlePick(filtered[safeIdx]);
    }
  };

  return (
    <div className="cmd-overlay" onClick={handleClose} role="dialog" aria-modal="true" aria-label="Command Palette">
      <div className="cmd-dialog" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="cmd-input-wrap">
          <Search size={15} color="var(--text-muted)" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder="Jump to repository, file, or command..."
            className="cmd-input"
          />
          <span className="kbd">ESC</span>
        </div>

        <div className="cmd-list">
          {filtered.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
              No matching commands or files.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePick(item)}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  className={`cmd-item ${isSelected ? 'selected' : ''}`}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                    {Icon && <Icon size={14} color="var(--text-muted)" />}
                    <span className={item.mono ? 'mono' : ''} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {item.hint && (
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {item.hint}
                      </span>
                    )}
                    {isSelected && <CornerDownLeft size={12} color="var(--text-muted)" />}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
