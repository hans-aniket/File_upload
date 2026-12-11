import { GitBranch, GitMerge, History, Code2, Zap } from 'lucide-react';

export default function AuthHero() {
  return (
    <div className="auth-hero">
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '22px' }}>
          <div className="brand-icon">
            <GitBranch size={18} />
          </div>
          <span style={{ fontSize: '18px', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Mini-Git
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: '999px',
              background: 'rgba(56, 189, 248, 0.16)',
              color: '#38bdf8',
              border: '1px solid rgba(56, 189, 248, 0.3)',
            }}
          >
            EDGE EDITION
          </span>
        </div>

        <h1 style={{ fontSize: '28px', lineHeight: 1.2, fontWeight: 700, marginBottom: '12px' }}>
          Visual version control built on Cloudflare&apos;s edge.
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '14.5px', lineHeight: 1.6, margin: 0 }}>
          Create branches, edit code in-browser, merge with LCA 3-way resolution, and scrub
          line-level churn heatmaps with zero cold starts.
        </p>
      </div>

      {/* Stylized Live DAG Preview */}
      <div
        style={{
          padding: '14px 16px',
          borderRadius: '12px',
          background: 'rgba(15, 23, 42, 0.78)',
          border: '1px solid rgba(148, 163, 184, 0.2)',
          fontFamily: 'var(--font-mono)',
          fontSize: '12px',
          color: '#cbd5e1',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#64748b', fontSize: '11px' }}>
          <span>● ● ● &nbsp;mini-git-engine</span>
          <span style={{ color: '#34d399' }}>1ms edge startup</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: '#38bdf8' }}>●</span>
          <span>main</span>
          <span style={{ color: '#64748b' }}>→</span>
          <span>Merge branch &apos;feature/hashing&apos;</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '14px' }}>
          <span style={{ color: '#c084fc' }}>├─</span>
          <span style={{ color: '#c084fc' }}>feature/hashing</span>
          <span style={{ color: '#64748b' }}>SHA-256 snapshot diff</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#94a3b8' }}>
          <span style={{ color: '#fbbf24' }}>~2× hotspot</span>
          <span>•</span>
          <span style={{ color: '#4ade80' }}>+14 added</span>
          <span>•</span>
          <span style={{ color: '#f87171' }}>-3 removed</span>
        </div>
      </div>

      <div className="auth-feature-grid">
        <div className="auth-feature-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, fontSize: '13px', marginBottom: '4px' }}>
            <GitMerge size={15} color="#38bdf8" />
            Branch &amp; Merge DAG
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            Interactive ReactFlow graph with 3-way LCA merges.
          </div>
        </div>
        <div className="auth-feature-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, fontSize: '13px', marginBottom: '4px' }}>
            <History size={15} color="#fbbf24" />
            Evolution Heatmap
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            Scrub commit history with line churn &amp; inline diffs.
          </div>
        </div>
        <div className="auth-feature-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, fontSize: '13px', marginBottom: '4px' }}>
            <Code2 size={15} color="#34d399" />
            Browser IDE &amp; ZIP
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            Syntax-highlighted tree, inline commits &amp; ZIP export.
          </div>
        </div>
        <div className="auth-feature-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, fontSize: '13px', marginBottom: '4px' }}>
            <Zap size={15} color="#a78bfa" />
            Chunked D1 Engine
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            Streams uploads up to 15 MB at the Cloudflare edge.
          </div>
        </div>
      </div>
    </div>
  );
}
