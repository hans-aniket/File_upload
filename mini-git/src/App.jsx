import { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import {
  AlertCircle,
  FolderGit2,
  FileCode2,
  Plus,
  Settings as SettingsIcon,
  Sun,
  Moon,
  LogOut,
  Edit3,
  GitBranch,
  History,
} from 'lucide-react';
import Sidebar from './Sidebar';
import RepoList from './RepoList';
import RepoDetail from './RepoDetail';
import NewRepoForm from './NewRepoForm';
import CommandPalette from './CommandPalette';
import { AuthContext } from './AuthContext';
import Login from './Login';
import Signup from './Signup';
import Settings from './Settings';
import { API_BASE } from './api';
import { isBinaryFilename } from './fileUtils';

export default function App() {
  const { token, user, authFetch, logout } = useContext(AuthContext);
  const [showSignup, setShowSignup] = useState(false);
  const [activeRepo, setActiveRepo] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSettings, setIsSettings] = useState(false);
  const [repos, setRepos] = useState([]);
  const [loadedToken, setLoadedToken] = useState(null);
  const [appError, setAppError] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const repoActionsRef = useRef(null);

  const loadingRepos = Boolean(token) && loadedToken !== token;

  const [theme, setTheme] = useState(() => localStorage.getItem('minigit-swiss-theme') || 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('minigit-swiss-theme', theme);
  }, [theme]);

  // Global Cmd+K / Ctrl+K shortcut for the Command Palette
  useEffect(() => {
    if (!token) return;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [token]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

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

  const handleNavigateHome = useCallback(() => {
    setActiveRepo(null);
    setIsCreating(false);
    setIsSettings(false);
  }, []);

  const handleOpenCreate = useCallback(() => {
    setActiveRepo(null);
    setIsSettings(false);
    setIsCreating(true);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setActiveRepo(null);
    setIsCreating(false);
    setIsSettings(true);
  }, []);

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

  const handleCommandSelect = useCallback(
    (item) => {
      if (item.repoAction === 'openFile') repoActionsRef.current?.openFile(item.payload);
      else if (item.repoAction === 'openEvolution') repoActionsRef.current?.openEvolution(item.payload);
      else if (item.repoAction === 'switchBranch') repoActionsRef.current?.switchBranch(item.payload);
      else if (item.repoAction === 'openCommit') repoActionsRef.current?.openCommit();
      else if (item.repoAction === 'openGraph') repoActionsRef.current?.openGraph();
    },
    []
  );

  const commandItems = useMemo(() => {
    const items = [];

    if (activeRepo) {
      const latestFiles = activeRepo.commits?.[0]?.files || [];
      for (const f of latestFiles) {
        items.push({
          id: `file-${f.id}`,
          group: 'Files',
          label: f.filename,
          hint: 'Open file',
          mono: true,
          icon: FileCode2,
          repoAction: 'openFile',
          payload: f,
        });
        if (!isBinaryFilename(f.filename)) {
          items.push({
            id: `evo-${f.id}`,
            group: 'Evolution',
            label: `Evolution: ${f.filename}`,
            hint: 'Churn heatmap',
            mono: true,
            icon: History,
            repoAction: 'openEvolution',
            payload: f.filename,
          });
        }
      }

      for (const b of activeRepo.branches || []) {
        items.push({
          id: `branch-${b.name}`,
          group: 'Branches',
          label: `Switch branch: ${b.name}`,
          hint: 'Branch',
          icon: GitBranch,
          repoAction: 'switchBranch',
          payload: b.name,
        });
      }

      items.push(
        {
          id: 'repo-new-commit',
          group: 'Repo Actions',
          label: 'New Commit (In-Browser Editor)',
          hint: activeRepo.name,
          icon: Edit3,
          repoAction: 'openCommit',
        },
        {
          id: 'repo-expand-graph',
          group: 'Repo Actions',
          label: 'Expand Branch & Merge Graph',
          hint: activeRepo.name,
          icon: GitBranch,
          repoAction: 'openGraph',
        }
      );
    }

    for (const r of repos) {
      items.push({
        id: `repo-${r.id}`,
        group: 'Repositories',
        label: r.name,
        hint: `${r.commits?.length || 0} commits`,
        icon: FolderGit2,
        onSelect: () => {
          setIsCreating(false);
          setIsSettings(false);
          setActiveRepo(r);
        },
      });
    }

    items.push(
      {
        id: 'nav-repos',
        group: 'Navigation',
        label: 'Go to All Repositories',
        hint: 'Home',
        icon: FolderGit2,
        onSelect: handleNavigateHome,
      },
      {
        id: 'nav-create',
        group: 'Navigation',
        label: 'Create New Repository',
        hint: 'New',
        icon: Plus,
        onSelect: handleOpenCreate,
      },
      {
        id: 'nav-settings',
        group: 'Navigation',
        label: 'Open Settings',
        hint: 'Preferences',
        icon: SettingsIcon,
        onSelect: handleOpenSettings,
      },
      {
        id: 'nav-theme',
        group: 'Navigation',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        hint: 'Theme',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: toggleTheme,
      },
      {
        id: 'nav-logout',
        group: 'Navigation',
        label: 'Sign Out',
        hint: `@${user?.username || 'user'}`,
        icon: LogOut,
        onSelect: logout,
      }
    );

    return items;
  }, [activeRepo, repos, theme, user, handleNavigateHome, handleOpenCreate, handleOpenSettings, toggleTheme, logout]);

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
    <div className="geist-shell">
      <Sidebar
        user={user}
        activeRepo={activeRepo}
        activeView={activeView}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigateHome={handleNavigateHome}
        onCreateClick={handleOpenCreate}
        onSettingsClick={handleOpenSettings}
        onOpenCommandPalette={() => setCmdOpen(true)}
        onLogout={logout}
      />

      <main className="geist-main">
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
            onRegisterActions={(actions) => {
              repoActionsRef.current = actions;
            }}
            onAddCommit={handleAddCommit}
            onCreateBranch={handleCreateBranch}
            onMergeBranch={handleMergeBranch}
            onDeleteRepo={handleDeleteRepo}
          />
        ) : (
          <RepoList
            repos={repos}
            onSelectRepo={setActiveRepo}
            onCreateClick={handleOpenCreate}
          />
        )}
      </main>

      <CommandPalette
        isOpen={cmdOpen}
        onClose={() => setCmdOpen(false)}
        items={commandItems}
        onSelectItem={handleCommandSelect}
      />
    </div>
  );
}
