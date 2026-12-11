import { useMemo } from 'react';
import { ReactFlow, Background, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const BRANCH_COLORS = ['#3b82f6', '#a855f7', '#10b981', '#f59e0b', '#ef4444'];

export default function CommitGraph({ commits, theme = 'light' }) {
  const { nodes, edges } = useMemo(() => {
    if (!commits || commits.length === 0) return { nodes: [], edges: [] };

    const sorted = [...commits].reverse();

    const lanes = new Map();
    lanes.set('main', 0);
    let nextLane = 1;
    for (const c of sorted) {
      const b = c.branch_name || 'main';
      if (!lanes.has(b)) {
        lanes.set(b, nextLane++);
      }
    }

    const isDark = theme === 'dark';

    const newNodes = sorted.map((commit, index) => {
      const branch = commit.branch_name || 'main';
      const laneIdx = lanes.get(branch) ?? 0;
      const color = BRANCH_COLORS[laneIdx % BRANCH_COLORS.length];

      return {
        id: commit.id.toString(),
        data: {
          label: (
            <div style={{ textAlign: 'left', fontSize: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  marginBottom: '4px',
                }}
              >
                <span style={{ fontSize: '10.5px', fontWeight: 700, color, fontFamily: 'var(--font-mono)' }}>
                  {branch}
                </span>
                <span style={{ fontSize: '10px', color: isDark ? '#94a3b8' : '#64748b', fontFamily: 'var(--font-mono)' }}>
                  #{commit.id}
                </span>
              </div>
              <div style={{ fontWeight: 500, color: isDark ? '#f1f5f9' : '#0f172a', lineHeight: 1.35 }}>
                {commit.message.substring(0, 36)}
                {commit.message.length > 36 ? '...' : ''}
              </div>
            </div>
          ),
        },
        position: { x: 40 + laneIdx * 240, y: 20 + index * 110 },
        type: 'default',
        style: {
          background: isDark ? '#161f30' : '#ffffff',
          border: `1.5px solid ${color}`,
          borderLeft: `4px solid ${color}`,
          borderRadius: '10px',
          width: 205,
          padding: '8px 10px',
          boxShadow: isDark ? '0 4px 12px rgba(0,0,0,0.35)' : '0 2px 8px rgba(15,23,42,0.06)',
        },
      };
    });

    const idSet = new Set(sorted.map((c) => c.id));
    const newEdges = [];
    let hasExplicitParent = false;

    for (const commit of sorted) {
      const branch = commit.branch_name || 'main';
      const laneIdx = lanes.get(branch) ?? 0;
      const color = BRANCH_COLORS[laneIdx % BRANCH_COLORS.length];

      if (commit.parent_id && idSet.has(commit.parent_id)) {
        hasExplicitParent = true;
        newEdges.push({
          id: `e-${commit.parent_id}-${commit.id}`,
          source: commit.parent_id.toString(),
          target: commit.id.toString(),
          type: 'smoothstep',
          style: { stroke: color, strokeWidth: 2 },
          animated: true,
        });
      }

      if (commit.merge_parent_id && idSet.has(commit.merge_parent_id)) {
        hasExplicitParent = true;
        const mergeSource = sorted.find((c) => c.id === commit.merge_parent_id);
        const srcLane = lanes.get(mergeSource?.branch_name || 'main') ?? 1;
        const mergeColor = BRANCH_COLORS[srcLane % BRANCH_COLORS.length];
        newEdges.push({
          id: `m-${commit.merge_parent_id}-${commit.id}`,
          source: commit.merge_parent_id.toString(),
          target: commit.id.toString(),
          type: 'smoothstep',
          label: 'merge',
          style: { stroke: mergeColor, strokeWidth: 2, strokeDasharray: '5 4' },
          labelStyle: { fontSize: 10, fill: mergeColor, fontWeight: 700 },
          labelBgStyle: { fill: isDark ? '#0f172a' : '#ffffff', fillOpacity: 0.9 },
          animated: true,
        });
      }
    }

    if (!hasExplicitParent) {
      for (let i = 0; i < sorted.length - 1; i++) {
        newEdges.push({
          id: `e${sorted[i].id}-${sorted[i + 1].id}`,
          source: sorted[i].id.toString(),
          target: sorted[i + 1].id.toString(),
          type: 'smoothstep',
          animated: true,
        });
      }
    }

    return { nodes: newNodes, edges: newEdges };
  }, [commits, theme]);

  if (!commits || commits.length === 0) {
    return <p className="text-muted" style={{ margin: 0 }}>No commits to visualize yet.</p>;
  }

  return (
    <div
      style={{
        width: '100%',
        height: '420px',
        border: '1px solid var(--border-default)',
        borderRadius: '10px',
        backgroundColor: 'var(--bg-subtle)',
        overflow: 'hidden',
      }}
    >
      <ReactFlow nodes={nodes} edges={edges} colorMode={theme} fitView>
        <Background gap={18} size={1} />
        <Controls />
      </ReactFlow>
    </div>
  );
}
