import { useState, useMemo } from 'react';
import { Search, Plus, GitBranch, GitCommitHorizontal } from 'lucide-react';

const LANG_COLORS = {
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572a5',
  Go: '#00add8',
  Rust: '#dea584',
  'C++': '#f34b7d',
  Java: '#b07219',
};

export default function RepoList({ repos, onSelectRepo, onCreateClick }) {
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
    <div className="pane-scroll">
      <div className="geist-container">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '20px', paddingBottom: '14px', borderBottom: '1px solid var(--border-grid)' }}>
          <div>
            <div className="mono" style={{ fontSize: '10.5px', letterSpacing: '0.08em', color: 'var(--signal)', fontWeight: 600, marginBottom: '4px' }}>
              SPEC // WORKSPACE INDEX
            </div>
            <h1 style={{ margin: '0 0 4px 0', fontSize: '22px', fontWeight: 700, letterSpacing: '-0.025em' }}>
              Repositories
            </h1>
            <div className="mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              {filteredRepos.length}/{repos.length} ENTRIES • PRESS <span className="kbd">⌘K</span> TO NAVIGATE
            </div>
          </div>

          <button type="button" onClick={onCreateClick} className="btn btn-primary btn-lg">
            <Plus size={14} />
            NEW REPOSITORY
          </button>
        </div>

        {repos.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search
                size={13}
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search repositories..."
                className="input"
                style={{ paddingLeft: '30px' }}
              />
            </div>

            <div className="seg-tabs">
              {languages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguageFilter(lang)}
                  className={`seg-tab ${languageFilter === lang ? 'active' : ''}`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="geist-list">
          {filteredRepos.length > 0 && (
            <div className="geist-list-header">
              <span>#</span>
              <span>Repository</span>
              <span>Latest Commit</span>
              <span>Language</span>
              <span>Commits</span>
              <span style={{ textAlign: 'right' }}>Branches</span>
            </div>
          )}

          {repos.length === 0 ? (
            <div style={{ padding: '56px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                No repositories yet
              </div>
              <button type="button" onClick={onCreateClick} className="btn btn-primary" style={{ marginTop: '8px' }}>
                <Plus size={13} />
                Create Repository
              </button>
            </div>
          ) : filteredRepos.length === 0 ? (
            <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
              No repositories match &quot;{search}&quot;.
            </div>
          ) : (
            filteredRepos.map((repo, idx) => {
              const latestCommit = repo.commits?.[0];
              const langColor = LANG_COLORS[repo.language] || '#6c665b';
              return (
                <div
                  key={repo.id}
                  className="geist-list-row"
                  onClick={() => onSelectRepo(repo)}
                >
                  <div className="mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {String(idx + 1).padStart(2, '0')}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', marginBottom: '2px' }}>
                      {repo.name}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {repo.description || 'No description'}
                    </div>
                  </div>

                  <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {latestCommit ? (
                      <>
                        <GitCommitHorizontal size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                        <span className="branch-pill" style={{ fontSize: '10px', height: '18px', padding: '0 6px' }}>
                          {latestCommit.branch_name || 'main'}
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {latestCommit.message}
                        </span>
                      </>
                    ) : (
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>—</span>
                    )}
                  </div>

                  <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '0px', backgroundColor: langColor, border: '1px solid var(--border-grid)' }} />
                    {repo.language || '—'}
                  </div>

                  <div className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {repo.commits?.length || 0}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <GitBranch size={12} color="var(--text-muted)" />
                    <span className="mono">{repo.branches?.length || 1}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
