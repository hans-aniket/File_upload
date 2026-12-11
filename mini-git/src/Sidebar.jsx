import { Search, Settings, LogOut, Sun, Moon, Plus } from 'lucide-react';

export default function Sidebar({
  user,
  activeRepo,
  activeView,
  theme,
  onToggleTheme,
  onNavigateHome,
  onCreateClick,
  onSettingsClick,
  onOpenCommandPalette,
  onLogout,
}) {
  return (
    <header className="geist-navbar">
      <div className="geist-nav-group">
        <button
          type="button"
          onClick={onNavigateHome}
          className="btn btn-ghost"
          style={{ padding: '0 6px', fontWeight: 700, fontSize: '12.5px', color: 'var(--text-primary)' }}
        >
          <span
            style={{
              width: '12px',
              height: '12px',
              backgroundColor: 'var(--signal)',
              border: '1px solid var(--border-grid)',
              display: 'inline-block',
            }}
          />
          <span className="mono" style={{ letterSpacing: '0.06em' }}>MINI-GIT</span>
        </button>

        <span className="mono" style={{ color: 'var(--text-muted)' }}>//</span>

        <button
          type="button"
          onClick={onNavigateHome}
          className="btn btn-ghost"
          style={{
            padding: '0 6px',
            color: !activeRepo && activeView === 'repos' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: !activeRepo && activeView === 'repos' ? 700 : 500,
          }}
        >
          REPOSITORIES
        </button>

        {activeRepo && (
          <>
            <span className="mono" style={{ color: 'var(--text-muted)' }}>/</span>
            <span className="mono" style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '12px' }}>
              {activeRepo.name}
            </span>
          </>
        )}

        {activeView === 'create' && (
          <>
            <span className="mono" style={{ color: 'var(--text-muted)' }}>/</span>
            <span className="mono" style={{ fontWeight: 700, fontSize: '12px' }}>NEW</span>
          </>
        )}

        {activeView === 'settings' && (
          <>
            <span className="mono" style={{ color: 'var(--text-muted)' }}>/</span>
            <span className="mono" style={{ fontWeight: 700, fontSize: '12px' }}>SETTINGS</span>
          </>
        )}
      </div>

      <div className="geist-nav-group">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="cmd-trigger"
          title="Open Command Palette (Ctrl+K / Cmd+K)"
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <Search size={13} />
            <span>Search or command...</span>
          </span>
          <span className="kbd">⌘K</span>
        </button>

        <button
          type="button"
          onClick={onCreateClick}
          className="btn"
          title="New Repository"
        >
          <Plus size={13} />
          New
        </button>

        <button
          type="button"
          onClick={onSettingsClick}
          className={`btn ${activeView === 'settings' ? 'btn-primary' : 'btn-ghost'}`}
          title="Settings"
          aria-label="Settings"
        >
          <Settings size={14} />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="btn btn-ghost"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        <span className="pill mono" title="Signed-in user">
          @{user?.username || 'user'}
        </span>

        <button
          type="button"
          onClick={onLogout}
          className="btn btn-ghost"
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut size={14} />
        </button>
      </div>
    </header>
  );
}
