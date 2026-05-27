import { useState } from 'react';

export default function NewRepoForm({ onAddRepo, onCancel }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const newRepo = {
      id: Date.now(),
      name,
      description,
      language
    };
    onAddRepo(newRepo);
  };

  return (
    <div>
      <h2>Create a New Repository</h2>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px', maxWidth: '400px' }}>
        <input
          type="text"
          placeholder="Repository Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
        />
        <input
          type="text"
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
        />
        <input
          type="text"
          placeholder="Language (e.g., Python, C++)"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          required
          style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
        />
        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="submit" style={{ padding: '8px 15px', cursor: 'pointer', backgroundColor: '#1f2937', color: 'white', border: 'none', borderRadius: '4px' }}>Create</button>
          <button type="button" onClick={onCancel} style={{ padding: '8px 15px', cursor: 'pointer', backgroundColor: '#f3f4f6', border: '1px solid #ccc', borderRadius: '4px' }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}