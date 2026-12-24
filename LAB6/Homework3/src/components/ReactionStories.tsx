import type { TeamResult } from '../domain/matches.ts';
import type { ReactionStory } from '../domain/schemas.ts';
import { formatDate, formatDateTime } from '../lib/format.ts';
import { describeResult } from './RecentMatches.tsx';

interface ReactionStoriesProps {
  stories: readonly ReactionStory[];
  /** Newest first. Stories about any other match are not shown. */
  results: readonly TeamResult[];
}

export function ReactionStories({ stories, results }: ReactionStoriesProps) {
  const groups = results
    .map((result) => ({
      result,
      stories: stories
        .filter((story) => story.matchId === result.matchId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || (a.id < b.id ? 1 : -1)),
    }))
    .filter((group) => group.stories.length > 0);

  return (
    <section className="panel" aria-labelledby="stories-heading">
      <h2 id="stories-heading">Fan reactions</h2>
      {groups.length === 0 ? (
        <p>No fan reactions to a completed match yet.</p>
      ) : (
        groups.map(({ result, stories: matchStories }) => (
          <article key={result.matchId} className="story-group">
            <h3>{describeResult(result)}</h3>
            <p className="muted">{formatDate(result.kickoffAt)}</p>
            <ul>
              {matchStories.map((story) => (
                <li key={story.id}>
                  <blockquote>{story.text}</blockquote>
                  <p className="muted">
                    {story.authorLabel}, <time dateTime={story.createdAt}>{formatDateTime(story.createdAt)}</time>
                    {story.isSample && <span className="tag">Sample story</span>}
                  </p>
                </li>
              ))}
            </ul>
          </article>
        ))
      )}
    </section>
  );
}
