export default function ProfileCard({ profile }) {
  const initials = profile.name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('')

  return (
    <article className="profile-card" aria-labelledby="profile-name">
      <div className="profile-avatar" aria-hidden="true">
        {initials}
      </div>

      <h2 id="profile-name">
        {profile.name}, {profile.age}
      </h2>

      <p className="occupation">{profile.occupation}</p>
      <p className="bio">{profile.bio}</p>

      <ul className="interests" aria-label="Interests">
        {profile.interests.map((interest) => (
          <li key={interest}>{interest}</li>
        ))}
      </ul>
    </article>
  )
}