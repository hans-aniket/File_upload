import { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';

const PRESET_LANGUAGES = ['JavaScript', 'TypeScript', 'Python', 'Go', 'Rust', 'C++', 'Java'];

export default function NewRepoForm({ onAddRepo, onCancel }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('JavaScript');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await onAddRepo({ name, description, language });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pane-scroll">
      <div className="geist-container" style={{ maxWidth: '620px' }}>
        <div style={{ marginBottom: '16px' }}>
          <button type="button" onClick={onCancel} className="btn btn-ghost" style={{ paddingLeft: 0 }}>
            <ArrowLeft size={13} />
            Back to Repositories
          </button>
        </div>

        <h1 style={{ margin: '0 0 6px 0', fontSize: '20px', fontWeight: 600 }}>Create Repository</h1>
        <p style={{ margin: '0 0 22px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Initialize a new repository with a default <code>main</code> branch.
        </p>

        <form onSubmit={handleSubmit} className="geist-list" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="mono" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Repository Name
            </label>
            <input
              type="text"
              className="input mono"
              placeholder="e.g., distributed-kv-store"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mono" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Description
            </label>
            <input
              type="text"
              className="input"
              placeholder="Concise summary of the repository"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mono" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Language
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
              {PRESET_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`btn ${language === lang ? 'btn-primary' : ''}`}
                >
                  {lang}
                </button>
              ))}
            </div>
            <input
              type="text"
              className="input mono"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-hairline)' }}>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-lg">
              <Plus size={14} />
              {submitting ? 'Creating...' : 'Create Repository'}
            </button>
            <button type="button" onClick={onCancel} className="btn btn-lg">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
