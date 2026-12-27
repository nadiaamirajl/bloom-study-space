// Decide without silently overwriting unsynced work from either device.
// A local revision is the server revision from which the user's edits started.
export function decideWorkspace({cached,meta,remote}) {
  const hasRemote=remote.workspace!==null;
  if (!cached) return hasRemote?'load-remote':'new-workspace';
  if (!hasRemote) return Number.isInteger(meta?.revision)&&meta.revision>0?'conflict':'save-local';
  if (meta && meta.dirty===false && Number.isInteger(meta.revision)) return 'load-remote';
  if (meta && meta.dirty===true && meta.revision===remote.revision) return 'save-local';
  return 'conflict';
}
