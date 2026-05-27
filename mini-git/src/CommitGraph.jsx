import React, { useMemo } from 'react';
import { ReactFlow, Background, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

export default function CommitGraph({ commits }) {
  const { nodes, edges } = useMemo(() => {
    if (!commits || commits.length === 0) return { nodes: [], edges: [] };

    // The backend returns commits sorted by created_at DESC (newest first).
    // For a top-down graph where the oldest commit is at the top, we want to reverse them.
    const sortedCommits = [...commits].reverse();

    const newNodes = sortedCommits.map((commit, index) => ({
      id: commit.id.toString(),
      data: { label: `${commit.message.substring(0, 30)}${commit.message.length > 30 ? '...' : ''}` },
      position: { x: 250, y: index * 100 },
      type: 'default',
      style: {
        background: '#fff',
        border: '1px solid #777',
        borderRadius: '5px',
        width: 150,
      }
    }));

    const newEdges = [];
    for (let i = 0; i < sortedCommits.length - 1; i++) {
      newEdges.push({
        id: `e${sortedCommits[i].id}-${sortedCommits[i+1].id}`,
        source: sortedCommits[i].id.toString(),
        target: sortedCommits[i+1].id.toString(),
        animated: true,
      });
    }

    return { nodes: newNodes, edges: newEdges };
  }, [commits]);

  if (!commits || commits.length === 0) return <p>No commits to visualize.</p>;

  return (
    <div style={{ width: '100%', height: '400px', border: '1px solid #ccc', borderRadius: '5px' }}>
      <ReactFlow nodes={nodes} edges={edges} fitView>
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
