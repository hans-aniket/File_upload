import { useState } from 'react';
import { FolderPlus, ArrowLeft } from 'lucide-react';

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
      await onAddRepo({
        name,
        description,
        language,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fade-in" style={{ maxWidth: '620px' }}>
      <div style={{ marginBottom: '16px' }}>
        <button type="button" onClick={onCancel} className="btn btn-outline btn-sm">
          <ArrowLeft size={14} />
          Back to Repositories
        </button>
      </div>

      <div className="gh-card">
        <div className="gh-card-header" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <FolderPlus size={18} color="var(--accent-primary)" />
          <h2 style={{ margin: 0, fontSize: '18px' }}>Create a New Repository</h2>
        </div>

        <div className="gh-card-body">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label className="text-small text-muted" style={{ display: 'block', marginBottom: '6px', fontWeight: 600 }}>
                Repository Name
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., distributed-kv-store"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-small text-muted" style={{ display: 'block', marginBottom: '6px', fontWeight: 600 }}>
                Description
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="Short summary of what this project does"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-small text-muted" style={{ display: 'block', marginBottom: '6px', fontWeight: 600 }}>
                Primary Language
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                {PRESET_LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`btn btn-sm ${language === lang ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="form-control"
                placeholder="Or enter any language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', paddingTop: '6px' }}>
              <button type="submit" disabled={submitting} className="btn btn-primary">
                <FolderPlus size={15} />
                {submitting ? 'Creating...' : 'Create Repository'}
              </button>
              <button type="button" onClick={onCancel} className="btn btn-outline">
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
