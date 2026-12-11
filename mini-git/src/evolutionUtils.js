import { diffLines } from 'diff';

function splitContentLines(content) {
  const lines = (content || '').split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

/**
 * Transitions `prevState` to `nextContent` via Myers line diffing to compute
 * per-line cumulative churn, origin commit, and current-step diff status.
 */
function advanceLineStates(prevStates, prevContent, nextContent, commitId) {
  const parts = diffLines(prevContent || '', nextContent || '');
  const nextStates = [];
  let prevIdx = 0;
  let addedCount = 0;
  let modifiedCount = 0;
  let removedCount = 0;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const partLines = splitContentLines(part.value);

    if (!part.added && !part.removed) {
      for (const lineText of partLines) {
        const prev = prevStates[prevIdx++] || {
          churn: 1,
          bornCommitId: commitId,
          lastTouchCommitId: commitId,
        };
        nextStates.push({
          text: lineText,
          churn: prev.churn,
          bornCommitId: prev.bornCommitId,
          lastTouchCommitId: prev.lastTouchCommitId,
          status: 'unchanged',
        });
      }
    } else if (part.removed) {
      const removedSlice = [];
      for (let k = 0; k < partLines.length; k++) {
        removedSlice.push(prevStates[prevIdx++]);
      }

      const nextPart = parts[i + 1];
      if (nextPart && nextPart.added) {
        const addedLines = splitContentLines(nextPart.value);
        const paired = Math.min(removedSlice.length, addedLines.length);

        for (let j = 0; j < paired; j++) {
          const base = removedSlice[j] || { churn: 0, bornCommitId: commitId };
          nextStates.push({
            text: addedLines[j],
            churn: base.churn + 1,
            bornCommitId: base.bornCommitId,
            lastTouchCommitId: commitId,
            status: 'modified',
          });
          modifiedCount++;
        }

        for (let j = paired; j < addedLines.length; j++) {
          nextStates.push({
            text: addedLines[j],
            churn: 1,
            bornCommitId: commitId,
            lastTouchCommitId: commitId,
            status: 'added',
          });
          addedCount++;
        }

        removedCount += Math.max(0, removedSlice.length - paired);
        i++; // consumed paired added block
      } else {
        removedCount += removedSlice.length;
      }
    } else if (part.added) {
      for (const lineText of partLines) {
        nextStates.push({
          text: lineText,
          churn: 1,
          bornCommitId: commitId,
          lastTouchCommitId: commitId,
          status: 'added',
        });
        addedCount++;
      }
    }
  }

  return { nextStates, addedCount, modifiedCount, removedCount };
}

/**
 * Builds DAG-aware line-provenance and churn heatmap snapshots for each historical
 * version of a file (`versions` ordered chronologically oldest -> newest).
 */
export function buildEvolutionSnapshots(versions = []) {
  const byCommitId = new Map();
  const snapshots = [];

  for (let idx = 0; idx < versions.length; idx++) {
    const version = versions[idx];
    const parentSnap = version.parent_id ? byCommitId.get(version.parent_id) : null;
    const mergeSnap = version.merge_parent_id ? byCommitId.get(version.merge_parent_id) : null;
    const baseSnap = parentSnap || (idx > 0 && !version.parent_id ? snapshots[idx - 1] : null);

    let lineStates;
    let addedCount = 0;
    let modifiedCount = 0;
    let removedCount = 0;

    if (!baseSnap) {
      const lines = splitContentLines(version.content);
      lineStates = lines.map((text) => ({
        text,
        churn: 1,
        bornCommitId: version.commit_id,
        lastTouchCommitId: version.commit_id,
        status: 'added',
      }));
      addedCount = lines.length;
    } else if (baseSnap.version.sha256 === version.sha256) {
      lineStates = baseSnap.lines.map((l) => ({ ...l, status: 'unchanged' }));
    } else if (mergeSnap && mergeSnap.version.sha256 === version.sha256) {
      // Fast-forward merge snapshot: preserve merge source's cumulative churn while highlighting diff vs parent
      const diffCheck = advanceLineStates(
        baseSnap.lines,
        baseSnap.version.content,
        version.content,
        version.commit_id
      );
      addedCount = diffCheck.addedCount;
      modifiedCount = diffCheck.modifiedCount;
      removedCount = diffCheck.removedCount;
      lineStates = mergeSnap.lines.map((mLine, lineIdx) => ({
        ...mLine,
        status: diffCheck.nextStates[lineIdx]?.status || 'unchanged',
      }));
    } else {
      const result = advanceLineStates(
        baseSnap.lines,
        baseSnap.version.content,
        version.content,
        version.commit_id
      );
      lineStates = result.nextStates;
      addedCount = result.addedCount;
      modifiedCount = result.modifiedCount;
      removedCount = result.removedCount;
    }

    const indexedLines = lineStates.map((l, i) => ({ ...l, lineNumber: i + 1 }));
    const totalLines = indexedLines.length;
    const unchangedCount = indexedLines.filter((l) => l.status === 'unchanged').length;
    const hotspotCount = indexedLines.filter((l) => l.churn >= 2).length;
    const maxChurn = indexedLines.reduce((max, l) => Math.max(max, l.churn), 1);
    const survivalPct = totalLines > 0 ? Math.round((unchangedCount / totalLines) * 100) : 100;

    const snap = {
      version,
      lines: indexedLines,
      stats: {
        totalLines,
        addedCount,
        modifiedCount,
        removedCount,
        hotspotCount,
        maxChurn,
        survivalPct,
      },
    };

    byCommitId.set(version.commit_id, snap);
    snapshots.push(snap);
  }

  return snapshots;
}
