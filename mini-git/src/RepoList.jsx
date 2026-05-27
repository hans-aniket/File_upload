export default function RepoList({ repos, onSelectRepo }) {
  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderBottom: '1px solid var(--gh-border)', paddingBottom: '16px' }}>
        <h2 style={{ fontSize: '24px', fontWeight: '400', color: 'var(--gh-text-primary)', margin: 0 }}>Repositories</h2>
        <span className="badge">
          {repos.length} Total
        </span>
      </div>
      
      {repos.length === 0 ? (
        <div className="gh-card" style={{ textAlign: 'center', padding: '60px 20px', backgroundColor: 'var(--gh-bg-default)' }}>
          <h3 style={{ color: 'var(--gh-text-secondary)', fontWeight: '500' }}>You don't have any repositories yet.</h3>
          <p style={{ color: 'var(--gh-text-secondary)' }}>Click "+ New Repository" in the sidebar to create one.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {repos.map((repo) => (
            <div 
              key={repo.id} 
              className="gh-card"
              style={{ display: 'flex', flexDirection: 'column', padding: '16px' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ margin: '0 0 8px 0', fontSize: '20px' }}>
                    <a 
                      href="#" 
                      onClick={(e) => { e.preventDefault(); onSelectRepo(repo); }}
                      style={{ color: '#0969da', textDecoration: 'none', fontWeight: '600' }}
                    >
                      {repo.name}
                    </a>
                  </h3>
                  <p style={{ margin: '0 0 16px 0', color: 'var(--gh-text-secondary)', fontSize: '14px' }}>
                    {repo.description || 'No description provided.'}
                  </p>
                </div>
                <button 
                  onClick={() => onSelectRepo(repo)}
                  className="btn btn-outline"
                >
                  View Repo
                </button>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', color: 'var(--gh-text-secondary)', fontSize: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '50%', backgroundColor: repo.language === 'JavaScript' ? '#f1e05a' : repo.language === 'Python' ? '#3572A5' : '#8b949e' }}></span>
                  {repo.language || 'Unknown'}
                </span>
                <span>
                  Updated {new Date(repo.created_at || Date.now()).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}