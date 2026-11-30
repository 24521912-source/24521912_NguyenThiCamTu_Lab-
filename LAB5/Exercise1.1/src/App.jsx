import ReelFeed from './components/ReelFeed'
import { reels } from './data/reels'

function App() {
  return (
    <main>
      <ReelFeed reels={reels} />
    </main>
  )
}

export default App