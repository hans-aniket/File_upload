import { useState, useEffect, useContext, useCallback } from 'react';
import { AlertCircle } from 'lucide-react';
import Sidebar from './Sidebar';
import RepoList from './RepoList';
import RepoDetail from './RepoDetail';
import NewRepoForm from './NewRepoForm';
import { AuthContext } from './AuthContext';
import Login from './Login';
import Signup from './Signup';
import Settings from './Settings';
import { API_BASE } from './api';

export default function App() {
  const { token, user, authFetch, logout } = useContext(AuthContext);
  const [showSignup, setShowSignup] = useState(false);
  const [activeRepo, setActiveRepo] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSettings, setIsSettings] = useState(false);
  const [repos, setRepos] = useState([]);
  const [loadedToken, setLoadedToken] = useState(null);
  const [appError, setAppError] = useState(null);

  const loadingRepos = Boolean(token) && loadedToken !== token;

  // Default to Dark precision mode for the desktop Git client look
  const [theme, setTheme] = useState(() => localStorage.getItem('minigit-theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('minigit-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const refreshRepos = useCallback(async (keepActiveRepoId = null) => {
    const res = await authFetch(`${API_BASE}/repos`);
    const updatedRepos = await res.json();
    if (!res.ok) throw new Error(updatedRepos.error || 'Failed to load repositories');
    setRepos(updatedRepos);
    if (keepActiveRepoId) {
      const updated = updatedRepos.find((r) => r.id === keepActiveRepoId) || null;
      setActiveRepo(updated);
    }
    return updatedRepos;
  }, [authFetch]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    authFetch(`${API_BASE}/repos`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load repositories');
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setRepos(data);
          setAppError(null);
          setLoadedToken(token);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAppError(err.message);
          setLoadedToken(token);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, authFetch]);

  const handleNavigateHome = () => {
    setActiveRepo(null);
    setIsCreating(false);
    setIsSettings(false);
  };

  const handleOpenCreate = () => {
    setActiveRepo(null);
    setIsSettings(false);
    setIsCreating(true);
  };

  const handleOpenSettings = () => {
    setActiveRepo(null);
    setIsCreating(false);
    setIsSettings(true);
  };

  const handleResetDemo = async () => {
    const resetRes = await authFetch(`${API_BASE}/auth/demo/reset`, { method: 'POST' });
    const resetData = await resetRes.json();
    if (!resetRes.ok) throw new Error(resetData.error || 'Failed to reset demo data');
    await refreshRepos();
    setActiveRepo(null);
  };

  const handleAddRepo = async (newRepo) => {
    try {
      setAppError(null);
      const response = await authFetch(`${API_BASE}/repos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRepo),
      });
      const savedRepo = await response.json();
      if (!response.ok) throw new Error(savedRepo.error || 'Failed to create repository');
      setRepos([savedRepo, ...repos]);
      setIsCreating(false);
      setActiveRepo(savedRepo);
    } catch (err) {
      setAppError(err.message);
    }
  };

  const handleAddCommit = async (repoId, commitMessage, { branchName = 'main', files = [], inlineFiles = [] } = {}) => {
    const commitRes = await authFetch(`${API_BASE}/commits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo_id: repoId,
        message: commitMessage,
        branch_name: branchName,
        inline_files: inlineFiles,
      }),
    });
    const savedCommit = await commitRes.json();
    if (!commitRes.ok) throw new Error(savedCommit.error || 'Failed to create commit');

    if (files.length > 0) {
      const formData = new FormData();
      formData.append('repo_id', repoId);
      for (const file of files) {
        formData.append('files', file);
      }

      const uploadRes = await authFetch(`${API_BASE}/commits/${savedCommit.id}/files`, {
        method: 'POST',
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Failed to upload files');
    }

    await refreshRepos(repoId);
  };

  const handleCreateBranch = async (repoId, name, fromBranch) => {
    const res = await authFetch(`${API_BASE}/repos/${repoId}/branches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, from_branch: fromBranch }),
    });
    const created = await res.json();
    if (!res.ok) throw new Error(created.error || 'Failed to create branch');
    await refreshRepos(repoId);
    return created;
  };

  const handleMergeBranch = async (repoId, sourceBranch, targetBranch) => {
    const res = await authFetch(`${API_BASE}/repos/${repoId}/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_branch: sourceBranch, target_branch: targetBranch }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to merge branch');
    await refreshRepos(repoId);
    return data;
  };

  const handleDeleteRepo = async (repoId) => {
    try {
      setAppError(null);
      const res = await authFetch(`${API_BASE}/repos/${repoId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete repository');
      setRepos(repos.filter((repo) => repo.id !== repoId));
      if (activeRepo && activeRepo.id === repoId) {
        handleNavigateHome();
      }
    } catch (err) {
      setAppError(err.message);
    }
  };

  if (!token) {
    return showSignup ? (
      <Signup
        onSwitchToLogin={() => setShowSignup(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    ) : (
      <Login
        onSwitchToSignup={() => setShowSignup(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const activeView = isCreating ? 'create' : isSettings ? 'settings' : 'repos';

  return (
    <div className="ide-shell">
      <Sidebar
        activeView={activeView}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigateHome={handleNavigateHome}
        onCreateClick={handleOpenCreate}
        onSettingsClick={handleOpenSettings}
        onLogout={logout}
      />
      <main className="ide-main">
        {appError && (
          <div className="banner-error">
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertCircle size={14} />
              {appError}
            </span>
          </div>
        )}
        {loadingRepos && repos.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading workspace...
          </div>
        ) : isCreating ? (
          <NewRepoForm onAddRepo={handleAddRepo} onCancel={handleNavigateHome} />
        ) : isSettings ? (
          <Settings
            repoCount={repos.length}
            onBack={handleNavigateHome}
            onResetDemo={handleResetDemo}
            onLogout={logout}
          />
        ) : activeRepo ? (
          <RepoDetail
            key={activeRepo.id}
            repo={activeRepo}
            theme={theme}
            onBack={handleNavigateHome}
            onAddCommit={handleAddCommit}
            onCreateBranch={handleCreateBranch}
            onMergeBranch={handleMergeBranch}
            onDeleteRepo={handleDeleteRepo}
          />
        ) : (
          <RepoList
            repos={repos}
            user={user}
            onSelectRepo={setActiveRepo}
            onCreateClick={handleOpenCreate}
          />
        )}
      </main>
    </div>
  );
}
