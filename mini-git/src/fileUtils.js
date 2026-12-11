import { zipSync } from 'fflate';

export const BINARY_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'zip', 'tar', 'gz', 'rar', '7z', 'exe', 'bin', 'mp3', 'mp4',
]);

export function isBinaryFilename(filename = '') {
  const ext = filename.split('.').pop().toLowerCase();
  return BINARY_EXTS.has(ext);
}

/**
 * Converts a flat list of commit files (`{ id, filename }`) into a sorted folder/file tree.
 * Folders appear before files, both sorted alphabetically.
 */
export function buildFileTree(files = []) {
  const root = { name: '', path: '', type: 'folder', children: new Map() };

  for (const file of files) {
    const cleanPath = (file.filename || '')
      .replace(/\\/g, '/')
      .replace(/^\/+/, '');
    if (!cleanPath) continue;

    const parts = cleanPath.split('/').filter(Boolean);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isFile = i === parts.length - 1;
      const nodePath = parts.slice(0, i + 1).join('/');

      if (isFile) {
        current.children.set(`file:${nodePath}`, {
          name: part,
          path: nodePath,
          type: 'file',
          file,
        });
      } else {
        const key = `dir:${nodePath}`;
        if (!current.children.has(key)) {
          current.children.set(key, {
            name: part,
            path: nodePath,
            type: 'folder',
            children: new Map(),
          });
        }
        current = current.children.get(key);
      }
    }
  }

  function toSortedArray(node) {
    const items = Array.from(node.children.values()).map((child) =>
      child.type === 'folder'
        ? { ...child, children: toSortedArray(child) }
        : child
    );
    items.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return items;
  }

  return toSortedArray(root);
}

/**
 * Fetches every file in a commit snapshot and triggers a client-side .zip download.
 */
export async function downloadCommitAsZip({ files, repoName, label, authFetch, apiBase }) {
  if (!files || files.length === 0) {
    throw new Error('This commit has no files to download.');
  }

  const entries = {};
  await Promise.all(
    files.map(async (f) => {
      const res = await authFetch(`${apiBase}/files/${f.id}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch ${f.filename}`);
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      const cleanPath = (f.filename || `file-${f.id}`)
        .replace(/\\/g, '/')
        .replace(/^\/+/, '');
      entries[cleanPath] = bytes;
    })
  );

  const zipped = zipSync(entries, { level: 6 });
  const blob = new Blob([zipped], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);

  const safeRepo = (repoName || 'repo').replace(/[^a-zA-Z0-9._-]+/g, '-');
  const safeLabel = (label || 'snapshot').replace(/[^a-zA-Z0-9._-]+/g, '-');

  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeRepo}-${safeLabel}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
