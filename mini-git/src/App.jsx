import { useState, useEffect, useContext } from 'react';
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
  const { token, authFetch, logout } = useContext(AuthContext);
  const [showSignup, setShowSignup] = useState(false);
  const [activeRepo, setActiveRepo] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSettings, setIsSettings] = useState(false);
  const [repos, setRepos] = useState([]);

  useEffect(() => {
    if (token) {
      authFetch(`${API_BASE}/repos`)
        .then(res => res.json())
        .then(data => setRepos(data))
        .catch(err => console.error(err));
    }
  }, [token]);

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

    const reposRes = await authFetch(`${API_BASE}/repos`);
    const updatedRepos = await reposRes.json();
    setRepos(updatedRepos);
    setActiveRepo(null);
  };

  const handleAddRepo = async (newRepo) => {
    try {
      const response = await authFetch(`${API_BASE}/repos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRepo)
      });
      const savedRepo = await response.json();
      setRepos([savedRepo, ...repos]);
      setIsCreating(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddCommit = async (repoId, commitMessage, selectedFile) => {
    try {
      const commitRes = await authFetch(`${API_BASE}/commits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo_id: repoId, message: commitMessage })
      });
      const savedCommit = await commitRes.json();

      if (selectedFile) {
        const formData = new FormData();
        formData.append('repo_id', repoId);
        formData.append('file', selectedFile);

        await authFetch(`${API_BASE}/commits/${savedCommit.id}/files`, {
          method: 'POST',
          body: formData
        });
      }

      const reposRes = await authFetch(`${API_BASE}/repos`);
      const updatedRepos = await reposRes.json();
      
      setRepos(updatedRepos);
      if (activeRepo) {
        const updatedActiveRepo = updatedRepos.find(r => r.id === activeRepo.id);
        setActiveRepo(updatedActiveRepo);
      }
      
    } catch (err) {
      console.error(err);
    }
  };


  const handleDeleteRepo = async (repoId) => {
    try {
      await authFetch(`${API_BASE}/repos/${repoId}`, { method: 'DELETE' });
      setRepos(repos.filter(repo => repo.id !== repoId));
      
      if (activeRepo && activeRepo.id === repoId) {
        handleNavigateHome();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!token) {
    return showSignup ? (
      <Signup onSwitchToLogin={() => setShowSignup(false)} />
    ) : (
      <Login onSwitchToSignup={() => setShowSignup(true)} />
    );
  }

  return (
    <div className="app-container">
      <Sidebar 
        activeView={isSettings ? 'settings' : 'repos'}
        onNavigateHome={handleNavigateHome} 
        onCreateClick={handleOpenCreate} 
        onSettingsClick={handleOpenSettings}
        onLogout={logout}
      />
      <main className="workspace">
        <div className="workspace-content">
          {isCreating ? (
            <NewRepoForm onAddRepo={handleAddRepo} onCancel={handleNavigateHome} />
          ) : isSettings ? (
            <Settings repoCount={repos.length} onResetDemo={handleResetDemo} onLogout={logout} />
          ) : activeRepo ? (
            <RepoDetail repo={activeRepo} onAddCommit={handleAddCommit} onDeleteRepo={handleDeleteRepo} />
          ) : (
            <RepoList repos={repos} onSelectRepo={setActiveRepo} />
          )}
        </div>
      </main>
    </div>
  );
}