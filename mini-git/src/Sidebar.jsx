export default function Sidebar({ activeView, onNavigateHome, onCreateClick, onSettingsClick, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h2>Mini Git</h2>
      </div>
      
      <div className="sidebar-nav">
        <button 
          onClick={onCreateClick} 
          className="btn btn-primary"
          style={{ width: '100%', marginBottom: '24px', padding: '8px 16px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}
        >
          New Repository
        </button>

        <ul>
          <li
            className={`sidebar-item ${activeView === 'repos' ? 'active' : ''}`}
            onClick={onNavigateHome}
          >
            Repositories
          </li>
          <li
            className={`sidebar-item ${activeView === 'settings' ? 'active' : ''}`}
            onClick={onSettingsClick}
          >
            Settings
          </li>
        </ul>
      </div>

      <div className="sidebar-footer">
        <button 
          onClick={onLogout} 
          className="btn btn-outline"
          style={{ width: '100%', backgroundColor: 'transparent', borderColor: 'rgba(255,255,255,0.2)', color: 'var(--gh-sidebar-text)' }}
        >
          Logout
        </button>
      </div>
    </aside>
  );
}
