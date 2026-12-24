import { useState } from 'react';
import OpponentSelect from './components/OpponentSelect';
import { REGULARS } from './data/regulars';
import type { RegularOpponent } from './data/regulars';

export default function App() {
  const [seatedOpponent, setSeatedOpponent] = useState<RegularOpponent | null>(null);

  if (seatedOpponent) {
    return (
      <main className="board-placeholder" aria-label="Bàn cờ trống">
        <div className="board-placeholder-inner">
          <div className="board-placeholder-frame" aria-hidden="true" />
          <p className="board-placeholder-title">
            {seatedOpponent.displayName} &middot; {seatedOpponent.displayRating}
          </p>
          <p className="board-placeholder-note">Bàn cờ trống (placeholder)</p>
          <button
            type="button"
            className="sit-down-button"
            onClick={() => setSeatedOpponent(null)}
          >
            Quay lại
          </button>
        </div>
      </main>
    );
  }

  return <OpponentSelect opponents={REGULARS} onSitDown={setSeatedOpponent} />;
}
