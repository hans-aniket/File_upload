import { useState, useMemo } from 'react';
import { Search, FolderGit2, GitBranch, GitCommitHorizontal, ArrowUpRight, Clock } from 'lucide-react';

const LANG_COLORS = {
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572a5',
  Go: '#00add8',
  Rust: '#dea584',
  'C++': '#f34b7d',
  Java: '#b07219',
};

export default function RepoList({ repos, onSelectRepo }) {
  const [search, setSearch] = useState('');
  const [languageFilter, setLanguageFilter] = useState('All');

  const { languages, totalCommits, totalBranches } = useMemo(() => {
    const langs = new Set();
    let commitsCount = 0;
    let branchesCount = 0;
    for (const r of repos) {
      if (r.language) langs.add(r.language);
      commitsCount += r.commits?.length || 0;
      branchesCount += r.branches?.length || 1;
    }
    return {
      languages: ['All', ...langs],
      totalCommits: commitsCount,
      totalBranches: branchesCount,
    };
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
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: 700, margin: '0 0 4px 0' }}>Repositories</h2>
          <p className="text-muted text-small" style={{ margin: 0 }}>
            Inspect snapshot trees, commit DAGs, and line-level evolution heatmaps
          </p>
        </div>
        <span className="badge">
          {filteredRepos.length} of {repos.length} shown
        </span>
      </div>

      {/* KPI Summary Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="text-small text-muted" style={{ fontWeight: 500 }}>Repositories</div>
            <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '2px' }}>{repos.length}</div>
          </div>
          <div className="kpi-icon">
            <FolderGit2 size={18} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="text-small text-muted" style={{ fontWeight: 500 }}>Total Commits</div>
            <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '2px' }}>{totalCommits}</div>
          </div>
          <div className="kpi-icon">
            <GitCommitHorizontal size={18} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="text-small text-muted" style={{ fontWeight: 500 }}>Active Branches</div>
            <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '2px' }}>{totalBranches}</div>
          </div>
          <div className="kpi-icon">
            <GitBranch size={18} />
          </div>
        </div>
      </div>

      {repos.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '20px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search repositories by name or description..."
              className="form-control"
              style={{ paddingLeft: '36px' }}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {languages.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguageFilter(lang)}
                className={`btn btn-sm ${languageFilter === lang ? 'btn-primary' : 'btn-outline'}`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>
      )}

      {repos.length === 0 ? (
        <div className="gh-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <FolderGit2 size={34} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
          <h3 style={{ color: 'var(--text-secondary)', fontWeight: 600, marginBottom: '6px' }}>
            No repositories yet
          </h3>
          <p className="text-muted" style={{ margin: 0 }}>
            Click &quot;New Repository&quot; in the sidebar to create your first snapshot repo.
          </p>
        </div>
      ) : filteredRepos.length === 0 ? (
        <div className="gh-card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <p className="text-muted" style={{ margin: 0 }}>No repositories match your current filter.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {filteredRepos.map((repo) => {
            const latestCommit = repo.commits?.[0];
            const langColor = LANG_COLORS[repo.language] || '#64748b';
            return (
              <div
                key={repo.id}
                className="gh-card gh-card-interactive"
                style={{ padding: '18px 20px', cursor: 'pointer' }}
                onClick={() => onSelectRepo(repo)}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <FolderGit2 size={17} color="var(--accent-primary)" />
                      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                        {repo.name}
                      </h3>
                    </div>
                    <p style={{ margin: '0 0 12px 0', color: 'var(--text-secondary)', fontSize: '13.5px', lineHeight: 1.5 }}>
                      {repo.description || 'No description provided.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRepo(repo);
                    }}
                    className="btn btn-outline btn-sm"
                  >
                    Open Repo
                    <ArrowUpRight size={14} />
                  </button>
                </div>

                {latestCommit && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 11px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--bg-subtle)',
                      border: '1px solid var(--border-default)',
                      marginBottom: '12px',
                      fontSize: '12px',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <GitCommitHorizontal size={14} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
                    <span className="branch-pill" style={{ fontSize: '10.5px', padding: '0 6px' }}>
                      {latestCommit.branch_name || 'main'}
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {latestCommit.message}
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', color: 'var(--text-muted)', fontSize: '12px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', backgroundColor: langColor }} />
                    {repo.language || 'Unknown'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <GitBranch size={13} />
                    {repo.branches?.length || 1} branch{(repo.branches?.length || 1) === 1 ? '' : 'es'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <GitCommitHorizontal size={13} />
                    {repo.commits?.length || 0} commit{(repo.commits?.length || 0) === 1 ? '' : 's'}
                  </span>
                  {repo.created_at && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={12} />
                      Updated {new Date(repo.created_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
