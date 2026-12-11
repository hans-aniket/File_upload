import { GitBranch, FolderGit2, Settings, Plus, LogOut, Sun, Moon } from 'lucide-react';

export default function Sidebar({
  user,
  repoCount,
  activeView,
  theme,
  onToggleTheme,
  onNavigateHome,
  onCreateClick,
  onSettingsClick,
  onLogout,
}) {
  const initial = (user?.username || 'U')[0].toUpperCase();
  const isDemo = user?.username === 'demo';

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand-mark">
          <div className="brand-icon">
            <GitBranch size={17} />
          </div>
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
              Mini-Git
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--sidebar-muted)', letterSpacing: '0.04em' }}>
              EDGE VCS
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
          aria-label="Toggle theme"
          style={{
            background: 'var(--sidebar-surface)',
            border: '1px solid var(--sidebar-border)',
            color: 'var(--sidebar-text)',
            borderRadius: '8px',
            padding: '6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>

      <div className="sidebar-nav">
        <button
          onClick={onCreateClick}
          className="btn btn-primary"
          style={{ width: '100%', marginBottom: '14px', padding: '9px 14px', fontWeight: 600 }}
        >
          <Plus size={16} />
          New Repository
        </button>

        <ul>
          <li
            className={`sidebar-item ${activeView === 'repos' ? 'active' : ''}`}
            onClick={onNavigateHome}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              <FolderGit2 size={16} />
              Repositories
            </span>
            <span
              style={{
                fontSize: '11px',
                padding: '1px 7px',
                borderRadius: '999px',
                background: 'var(--sidebar-surface)',
                color: 'var(--sidebar-text)',
              }}
            >
              {repoCount}
            </span>
          </li>
          <li
            className={`sidebar-item ${activeView === 'settings' ? 'active' : ''}`}
            onClick={onSettingsClick}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              <Settings size={16} />
              Settings
            </span>
          </li>
        </ul>
      </div>

      <div className="sidebar-footer">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '8px 10px',
            borderRadius: '9px',
            background: 'var(--sidebar-surface)',
            border: '1px solid var(--sidebar-border)',
          }}
        >
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #3b82f6, #10b981)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '13px',
              fontWeight: 700,
              color: '#fff',
              flexShrink: 0,
            }}
          >
            {initial}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              @{user?.username || 'user'}
            </div>
            <div style={{ fontSize: '11px', color: isDemo ? '#38bdf8' : 'var(--sidebar-muted)' }}>
              {isDemo ? 'Demo Workspace' : 'Standard Account'}
            </div>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="btn"
          style={{
            width: '100%',
            backgroundColor: 'transparent',
            border: '1px solid var(--sidebar-border)',
            color: 'var(--sidebar-muted)',
          }}
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
