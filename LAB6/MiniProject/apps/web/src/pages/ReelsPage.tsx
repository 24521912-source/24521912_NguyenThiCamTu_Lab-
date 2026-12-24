import { Page } from '../components/Page.tsx';
import { ComposerForm, TextField } from '../evidence/ComposerForm.tsx';
import { reelComposer } from '../evidence/composer.ts';
import { ReelPlayer } from '../evidence/ReelPlayer.tsx';
import { useLiveData, useLiveStatus } from '../state/LiveProvider.tsx';

export function ReelsPage() {
  const { reels } = useLiveData();
  const { hasLoaded, error } = useLiveStatus();

  return (
    <Page title="Handcam reels" intro="Short point-of-view clips. Publish only video that you recorded or may share.">
      {(hasLoaded || error) && (
        <div className="columns">
          <div className="stack">
            {hasLoaded && reels.length === 0 && <p>No reels yet. Sign in and publish the first one.</p>}
            {reels.map((reel) => (
              <ReelPlayer key={reel.id} reel={reel} />
            ))}
          </div>
          <div className="stack">
            <ComposerForm config={reelComposer}>
              <TextField name="title" label="Title" maxLength={100} />
              <TextField name="description" label="What the clip shows" rows={3} maxLength={500} />
            </ComposerForm>
          </div>
        </div>
      )}
    </Page>
  );
}
