import { useMemo } from 'react';
import { ReactFlow, Background, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const BRANCH_COLORS = ['#0969da', '#8250df', '#2da44e', '#bf8700', '#cf222e'];

export default function CommitGraph({ commits }) {
  const { nodes, edges } = useMemo(() => {
    if (!commits || commits.length === 0) return { nodes: [], edges: [] };

    // Sort oldest -> newest for top-down DAG layout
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
                  fontSize: '10px',
                  fontWeight: 600,
                  color,
                  marginBottom: '2px',
                }}
              >
                {branch}
              </div>
              <div style={{ fontWeight: 500, color: '#24292f' }}>
                {commit.message.substring(0, 34)}
                {commit.message.length > 34 ? '...' : ''}
              </div>
            </div>
          ),
        },
        position: { x: 40 + laneIdx * 230, y: 20 + index * 105 },
        type: 'default',
        style: {
          background: '#fff',
          border: `2px solid ${color}`,
          borderRadius: '6px',
          width: 195,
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
          label: 'merge',
          style: { stroke: mergeColor, strokeWidth: 2, strokeDasharray: '5 4' },
          labelStyle: { fontSize: 10, fill: mergeColor, fontWeight: 600 },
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
          animated: true,
        });
      }
    }

    return { nodes: newNodes, edges: newEdges };
  }, [commits]);

  if (!commits || commits.length === 0) return <p>No commits to visualize.</p>;

  return (
    <div style={{ width: '100%', height: '420px', border: '1px solid var(--gh-border)', borderRadius: '6px' }}>
      <ReactFlow nodes={nodes} edges={edges} fitView>
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
