import { useState, useContext } from 'react';
import { AuthContext } from './AuthContext';
import DiffViewer from './DiffViewer';
import CommitGraph from './CommitGraph';
import { API_BASE } from './api';

export default function RepoDetail({ repo, onAddCommit, onDeleteRepo }) {
  const [message, setMessage] = useState('');
  const [file, setFile] = useState(null);
  const [viewingFile, setViewingFile] = useState(null);
  const [selectedCommits, setSelectedCommits] = useState([]);
  const [compareCommits, setCompareCommits] = useState(null);
  const { authFetch } = useContext(AuthContext);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (message.trim()) {
      onAddCommit(repo.id, message, file);
      setMessage('');
      setFile(null);
      e.target.reset();
    }
  };

  const handleViewFile = async (commitId, fileId, filename) => {
    const extension = filename.split('.').pop().toLowerCase();
    const fileUrl = `${API_BASE}/files/${fileId}`;

    const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
    const pdfExts = ['pdf'];

    try {
      const res = await authFetch(fileUrl);
      if (imageExts.includes(extension) || pdfExts.includes(extension)) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        setViewingFile({ commitId, fileId, type: imageExts.includes(extension) ? 'image' : 'pdf', filename, url: objUrl });
      } else {
        const text = await res.text();
        setViewingFile({ commitId, fileId, type: 'text', filename, content: text });
      }
    } catch (err) {
      console.error("Error fetching file:", err);
    }
  };

  const handleDownloadFile = async (e, fileId, filename) => {
    e.preventDefault();
    try {
      const res = await authFetch(`${API_BASE}/files/${fileId}?action=download`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error downloading file:", err);
    }
  };

  const handleSelectCommit = (id) => {
    if (selectedCommits.includes(id)) {
      setSelectedCommits(selectedCommits.filter(c => c !== id));
    } else {
      if (selectedCommits.length < 2) {
        setSelectedCommits([...selectedCommits, id]);
      }
    }
  };

  const handleCompareClick = () => {
    if (selectedCommits.length === 2) {
      const idx0 = repo.commits.findIndex(c => c.id === selectedCommits[0]);
      const idx1 = repo.commits.findIndex(c => c.id === selectedCommits[1]);
      if (idx0 > idx1) {
        setCompareCommits({ base: selectedCommits[0], target: selectedCommits[1] });
      } else {
        setCompareCommits({ base: selectedCommits[1], target: selectedCommits[0] });
      }
    }
  };

  return (
    <div className="repo-detail fade-in">
      {/* Header Section */}
      <div className="gh-card" style={{ marginBottom: '24px' }}>
        <div className="gh-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#0969da', margin: 0 }}>{repo.name}</h2>
            <span className="badge">{repo.language || 'Unknown'}</span>
          </div>
          <button onClick={() => onDeleteRepo(repo.id)} className="btn btn-danger">Delete Repo</button>
        </div>
        <div className="gh-card-body">
          <p style={{ margin: 0, color: 'var(--gh-text-secondary)', fontSize: '16px' }}>{repo.description || 'No description provided.'}</p>
        </div>
      </div>
      
      {/* New Commit Section */}
      <div className="gh-card" style={{ marginBottom: '24px' }}>
        <div className="gh-card-header">
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>Create a new commit</h3>
        </div>
        <div className="gh-card-body" style={{ backgroundColor: '#f6f8fa', borderBottomLeftRadius: '6px', borderBottomRightRadius: '6px' }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <input 
              type="text" 
              value={message} 
              onChange={(e) => setMessage(e.target.value)} 
              placeholder="Commit message..." 
              className="form-control"
              style={{ flex: 1 }}
              required 
            />
            <input 
              type="file" 
              onChange={(e) => setFile(e.target.files[0])} 
              className="form-control"
              style={{ width: 'auto', padding: '3px 8px' }}
            />
            <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>Commit Code</button>
          </form>
        </div>
      </div>

      {/* Commit History Section */}
      <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px', borderBottom: '1px solid var(--gh-border)', paddingBottom: '8px' }}>Commit History</h3>
      
      <div style={{ marginBottom: '32px' }}>
        {repo.commits && repo.commits.length > 0 ? (
          <div className="commit-timeline">
            {repo.commits.map(commit => (
              <div key={commit.id} className="commit-entry">
                <div className="commit-avatar">C</div>
                <div className="gh-card">
                  <div className="gh-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <input 
                        type="checkbox"
                        checked={selectedCommits.includes(commit.id)}
                        onChange={() => handleSelectCommit(commit.id)}
                        disabled={!selectedCommits.includes(commit.id) && selectedCommits.length >= 2}
                        style={{ cursor: 'pointer' }}
                      />
                      <strong style={{ fontSize: '14px', color: 'var(--gh-text-primary)' }}>{commit.message}</strong>
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--gh-text-secondary)' }}>
                      Committed on {new Date(commit.created_at).toLocaleString()}
                    </span>
                  </div>
                  
                  {commit.files && commit.files.length > 0 && (
                    <div className="gh-card-body" style={{ padding: '0' }}>
                      <div className="file-list" style={{ border: 'none', borderRadius: 0 }}>
                        {commit.files.map(f => (
                          <div key={f.id} style={{ display: 'flex', flexDirection: 'column', borderBottom: '1px solid var(--gh-border)' }}>
                            <div className="file-list-item" style={{ borderBottom: 'none' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--gh-text-primary)' }}>
                                <span style={{ opacity: 0.5, fontFamily: 'monospace' }}>{'</>'}</span> {f.filename}
                              </div>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button 
                                  onClick={() => {
                                    if (viewingFile && viewingFile.fileId === f.id && viewingFile.commitId === commit.id) {
                                      setViewingFile(null);
                                    } else {
                                      handleViewFile(commit.id, f.id, f.filename);
                                    }
                                  }}
                                  className="btn btn-outline"
                                  style={{ padding: '3px 12px', fontSize: '12px' }}
                                >
                                  {viewingFile && viewingFile.fileId === f.id && viewingFile.commitId === commit.id ? 'Close' : 'View'}
                                </button>
                                <a 
                                  href="#"
                                  onClick={(e) => handleDownloadFile(e, f.id, f.filename)}
                                  className="btn btn-outline"
                                  style={{ padding: '3px 12px', fontSize: '12px', textDecoration: 'none' }}
                                >
                                  Download
                                </a>
                              </div>
                            </div>
                            
                            {viewingFile && viewingFile.fileId === f.id && viewingFile.commitId === commit.id && (
                              <div style={{ padding: '16px', borderTop: '1px solid var(--gh-border)', backgroundColor: viewingFile.type === 'text' ? '#f6f8fa' : '#fff' }}>
                                {viewingFile.type === 'image' && (
                                  <div style={{ textAlign: 'center' }}>
                                    <img src={viewingFile.url} alt={viewingFile.filename} style={{ maxWidth: '100%', maxHeight: '400px' }} />
                                  </div>
                                )}

                                {viewingFile.type === 'pdf' && (
                                  <iframe src={viewingFile.url} title="PDF Viewer" style={{ width: '100%', height: '500px', border: 'none', display: 'block' }} />
                                )}

                                {viewingFile.type === 'text' && (
                                  <pre style={{ margin: 0, overflowX: 'auto', fontSize: '13px', fontFamily: 'ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, Liberation Mono, monospace', lineHeight: '1.5' }}>
                                    <code>{viewingFile.content}</code>
                                  </pre>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="gh-card" style={{ padding: '32px', textAlign: 'center', color: 'var(--gh-text-secondary)' }}>
            No commits yet.
          </div>
        )}
        
        {repo.commits && repo.commits.length >= 2 && (
          <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-start' }}>
            <button 
              onClick={handleCompareClick} 
              disabled={selectedCommits.length !== 2}
              className="btn btn-primary"
              style={{ opacity: selectedCommits.length === 2 ? 1 : 0.5 }}
            >
              Compare Selected ({selectedCommits.length}/2)
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '24px', marginBottom: '32px' }}>
        <div className="gh-card" style={{ flex: 1 }}>
          <div className="gh-card-header">
            <h3 style={{ margin: 0, fontSize: '16px' }}>Commit Graph</h3>
          </div>
          <div className="gh-card-body" style={{ overflowX: 'auto' }}>
            <CommitGraph commits={repo.commits} />
          </div>
        </div>
      </div>

      <div className="gh-card" style={{ marginBottom: '32px' }}>
        <div className="gh-card-header">
          <h3 style={{ margin: 0, fontSize: '16px' }}>Compare Commits</h3>
        </div>
        <div className="gh-card-body">
          {compareCommits ? (
            <DiffViewer commitA={compareCommits.base} commitB={compareCommits.target} />
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--gh-text-secondary)' }}>
              Select exactly two commits from the history above and click "Compare Selected" to view differences.
            </div>
          )}
        </div>
      </div>


    </div>
  );
}