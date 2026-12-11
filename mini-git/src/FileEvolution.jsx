import { useState, useEffect, useMemo, useContext } from 'react';
import { AuthContext } from './AuthContext';
import { API_BASE } from './api';
import { buildEvolutionSnapshots } from './evolutionUtils';
import { highlightCodeLines } from './highlightHelper';

function getChurnStyle(churn) {
  if (churn >= 3) {
    return { bg: '#ffebe9', fg: '#cf222e', border: '#ff8182' };
  }
  if (churn === 2) {
    return { bg: '#fff8c5', fg: '#9a6700', border: '#d4a72c' };
  }
  return { bg: '#f6f8fa', fg: '#6e7781', border: '#d0d7de' };
}

export default function FileEvolution({ repoId, filename, onClose, onRestoreVersion }) {
  const { authFetch } = useContext(AuthContext);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [changedOnly, setChangedOnly] = useState(true);
  const [highlightMode, setHighlightMode] = useState('both'); // 'both' | 'heatmap' | 'diff'
  const [tickIndex, setTickIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setIsPlaying(false);

    authFetch(`${API_BASE}/repos/${repoId}/files/history?filename=${encodeURIComponent(filename)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load file history');
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setHistory(data);
          setTickIndex(0);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [repoId, filename, authFetch]);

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
    if (displayedSnapshots.length > 0) {
      setTickIndex(displayedSnapshots.length - 1);
    }
  }, [history, changedOnly, displayedSnapshots.length]);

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
      <div className="gh-card" style={{ padding: '24px', marginBottom: '24px' }}>
        Loading evolution history for <strong>{filename}</strong>...
      </div>
    );
  }

  if (error) {
    return (
      <div className="gh-card" style={{ padding: '20px', marginBottom: '24px' }}>
        <div className="alert-error" style={{ marginBottom: '12px' }}>{error}</div>
        <button type="button" onClick={onClose} className="btn btn-outline">Close</button>
      </div>
    );
  }

  if (history?.binary) {
    return (
      <div className="gh-card" style={{ padding: '20px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Line evolution &amp; churn heatmap is only available for text files (<strong>{filename}</strong> is binary).</span>
          <button type="button" onClick={onClose} className="btn btn-outline">Close</button>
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
  const rowsToRender = showDiff
    ? displayRows
    : displayRows.filter((r) => r.kind !== 'removed');

  return (
    <div className="gh-card fade-in" style={{ marginBottom: '24px', borderColor: '#0969da' }}>
      <div
        className="gh-card-header"
        style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <strong style={{ fontSize: '15px' }}>Evolution &amp; Churn Heatmap:</strong>
          <code style={{ fontSize: '13px', background: '#ddf4ff', color: '#0969da', padding: '2px 8px', borderRadius: '4px' }}>
            {filename}
          </code>
          <span className="badge">{highlighted.language}</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            onClick={() => onRestoreVersion(filename, version.content || '', version.commit_id)}
            className="btn btn-primary"
            style={{ fontSize: '12px', padding: '4px 12px' }}
          >
            Restore This Version to Editor
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-outline"
            style={{ fontSize: '12px', padding: '4px 12px' }}
          >
            Close
          </button>
        </div>
      </div>

      <div className="gh-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Scrubber & Playback Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between', background: '#f6f8fa', padding: '12px', borderRadius: '6px', border: '1px solid var(--gh-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => { setIsPlaying(false); setTickIndex((i) => Math.max(0, i - 1)); }}
              disabled={safeIndex === 0}
              className="btn btn-outline"
              style={{ padding: '4px 10px', fontSize: '12px' }}
            >
              ◀ Prev
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={displayedSnapshots.length <= 1}
              className="btn btn-primary"
              style={{ padding: '4px 12px', fontSize: '12px' }}
            >
              {isPlaying ? 'Pause ⏸' : 'Play ▶'}
            </button>
            <button
              type="button"
              onClick={() => { setIsPlaying(false); setTickIndex((i) => Math.min(displayedSnapshots.length - 1, i + 1)); }}
              disabled={safeIndex >= displayedSnapshots.length - 1}
              className="btn btn-outline"
              style={{ padding: '4px 10px', fontSize: '12px' }}
            >
              Next ▶
            </button>
          </div>

          <div style={{ flex: '1 1 220px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="range"
              min={0}
              max={Math.max(0, displayedSnapshots.length - 1)}
              value={safeIndex}
              onChange={(e) => { setIsPlaying(false); setTickIndex(Number(e.target.value)); }}
              style={{ width: '100%', cursor: 'pointer' }}
              aria-label="Commit timeline scrubber"
            />
            <span className="text-small" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
              {safeIndex + 1} / {displayedSnapshots.length}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setChangedOnly((prev) => !prev)}
              className="btn btn-outline"
              style={{ padding: '4px 10px', fontSize: '12px' }}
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
                onClick={() => { setIsPlaying(false); setTickIndex(idx); }}
                style={{
                  flex: '0 0 auto',
                  textAlign: 'left',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: active ? '2px solid #0969da' : '1px solid var(--gh-border)',
                  background: active ? '#ddf4ff' : '#ffffff',
                  cursor: 'pointer',
                  maxWidth: '220px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#0969da' }}>
                    #{snap.version.commit_id}
                  </span>
                  <span className="branch-pill" style={{ fontSize: '10px', padding: '0 6px' }}>
                    {snap.version.branch_name}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--gh-text-primary)',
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
            <span className="badge" style={{ color: '#1a7f37', borderColor: '#1a7f37' }}>
              +{stats.addedCount} added
            </span>
            <span className="badge" style={{ color: '#9a6700', borderColor: '#d4a72c' }}>
              ~{stats.modifiedCount} modified
            </span>
            <span className="badge" style={{ color: '#cf222e', borderColor: '#cf222e' }}>
              -{stats.removedCount} removed
            </span>
            <span className="badge">
              {stats.survivalPct}% survived
            </span>
            <span className="badge" style={{ color: stats.hotspotCount > 0 ? '#cf222e' : undefined }}>
              {stats.hotspotCount} hotspot line{stats.hotspotCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '11px', color: 'var(--gh-text-secondary)', alignItems: 'center' }}>
          <span><strong>Churn Heatmap:</strong></span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '2px', background: '#f6f8fa', border: '1px solid #d0d7de', display: 'inline-block' }} />
            1× (stable)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '2px', background: '#fff8c5', border: '1px solid #d4a72c', display: 'inline-block' }} />
            2× (edited)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '2px', background: '#ffebe9', border: '1px solid #ff8182', display: 'inline-block' }} />
            3+× (hotspot)
          </span>
          <span style={{ marginLeft: '6px' }}><strong>Diff:</strong></span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '2px', background: '#e6ffec', border: '1px solid #1a7f37', display: 'inline-block' }} />
            + added
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '2px', background: '#fff8c5', border: '1px solid #d4a72c', display: 'inline-block' }} />
            ~ modified
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '2px', background: '#ffebe9', border: '1px solid #cf222e', display: 'inline-block' }} />
            - removed
          </span>
        </div>

        {/* Code Table with Old/New Line Numbers, Churn Gutter & GitHub-Style Highlighting */}
        <div style={{ border: '1px solid var(--gh-border)', borderRadius: '6px', overflowX: 'auto', background: '#ffffff' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, monospace', fontSize: '13px', lineHeight: '1.5' }}>
            <tbody>
              {rowsToRender.map((row, idx) => {
                const isRemoved = row.kind === 'removed';
                const heat = getChurnStyle(row.churn);

                let rowBg = '#ffffff';
                let gutterBg = '#f6f8fa';
                let diffMark = '';
                let diffMarkColor = '#6e7781';

                if (showDiff) {
                  if (isRemoved) {
                    rowBg = '#ffebe9';
                    gutterBg = '#ffd7d5';
                    diffMark = '-';
                    diffMarkColor = '#cf222e';
                  } else if (row.status === 'added') {
                    rowBg = '#e6ffec';
                    gutterBg = '#ccffd8';
                    diffMark = '+';
                    diffMarkColor = '#1a7f37';
                  } else if (row.status === 'modified') {
                    rowBg = '#fff8c5';
                    gutterBg = '#fae17d';
                    diffMark = '~';
                    diffMarkColor = '#9a6700';
                  }
                }

                const lineHtml = isRemoved
                  ? (row.oldLineNumber ? baseHighlighted.lines[row.oldLineNumber - 1] : '') ?? ''
                  : (row.lineNumber ? highlighted.lines[row.lineNumber - 1] : '') ?? '';

                const rowTitle = isRemoved
                  ? `Removed in commit #${version.commit_id} (was line ${row.oldLineNumber} • born in #${row.bornCommitId})`
                  : `Touched ${row.churn}× • Born in commit #${row.bornCommitId} • Last touched in #${row.lastTouchCommitId}`;

                return (
                  <tr key={`${row.kind}-${row.lineNumber ?? 'del'}-${row.oldLineNumber ?? idx}-${idx}`} style={{ backgroundColor: rowBg }} title={rowTitle}>
                    {showDiff && (
                      <td
                        style={{
                          width: '36px',
                          minWidth: '36px',
                          textAlign: 'right',
                          padding: '1px 6px',
                          color: isRemoved ? '#cf222e' : '#8c959f',
                          userSelect: 'none',
                          borderRight: '1px solid #eaeef2',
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
                        color: '#6e7781',
                        userSelect: 'none',
                        borderRight: '1px solid #eaeef2',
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
                          color: isRemoved ? '#cf222e' : heat.fg,
                          backgroundColor: isRemoved ? '#ffd7d5' : heat.bg,
                          borderRight: `2px solid ${isRemoved ? '#ff8182' : heat.border}`,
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
                        opacity: isRemoved ? 0.9 : 1,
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
