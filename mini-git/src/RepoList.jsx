import { useState, useMemo } from 'react';
import { Search, Plus, GitBranch, GitCommitHorizontal, FolderGit2 } from 'lucide-react';

const LANG_COLORS = {
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572a5',
  Go: '#00add8',
  Rust: '#dea584',
  'C++': '#f34b7d',
  Java: '#b07219',
};

export default function RepoList({ repos, user, onSelectRepo, onCreateClick }) {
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
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Top 40px Bar */}
      <div className="topbar">
        <div className="topbar-group">
          <FolderGit2 size={15} color="var(--accent-primary)" />
          <span style={{ fontWeight: 600, fontSize: '13px' }}>Repositories</span>
          <span className="pill mono">{filteredRepos.length}/{repos.length}</span>
        </div>

        <div className="topbar-group">
          <span className="pill mono">@{user?.username || 'user'}</span>
          <button type="button" onClick={onCreateClick} className="btn btn-primary">
            <Plus size={13} />
            New Repo
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        style={{
          padding: '8px 18px',
          backgroundColor: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-hairline)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
          <Search
            size={13}
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter repositories..."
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

      {/* Table Header */}
      {filteredRepos.length > 0 && (
        <div className="repo-table-header">
          <span>Repository</span>
          <span>Latest Commit</span>
          <span>Language</span>
          <span>Commits</span>
          <span style={{ textAlign: 'right' }}>Branches</span>
        </div>
      )}

      {/* Full-Bleed Scrollable Repo Rows */}
      <div className="pane-scroll" style={{ backgroundColor: 'var(--bg-surface)' }}>
        {repos.length === 0 ? (
          <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              No repositories in this workspace
            </div>
            <button type="button" onClick={onCreateClick} className="btn btn-primary" style={{ marginTop: '8px' }}>
              <Plus size={13} />
              Create Repository
            </button>
          </div>
        ) : filteredRepos.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No repositories match &quot;{search}&quot;.
          </div>
        ) : (
          filteredRepos.map((repo) => {
            const latestCommit = repo.commits?.[0];
            const langColor = LANG_COLORS[repo.language] || '#7d8590';
            return (
              <div
                key={repo.id}
                className="repo-table-row"
                onClick={() => onSelectRepo(repo)}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--accent-primary)', marginBottom: '2px' }}>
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
                      <span className="branch-pill" style={{ fontSize: '10px', height: '18px' }}>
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

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: langColor }} />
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
  );
}
