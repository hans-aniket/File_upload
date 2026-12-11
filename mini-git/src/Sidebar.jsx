import { FolderGit2, FolderPlus, Settings, LogOut, Sun, Moon, GitBranch } from 'lucide-react';

export default function Sidebar({
  activeView,
  theme,
  onToggleTheme,
  onNavigateHome,
  onCreateClick,
  onSettingsClick,
  onLogout,
}) {
  return (
    <aside className="activity-rail" aria-label="Workspace navigation">
      <div className="rail-group">
        <button
          type="button"
          onClick={onNavigateHome}
          className="rail-btn"
          style={{ color: 'var(--accent-primary)', marginBottom: '6px' }}
          title="Mini-Git Workspace"
          aria-label="Mini-Git Home"
        >
          <GitBranch size={19} />
        </button>

        <button
          type="button"
          onClick={onNavigateHome}
          className={`rail-btn ${activeView === 'repos' ? 'active' : ''}`}
          title="Repositories"
          aria-label="Repositories"
        >
          <FolderGit2 size={18} />
        </button>

        <button
          type="button"
          onClick={onCreateClick}
          className={`rail-btn ${activeView === 'create' ? 'active' : ''}`}
          title="New Repository"
          aria-label="New Repository"
        >
          <FolderPlus size={18} />
        </button>

        <button
          type="button"
          onClick={onSettingsClick}
          className={`rail-btn ${activeView === 'settings' ? 'active' : ''}`}
          title="Settings"
          aria-label="Settings"
        >
          <Settings size={18} />
        </button>
      </div>

      <div className="rail-group">
        <button
          type="button"
          onClick={onToggleTheme}
          className="rail-btn"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="rail-btn"
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut size={17} />
        </button>
      </div>
    </aside>
  );
}
