import { useState, useEffect, useMemo, useContext } from 'react';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  AlertCircle,
} from 'lucide-react';
import { AuthContext } from './AuthContext';
import { API_BASE } from './api';
import { buildEvolutionSnapshots } from './evolutionUtils';
import { highlightCodeLines } from './highlightHelper';

function getChurnStyle(churn) {
  if (churn >= 3) {
    return { bg: 'var(--heat-3-bg)', fg: 'var(--heat-3-fg)', border: 'var(--heat-3-border)' };
  }
  if (churn === 2) {
    return { bg: 'var(--heat-2-bg)', fg: 'var(--heat-2-fg)', border: 'var(--heat-2-border)' };
  }
  return { bg: 'var(--heat-1-bg)', fg: 'var(--heat-1-fg)', border: 'var(--heat-1-border)' };
}

export default function FileEvolution({ repoId, filename, onClose, onRestoreVersion }) {
  const { authFetch } = useContext(AuthContext);
  const requestKey = `${repoId}:${filename}`;
  const [fetchState, setFetchState] = useState({ key: null, history: null, error: null });

  const [changedOnly, setChangedOnly] = useState(true);
  const [tickIndex, setTickIndex] = useState(0);
  const [highlightMode, setHighlightMode] = useState('both');
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    let cancelled = false;

    authFetch(`${API_BASE}/repos/${repoId}/files/history?filename=${encodeURIComponent(filename)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load file history');
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setFetchState({ key: requestKey, history: data, error: null });
          const versions = data.versions || [];
          const changedCount = versions.filter((v) => v.changed).length;
          const initialLen = changedCount > 0 ? changedCount : versions.length;
          setTickIndex(Math.max(0, initialLen - 1));
          setIsPlaying(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFetchState({ key: requestKey, history: null, error: err.message });
          setIsPlaying(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [repoId, filename, requestKey, authFetch]);

  const loading = fetchState.key !== requestKey;
  const history = !loading ? fetchState.history : null;
  const error = !loading ? fetchState.error : null;

  const allSnapshots = useMemo(() => {
    if (!history || history.binary) return [];
    return buildEvolutionSnapshots(history.versions || []);
  }, [history]);

  const displayedSnapshots = useMemo(() => {
    if (!changedOnly) return allSnapshots;
    const filtered = allSnapshots.filter((s) => s.version.changed);
    return filtered.length > 0 ? filtered : allSnapshots;
  }, [allSnapshots, changedOnly]);

  const safeIndex = Math.min(tickIndex, Math.max(0, displayedSnapshots.length - 1));
  const currentSnap = displayedSnapshots[safeIndex] || null;

  useEffect(() => {
    if (!isPlaying || displayedSnapshots.length <= 1) return;
    const timer = setInterval(() => {
      setTickIndex((prev) => {
        if (prev >= displayedSnapshots.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1300);
    return () => clearInterval(timer);
  }, [isPlaying, displayedSnapshots.length]);

  const highlighted = useMemo(() => {
    if (!currentSnap) return { lines: [], language: 'text' };
    return highlightCodeLines(currentSnap.version.content || '', filename);
  }, [currentSnap, filename]);

  const baseHighlighted = useMemo(() => {
    if (!currentSnap || !currentSnap.baseContent) return { lines: [] };
    return highlightCodeLines(currentSnap.baseContent, filename);
  }, [currentSnap, filename]);

  const handleTogglePlay = () => {
    if (!isPlaying && safeIndex >= displayedSnapshots.length - 1) {
      setTickIndex(0);
    }
    setIsPlaying((prev) => !prev);
  };

  if (loading) {
    return <div style={{ padding: '20px', color: 'var(--text-muted)' }}>Loading evolution history for <code>{filename}</code>...</div>;
  }

  if (error) {
    return (
      <div style={{ padding: '14px' }}>
        <div className="banner-error" style={{ borderRadius: '5px', border: '1px solid var(--danger-border)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} />
            {error}
          </span>
        </div>
      </div>
    );
  }

  if (history?.binary) {
    return (
      <div style={{ padding: '20px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>Line evolution is only available for text files (<code>{filename}</code> is binary).</span>
        <button type="button" onClick={onClose} className="btn">Close</button>
      </div>
    );
  }

  if (!currentSnap) return null;

  const { version, displayRows, stats } = currentSnap;
  const showHeat = highlightMode === 'both' || highlightMode === 'heatmap';
  const showDiff = highlightMode === 'both' || highlightMode === 'diff';
  const rowsToRender = showDiff ? displayRows : displayRows.filter((r) => r.kind !== 'removed');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Scrubber Control Bar */}
      <div
        style={{
          padding: '8px 12px',
          borderBottom: '1px solid var(--border-hairline)',
          backgroundColor: 'var(--bg-pane)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setTickIndex((i) => Math.max(0, i - 1)); }}
            disabled={safeIndex === 0}
            className="btn"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={displayedSnapshots.length <= 1}
            className="btn btn-primary"
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setTickIndex((i) => Math.min(displayedSnapshots.length - 1, i + 1)); }}
            disabled={safeIndex >= displayedSnapshots.length - 1}
            className="btn"
          >
            <ChevronRight size={13} />
          </button>
        </div>

        <div style={{ flex: '1 1 160px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="range"
            min={0}
            max={Math.max(0, displayedSnapshots.length - 1)}
            value={safeIndex}
            onChange={(e) => { setIsPlaying(false); setTickIndex(Number(e.target.value)); }}
            style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
            aria-label="Commit timeline scrubber"
          />
          <span className="mono" style={{ fontSize: '11px', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
            {safeIndex + 1}/{displayedSnapshots.length}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => {
              const nextChangedOnly = !changedOnly;
              const nextList = nextChangedOnly
                ? allSnapshots.filter((s) => s.version.changed)
                : allSnapshots;
              const len = nextList.length > 0 ? nextList.length : allSnapshots.length;
              setChangedOnly(nextChangedOnly);
              setTickIndex(Math.max(0, len - 1));
              setIsPlaying(false);
            }}
            className="btn"
          >
            {changedOnly ? 'Changed Only' : 'All Commits'}
          </button>
          <select
            value={highlightMode}
            onChange={(e) => setHighlightMode(e.target.value)}
            className="select"
            aria-label="Highlight mode"
          >
            <option value="both">Heatmap + Diff</option>
            <option value="heatmap">Heatmap Only</option>
            <option value="diff">Diff Only</option>
          </select>
          <button
            type="button"
            onClick={() => onRestoreVersion(filename, version.content || '', version.commit_id)}
            className="btn"
            title="Load this version into the editor"
          >
            <RotateCcw size={12} />
            Restore
          </button>
          <button type="button" onClick={onClose} className="btn btn-ghost" title="Back to file view">
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Commit Ticks + Stats Strip */}
      <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-hairline)', backgroundColor: 'var(--bg-surface)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}>
          {displayedSnapshots.map((snap, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={snap.version.commit_id}
                type="button"
                onClick={() => { setIsPlaying(false); setTickIndex(idx); }}
                style={{
                  flex: '0 0 auto',
                  textAlign: 'left',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-hairline)',
                  background: active ? 'var(--bg-active)' : 'var(--bg-pane)',
                  cursor: 'pointer',
                  maxWidth: '190px',
                  fontFamily: 'inherit',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span className="mono" style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                    #{snap.version.commit_id}
                  </span>
                  <span className="mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    {snap.version.branch_name}
                  </span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {snap.version.message}
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
            <span className="branch-pill">{version.branch_name}</span>
            <strong style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{version.message}</strong>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            <span className="pill mono" style={{ color: 'var(--diff-add-fg)', borderColor: 'var(--success-border)', background: 'var(--success-bg)' }}>
              +{stats.addedCount}
            </span>
            <span className="pill mono" style={{ color: 'var(--diff-mod-fg)', borderColor: 'var(--warn-border)', background: 'var(--warn-bg)' }}>
              ~{stats.modifiedCount}
            </span>
            <span className="pill mono" style={{ color: 'var(--diff-del-fg)', borderColor: 'var(--danger-border)', background: 'var(--danger-bg)' }}>
              -{stats.removedCount}
            </span>
            <span className="pill mono">{stats.survivalPct}% survived</span>
            <span className="pill mono" style={{ color: stats.hotspotCount > 0 ? 'var(--diff-del-fg)' : undefined }}>
              {stats.hotspotCount} hotspot{stats.hotspotCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </div>

      {/* Full-Height Scrollable Code / Diff / Churn Table */}
      <div className="pane-scroll" style={{ backgroundColor: 'var(--bg-code)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: '12.5px', lineHeight: '1.55' }}>
          <tbody>
            {rowsToRender.map((row, idx) => {
              const isRemoved = row.kind === 'removed';
              const heat = getChurnStyle(row.churn);

              let rowBg = 'var(--bg-code)';
              let gutterBg = 'var(--bg-pane)';
              let diffMark = '';
              let diffMarkColor = 'var(--text-muted)';

              if (showDiff) {
                if (isRemoved) {
                  rowBg = 'var(--diff-del-bg)';
                  gutterBg = 'var(--diff-del-gutter)';
                  diffMark = '-';
                  diffMarkColor = 'var(--diff-del-fg)';
                } else if (row.status === 'added') {
                  rowBg = 'var(--diff-add-bg)';
                  gutterBg = 'var(--diff-add-gutter)';
                  diffMark = '+';
                  diffMarkColor = 'var(--diff-add-fg)';
                } else if (row.status === 'modified') {
                  rowBg = 'var(--diff-mod-bg)';
                  gutterBg = 'var(--diff-mod-gutter)';
                  diffMark = '~';
                  diffMarkColor = 'var(--diff-mod-fg)';
                }
              }

              const lineHtml = isRemoved
                ? (row.oldLineNumber ? baseHighlighted.lines[row.oldLineNumber - 1] : '') ?? ''
                : (row.lineNumber ? highlighted.lines[row.lineNumber - 1] : '') ?? '';

              const rowTitle = isRemoved
                ? `Removed in commit #${version.commit_id} (was line ${row.oldLineNumber} • born in #${row.bornCommitId})`
                : `Touched ${row.churn}× • Born in commit #${row.bornCommitId} • Last touched in #${row.lastTouchCommitId}`;

              return (
                <tr
                  key={`${row.kind}-${row.lineNumber ?? 'del'}-${row.oldLineNumber ?? idx}-${idx}`}
                  style={{ backgroundColor: rowBg }}
                  title={rowTitle}
                >
                  {showDiff && (
                    <td
                      style={{
                        width: '36px',
                        minWidth: '36px',
                        textAlign: 'right',
                        padding: '0 6px',
                        color: isRemoved ? 'var(--diff-del-fg)' : 'var(--text-muted)',
                        userSelect: 'none',
                        borderRight: '1px solid var(--border-hairline)',
                        backgroundColor: gutterBg,
                        fontSize: '11px',
                      }}
                    >
                      {row.oldLineNumber ?? ''}
                    </td>
                  )}
                  <td
                    style={{
                      width: '38px',
                      minWidth: '38px',
                      textAlign: 'right',
                      padding: '0 6px',
                      color: 'var(--text-muted)',
                      userSelect: 'none',
                      borderRight: '1px solid var(--border-hairline)',
                      backgroundColor: gutterBg,
                      fontSize: '11px',
                    }}
                  >
                    {row.lineNumber ?? ''}
                  </td>
                  {showHeat && (
                    <td
                      style={{
                        width: '40px',
                        minWidth: '40px',
                        textAlign: 'center',
                        padding: '0 5px',
                        fontSize: '10.5px',
                        fontWeight: row.churn >= 2 ? 700 : 500,
                        color: isRemoved ? 'var(--diff-del-fg)' : heat.fg,
                        backgroundColor: isRemoved ? 'var(--diff-del-gutter)' : heat.bg,
                        borderRight: `2px solid ${isRemoved ? 'var(--diff-del-fg)' : heat.border}`,
                        userSelect: 'none',
                      }}
                    >
                      {isRemoved ? 'del' : `${row.churn}×`}
                    </td>
                  )}
                  {showDiff && (
                    <td
                      style={{
                        width: '20px',
                        minWidth: '20px',
                        textAlign: 'center',
                        padding: '0 2px',
                        fontWeight: 700,
                        color: diffMarkColor,
                        backgroundColor: gutterBg,
                        userSelect: 'none',
                      }}
                    >
                      {diffMark}
                    </td>
                  )}
                  <td style={{ padding: '0 12px', whiteSpace: 'pre', opacity: isRemoved ? 0.92 : 1 }}>
                    <span
                      className="hljs"
                      style={{ background: 'transparent', padding: 0 }}
                      dangerouslySetInnerHTML={{ __html: lineHtml || '&nbsp;' }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
