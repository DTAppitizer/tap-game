// Browser version. Web pages can't write to the photo library directly, so this opens the
// share sheet where the phone supports sharing files (on iPhone it has "Save Video", which
// puts it in Photos), and otherwise downloads the file.

const files = new Map<string, File>();

// Called by the web recorder so the file is ready before the player taps Save: the share
// sheet only opens straight from a tap, with no waiting in between.
export function rememberVideoFile(uri: string, blob: Blob) {
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
  files.set(uri, new File([blob], `tap-game-session-${stamp}.${ext}`, { type: blob.type || `video/${ext}` }));
}

export async function saveVideo(uri: string): Promise<string | null> {
  const file = files.get(uri);
  if (!file) throw new Error('The video isn’t available any more.');

  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return null;
    } catch (error) {
      // The player closed the share sheet.
      if (error instanceof DOMException && error.name === 'AbortError') return null;
      // Otherwise fall through to a download.
    }
  }

  const link = document.createElement('a');
  link.href = uri;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return 'The video was downloaded. On a phone, open it from your downloads to save it to your photos.';
}
