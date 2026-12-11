import { useState, useMemo } from 'react';

export default function RepoList({ repos, onSelectRepo }) {
  const [search, setSearch] = useState('');
  const [languageFilter, setLanguageFilter] = useState('All');

  const languages = useMemo(() => {
    const langs = new Set();
    for (const r of repos) {
      if (r.language) langs.add(r.language);
    }
    return ['All', ...langs];
  }, [repos]);

  const filteredRepos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return repos.filter((repo) => {
      const matchesLang = languageFilter === 'All' || repo.language === languageFilter;
      const matchesQuery =
        !q ||
        repo.name.toLowerCase().includes(q) ||
        (repo.description || '').toLowerCase().includes(q);
      return matchesLang && matchesQuery;
    });
  }, [repos, search, languageFilter]);

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--gh-border)', paddingBottom: '16px' }}>
        <h2 style={{ fontSize: '24px', fontWeight: '400', color: 'var(--gh-text-primary)', margin: 0 }}>Repositories</h2>
        <span className="badge">
          {filteredRepos.length} of {repos.length}
        </span>
      </div>

      {repos.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '20px', alignItems: 'center' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a repository..."
            className="form-control"
            style={{ flex: '1 1 220px' }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {languages.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguageFilter(lang)}
                className={`btn ${languageFilter === lang ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '4px 12px', fontSize: '12px' }}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>
      )}

      {repos.length === 0 ? (
        <div className="gh-card" style={{ textAlign: 'center', padding: '60px 20px', backgroundColor: 'var(--gh-bg-default)' }}>
          <h3 style={{ color: 'var(--gh-text-secondary)', fontWeight: '500' }}>You don't have any repositories yet.</h3>
          <p style={{ color: 'var(--gh-text-secondary)' }}>Click "New Repository" in the sidebar to create one.</p>
        </div>
      ) : filteredRepos.length === 0 ? (
        <div className="gh-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <p className="text-muted" style={{ margin: 0 }}>No repositories match your filter.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {filteredRepos.map((repo) => (
            <div
              key={repo.id}
              className="gh-card"
              style={{ display: 'flex', flexDirection: 'column', padding: '16px' }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: '200px' }}>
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

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', color: 'var(--gh-text-secondary)', fontSize: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '50%', backgroundColor: repo.language === 'JavaScript' ? '#f1e05a' : repo.language === 'Python' ? '#3572A5' : '#8b949e' }}></span>
                  {repo.language || 'Unknown'}
                </span>
                <span>{repo.branches?.length || 1} branch{(repo.branches?.length || 1) === 1 ? '' : 'es'}</span>
                <span>{repo.commits?.length || 0} commit{(repo.commits?.length || 0) === 1 ? '' : 's'}</span>
                {repo.created_at && (
                  <span>Updated {new Date(repo.created_at).toLocaleDateString()}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
