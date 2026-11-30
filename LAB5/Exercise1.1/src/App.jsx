import ReelFeed from './components/ReelFeed'
import { reels } from './data/reels'

function App() {
  return (
    <main className="app">
      <ReelFeed reels={reels} />
    </main>
  )
}

export default App