import { Page } from '../components/Page.tsx';
import { ComposerForm, SelectField, TextField } from '../evidence/ComposerForm.tsx';
import { postComposer } from '../evidence/composer.ts';
import { PetitionCard } from '../evidence/PetitionCard.tsx';
import { PostFeed } from '../evidence/PostFeed.tsx';
import { StoriesCarousel } from '../evidence/StoriesCarousel.tsx';
import { useLiveData, useLiveStatus } from '../state/LiveProvider.tsx';

export function PostComposer() {
  const { dossiers } = useLiveData();
  return (
    <ComposerForm config={postComposer}>
      <TextField name="imageAlt" label="Image description" maxLength={200} />
      <TextField name="caption" label="Caption" rows={3} maxLength={500} />
      <SelectField name="dossierId" label="Dossier (optional)">
        <option value="">No dossier</option>
        {dossiers.map(({ id, title }) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </SelectField>
    </ComposerForm>
  );
}

export function EvidencePage() {
  const { hasLoaded, error } = useLiveStatus();
  return (
    <Page title="#JusticeForHimassTanVuu" intro="A shared record of what people saw, in their own pictures and words.">
      {/* Shown together, because sections that arrive one after another move the page under the reader. */}
      {(hasLoaded || error) && (
        <>
          <StoriesCarousel />
          <div className="columns">
            <PostFeed title="Latest evidence" emptyText="No posts yet. Sign in and publish the first one." />
            <div className="stack">
              <PetitionCard />
              <PostComposer />
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
