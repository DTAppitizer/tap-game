import { useState } from 'react';
import { Platform } from 'react-native';

import { saveVideo } from '../utils/save-video';
import { showMessage } from '../utils/show-message';
import Button from './button';

type Props = {
  uri: string;
};

// On a phone app it saves straight to Photos; in a browser it opens the share sheet
// (which can save to Photos) or downloads the file.
export default function SaveVideoButton({ uri }: Props) {
  const [saving, setSaving] = useState(false);
  const label = Platform.OS === 'web' ? 'Save video' : 'Save to Photos';

  async function save() {
    setSaving(true);
    try {
      const message = await saveVideo(uri);
      if (message) showMessage('Video', message);
    } catch (error) {
      showMessage('Couldn’t save the video', error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  return <Button label={saving ? 'Saving…' : label} variant="secondary" disabled={saving} onPress={save} />;
}
