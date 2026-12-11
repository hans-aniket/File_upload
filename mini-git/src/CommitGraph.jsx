import { useMemo } from 'react';
import { ReactFlow, Background, BackgroundVariant, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const BRANCH_COLORS = ['#ff4500', '#2563eb', '#136f32', '#92400e', '#b91c1c'];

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
            <div style={{ textAlign: 'left', fontSize: '11.5px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '3px' }}>
                <span style={{ fontSize: '10px', fontWeight: 700, color, fontFamily: 'var(--font-mono)' }}>
                  {branch}
                </span>
                <span style={{ fontSize: '10px', color: isDark ? '#8e887b' : '#6c665b', fontFamily: 'var(--font-mono)' }}>
                  #{commit.id}
                </span>
              </div>
              <div style={{ fontWeight: 500, color: isDark ? '#f3efe6' : '#141311', lineHeight: 1.3 }}>
                {commit.message.substring(0, 32)}
                {commit.message.length > 32 ? '...' : ''}
              </div>
            </div>
          ),
        },
        position: { x: 24 + laneIdx * 215, y: 16 + index * 96 },
        type: 'default',
        style: {
          background: isDark ? '#191815' : '#faf7f0',
          border: `1px solid ${isDark ? '#4a463e' : '#1c1a17'}`,
          borderLeft: `4px solid ${color}`,
          borderRadius: '2px',
          width: 190,
          padding: '6px 8px',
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
          style: { stroke: color, strokeWidth: 1.8 },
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
          style: { stroke: mergeColor, strokeWidth: 1.8, strokeDasharray: '4 3' },
          labelStyle: { fontSize: 9.5, fill: mergeColor, fontWeight: 700 },
          labelBgStyle: { fill: isDark ? '#161513' : '#f3efe6', fillOpacity: 0.95 },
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
    return <div style={{ padding: '16px', color: 'var(--text-muted)' }}>No commits to visualize.</div>;
  }

  return (
    <div style={{ width: '100%', height: '100%', minHeight: '340px', backgroundColor: 'var(--bg-app)' }}>
      <ReactFlow nodes={nodes} edges={edges} colorMode={theme} fitView>
        <Background variant={BackgroundVariant.Lines} gap={24} size={1} color={theme === 'dark' ? '#262420' : '#dfd8c8'} />
        <Controls />
      </ReactFlow>
    </div>
  );
}
