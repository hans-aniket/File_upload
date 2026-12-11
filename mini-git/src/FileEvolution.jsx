import { useState, useEffect, useMemo, useContext } from 'react';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  History,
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
    return (
      <div className="gh-card" style={{ padding: '24px', marginBottom: '24px', color: 'var(--text-muted)' }}>
        Loading evolution history for <strong>{filename}</strong>...
      </div>
    );
  }

  if (error) {
    return (
      <div className="gh-card" style={{ padding: '20px', marginBottom: '24px' }}>
        <div className="alert-error">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
        <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
          <X size={13} />
          Close
        </button>
      </div>
    );
  }

  if (history?.binary) {
    return (
      <div className="gh-card" style={{ padding: '20px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <span className="text-muted">
            Line evolution &amp; churn heatmap is only available for text files (<strong>{filename}</strong> is binary).
          </span>
          <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
            <X size={13} />
            Close
          </button>
        </div>
      </div>
    );
  }

  if (!currentSnap) {
    return null;
  }

  const { version, displayRows, stats } = currentSnap;
  const showHeat = highlightMode === 'both' || highlightMode === 'heatmap';
  const showDiff = highlightMode === 'both' || highlightMode === 'diff';
  const rowsToRender = showDiff ? displayRows : displayRows.filter((r) => r.kind !== 'removed');

  return (
    <div className="gh-card fade-in" style={{ marginBottom: '24px', borderColor: 'var(--accent-primary)' }}>
      <div
        className="gh-card-header"
        style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <History size={16} color="var(--accent-primary)" />
          <strong style={{ fontSize: '15px' }}>Evolution &amp; Churn Heatmap:</strong>
          <code
            className="mono"
            style={{
              fontSize: '12.5px',
              background: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
              padding: '2px 8px',
              borderRadius: '6px',
            }}
          >
            {filename}
          </code>
          <span className="badge mono">{highlighted.language}</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            onClick={() => onRestoreVersion(filename, version.content || '', version.commit_id)}
            className="btn btn-primary btn-sm"
          >
            <RotateCcw size={13} />
            Restore This Version to Editor
          </button>
          <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
            <X size={13} />
            Close
          </button>
        </div>
      </div>

      <div className="gh-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Scrubber & Playback Controls */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-subtle)',
            padding: '12px',
            borderRadius: '10px',
            border: '1px solid var(--border-default)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setTickIndex((i) => Math.max(0, i - 1));
              }}
              disabled={safeIndex === 0}
              className="btn btn-outline btn-sm"
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={displayedSnapshots.length <= 1}
              className="btn btn-primary btn-sm"
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setTickIndex((i) => Math.min(displayedSnapshots.length - 1, i + 1));
              }}
              disabled={safeIndex >= displayedSnapshots.length - 1}
              className="btn btn-outline btn-sm"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ flex: '1 1 220px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="range"
              min={0}
              max={Math.max(0, displayedSnapshots.length - 1)}
              value={safeIndex}
              onChange={(e) => {
                setIsPlaying(false);
                setTickIndex(Number(e.target.value));
              }}
              style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
              aria-label="Commit timeline scrubber"
            />
            <span className="text-small mono" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
              {safeIndex + 1} / {displayedSnapshots.length}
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
              className="btn btn-outline btn-sm"
            >
              {changedOnly ? 'Changed Only' : 'All Commits'}
            </button>
            <select
              value={highlightMode}
              onChange={(e) => setHighlightMode(e.target.value)}
              className="form-control"
              style={{ width: 'auto', fontSize: '12px', padding: '4px 8px' }}
              aria-label="Highlight mode"
            >
              <option value="both">Heatmap + Step Diff</option>
              <option value="heatmap">Churn Heatmap Only</option>
              <option value="diff">Step Diff Only</option>
            </select>
          </div>
        </div>

        {/* Commit Ticks Strip */}
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
          {displayedSnapshots.map((snap, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={snap.version.commit_id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setTickIndex(idx);
                }}
                style={{
                  flex: '0 0 auto',
                  textAlign: 'left',
                  padding: '8px 11px',
                  borderRadius: '8px',
                  border: active ? '2px solid var(--accent-primary)' : '1px solid var(--border-default)',
                  background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  cursor: 'pointer',
                  maxWidth: '220px',
                  fontFamily: 'inherit',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                  <span className="mono" style={{ fontSize: '11px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                    #{snap.version.commit_id}
                  </span>
                  <span className="branch-pill" style={{ fontSize: '10px', padding: '0 6px' }}>
                    {snap.version.branch_name}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {snap.version.message}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Snapshot Metadata + Stats */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '13px' }}>
            <span className="branch-pill" style={{ marginRight: '8px' }}>{version.branch_name}</span>
            <strong>{version.message}</strong>
            <span className="text-muted" style={{ marginLeft: '8px', fontSize: '12px' }}>
              ({new Date(version.created_at).toLocaleString()})
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            <span className="badge" style={{ color: 'var(--diff-add-fg)', borderColor: 'var(--success-border)', background: 'var(--success-bg)' }}>
              +{stats.addedCount} added
            </span>
            <span className="badge" style={{ color: 'var(--diff-mod-fg)', borderColor: 'var(--warn-border)', background: 'var(--warn-bg)' }}>
              ~{stats.modifiedCount} modified
            </span>
            <span className="badge" style={{ color: 'var(--diff-del-fg)', borderColor: 'var(--danger-border)', background: 'var(--danger-bg)' }}>
              -{stats.removedCount} removed
            </span>
            <span className="badge">{stats.survivalPct}% survived</span>
            <span className="badge" style={{ color: stats.hotspotCount > 0 ? 'var(--diff-del-fg)' : undefined }}>
              {stats.hotspotCount} hotspot line{stats.hotspotCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '11.5px', color: 'var(--text-muted)', alignItems: 'center' }}>
          <span><strong>Churn Heatmap:</strong></span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'var(--heat-1-bg)', border: '1px solid var(--heat-1-border)', display: 'inline-block' }} />
            1× (stable)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'var(--heat-2-bg)', border: '1px solid var(--heat-2-border)', display: 'inline-block' }} />
            2× (edited)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'var(--heat-3-bg)', border: '1px solid var(--heat-3-border)', display: 'inline-block' }} />
            3+× (hotspot)
          </span>
          <span style={{ marginLeft: '6px' }}><strong>Diff:</strong></span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'var(--diff-add-bg)', border: '1px solid var(--diff-add-fg)', display: 'inline-block' }} />
            + added
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'var(--diff-mod-bg)', border: '1px solid var(--diff-mod-fg)', display: 'inline-block' }} />
            ~ modified
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'var(--diff-del-bg)', border: '1px solid var(--diff-del-fg)', display: 'inline-block' }} />
            - removed
          </span>
        </div>

        {/* Code Table */}
        <div style={{ border: '1px solid var(--border-default)', borderRadius: '8px', overflowX: 'auto', background: 'var(--bg-code)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: '13px', lineHeight: '1.55' }}>
            <tbody>
              {rowsToRender.map((row, idx) => {
                const isRemoved = row.kind === 'removed';
                const heat = getChurnStyle(row.churn);

                let rowBg = 'var(--bg-code)';
                let gutterBg = 'var(--bg-subtle)';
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
                          padding: '1px 6px',
                          color: isRemoved ? 'var(--diff-del-fg)' : 'var(--text-muted)',
                          userSelect: 'none',
                          borderRight: '1px solid var(--border-default)',
                          backgroundColor: gutterBg,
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
                        padding: '1px 6px',
                        color: 'var(--text-muted)',
                        userSelect: 'none',
                        borderRight: '1px solid var(--border-default)',
                        backgroundColor: gutterBg,
                      }}
                    >
                      {row.lineNumber ?? ''}
                    </td>
                    {showHeat && (
                      <td
                        style={{
                          width: '44px',
                          minWidth: '44px',
                          textAlign: 'center',
                          padding: '1px 6px',
                          fontSize: '11px',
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
                          width: '22px',
                          minWidth: '22px',
                          textAlign: 'center',
                          padding: '1px 2px',
                          fontWeight: 700,
                          color: diffMarkColor,
                          backgroundColor: gutterBg,
                          userSelect: 'none',
                        }}
                      >
                        {diffMark}
                      </td>
                    )}
                    <td
                      style={{
                        padding: '1px 12px',
                        whiteSpace: 'pre',
                        opacity: isRemoved ? 0.92 : 1,
                      }}
                    >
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
    </div>
  );
}
