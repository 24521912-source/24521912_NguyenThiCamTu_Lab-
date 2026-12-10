import SwipeDeck from './features/swipe/SwipeDeck.jsx'

const demoProfiles = [
  {
    profileId: 'profile-001',
    name: 'Alex Morgan',
    age: 23,
    occupation: 'Software Developer',
    bio: 'Enjoys building apps and exploring new coffee shops.',
    interests: ['Technology', 'Coffee', 'Music'],
  },
  {
    profileId: 'profile-002',
    name: 'Jamie Parker',
    age: 22,
    occupation: 'Graphic Designer',
    bio: 'Creative, curious, and always looking for inspiration.',
    interests: ['Art', 'Design', 'Photography'],
  },
  {
    profileId: 'profile-003',
    name: 'Taylor Reed',
    age: 24,
    occupation: 'Marketing Specialist',
    bio: 'Loves discovering new places and meeting new people.',
    interests: ['Travel', 'Reading', 'Food'],
  },
]

export default function App() {
  return (
    <main className="app">
      <header className="app-header">
        <p className="eyebrow">Interactive Swipe Deck</p>
        <h1>Hen Ho Nhung Khong Yeu</h1>
        <p>Discover profiles and make your choices.</p>
      </header>

      <SwipeDeck profiles={demoProfiles} />

      <footer className="app-footer">
        Like +10 · Pass -5 · Super Like -5
      </footer>
    </main>
  )
}