import { useEffect, useRef, useState } from 'react';

const API = '/api';

function getBallLabel(ball) {
  if (ball.isWicket) return 'W';
  return ball.runs + (ball.extras || 0);
}

function getBallStyle(ball) {
  if (ball.isWicket) return 'bg-red-500/20 text-red-400 border-red-500/30';
  if (ball.runs === 6) return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
  if (ball.runs === 4) return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
  return 'bg-white/5 text-gray-300 border-white/10';
}

function TeamBadge({ name }) {
  return (
    <div className="grid h-16 w-16 place-items-center rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/30 to-purple-600/20 text-2xl font-black text-white shadow-lg shadow-indigo-950/30">
      {name?.slice(0, 3).toUpperCase()}
    </div>
  );
}

function App() {
  const [matches, setMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [connection, setConnection] = useState('connecting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [switchingMatch, setSwitchingMatch] = useState(false);

  const lastSeqRef = useRef(0);

  // Fetch matches
  useEffect(() => {
    async function fetchMatches() {
      try {
        const response = await fetch(`${API}/matches`);
        if (!response.ok) throw new Error('Unable to load matches');

        const data = await response.json();
        setMatches(data);

        const liveMatch = data.find((match) => match.status === 'live');
        setSelectedMatch(liveMatch || data[0] || null);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchMatches();
  }, []);

  // Fetch ball history and establish WebSocket connection
  useEffect(() => {
    if (!selectedMatch) return;

    let cancelled = false;
    let socket;
    let reconnectTimer;
    let reconnectDelay = 1000;

    lastSeqRef.current = 0;
    setBalls([]);
    setConnection('connecting');

    async function initialize() {
      try {
        const response = await fetch(
          `${API}/matches/${selectedMatch._id}/balls?since=0`
        );

        if (!response.ok) throw new Error('Unable to load ball history');

        const history = await response.json();
        if (cancelled) return;

        setBalls(history);
        lastSeqRef.current = history.reduce(
          (latest, ball) => Math.max(latest, ball.seq),
          0
        );

        connect();
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    function connect() {
      if (cancelled) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

      socket = new WebSocket(
        `${protocol}//${window.location.host}/ws?matchId=${selectedMatch._id}&since=${lastSeqRef.current}`
      );

      socket.onopen = () => {
        setConnection('connected');
        reconnectDelay = 1000;
      };

      socket.onclose = () => {
        setConnection('disconnected');

        if (!cancelled) {
          reconnectTimer = setTimeout(connect, reconnectDelay);
          reconnectDelay = Math.min(reconnectDelay * 2, 10000);
        }
      };

      socket.onerror = () => socket.close();

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.type === 'new_ball') {
          const ball = data.ball;

          lastSeqRef.current = Math.max(lastSeqRef.current, ball.seq);

          setBalls((previous) => {
            const existing = previous.find((item) => item.seq === ball.seq);

            if (existing) {
              return previous.map((item) =>
                item.seq === ball.seq
                  ? { ...item, ...ball }
                  : item
              );
            }

            return [...previous, ball].sort(
              (a, b) => a.seq - b.seq
            );
          });

          if (data.scoreboard) {
            setSelectedMatch((previous) =>
              previous
                ? {
                    ...previous,
                    score: data.scoreboard.score,
                    wickets: data.scoreboard.wickets,
                    currentOver: data.scoreboard.currentOver,
                    currentBall: data.scoreboard.currentBall,
                  }
                : previous
            );
          }
        }

        if (data.type === 'commentary_update') {
          setBalls((previous) =>
            previous.map((ball) =>
              ball.seq === data.seq
                ? { ...ball, commentary: data.commentary }
                : ball
            )
          );
        }
      };
    }

    initialize();

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [selectedMatch?._id]);

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0c0d13] text-white">
        Loading Krikbuzz Live...
      </main>
    );
  }

  if (error && !selectedMatch) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0c0d13] text-white">
        {error}
      </main>
    );
  }

  if (!selectedMatch) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0c0d13] text-white">
        No matches available. Please seed a match first.
      </main>
    );
  }

  const currentOverNumber =
    selectedMatch.currentBall > 0
      ? selectedMatch.currentOver
      : Math.max(0, selectedMatch.currentOver - 1);

  const currentOverBalls = balls.filter(
    (ball) =>
      ball.innings === selectedMatch.currentInnings &&
      ball.over === currentOverNumber
  );

  const recentBalls = [...balls].reverse();

  const commentaryBalls =
    selectedMatch.status === 'completed'
      ? recentBalls.filter((ball) => ball.commentary?.trim())
      : recentBalls;

  const visibleBalls = showHistory
    ? commentaryBalls
    : commentaryBalls.slice(0, 8);

    return (
    <main className="min-h-screen bg-[#090b12] text-white">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090b12]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-3 sm:px-8">
          <div>
            <h1 className="text-2xl font-black tracking-tight">
              KRIK<span className="text-indigo-400">BUZZ</span>
            </h1>
            <p className="text-[9px] font-bold tracking-[0.3em] text-gray-500">
              THE LIVE CRICKET EXPERIENCE
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2">
            <span className={`live-dot h-2 w-2 rounded-full ${
              connection === 'connected' ? 'bg-emerald-400' : 'bg-red-400'
            }`} />
            <span className="text-xs font-medium text-gray-300">
              {connection === 'connected' ? 'LIVE CONNECTED' : 'RECONNECTING'}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-8">

        {/* Page heading */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-black tracking-[0.25em] text-indigo-400">
              MATCH CENTRE
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              The game is on.
            </h2>
          </div>

          <select
            value={selectedMatch._id}
            onChange={async (event) => {
              const matchId = event.target.value;
              try {
                setSwitchingMatch(true);
                const response = await fetch(`${API}/matches/${matchId}`);
                if (!response.ok) throw new Error('Unable to fetch match details');

                const latestMatch = await response.json();
                setSelectedMatch(latestMatch);
                setShowHistory(false);
              } catch (err) {
                setError(err.message);
              } finally {
                setSwitchingMatch(false);
              }
            }}
            className="rounded-xl border border-white/10 bg-[#171a26] px-4 py-3 text-sm font-semibold text-white outline-none focus:border-indigo-400"
          >
            {matches.map((match) => (
              <option key={match._id} value={match._id}>
                {match.teamA} vs {match.teamB}
              </option>
            ))}
          </select>
        </div>

        {switchingMatch && (
          <div className="rounded-xl bg-indigo-500/10 p-3 text-center text-sm text-indigo-300">
            Updating match...
          </div>
        )}

        {/* MATCH HERO */}
        <section
          className="relative isolate overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-black/40"
          style={{
            backgroundImage: `
              linear-gradient(90deg, rgba(8,10,20,.94), rgba(12,14,29,.78), rgba(8,10,20,.94)),
              linear-gradient(0deg, rgba(8,10,20,.9), transparent),
              url('https://images.unsplash.com/photo-1750716413381-1c9a0d94db84?auto=format&fit=crop&w=2400&q=85')
            `,
            backgroundSize: 'cover',
            backgroundPosition: 'center 45%',
          }}
        >
          <div className="absolute inset-0 -z-10 bg-indigo-950/20" />

          <div className="relative p-5 sm:p-8 lg:p-10">

            {/* Match status */}
            <div className="flex items-center justify-between">
              <span className={`rounded-full border px-4 py-2 text-[10px] font-black tracking-widest ${
                selectedMatch.status === 'live'
                  ? 'border-red-400/30 bg-red-500/15 text-red-300'
                  : 'border-white/20 bg-white/10 text-gray-300'
              }`}>
                {selectedMatch.status === 'live' ? '● LIVE MATCH' : selectedMatch.status.toUpperCase()}
              </span>

              <span className="text-xs font-semibold tracking-wider text-gray-300">
                T20 · {selectedMatch.totalOvers} OVERS
              </span>
            </div>

            {/* Teams and score */}
            <div className="mx-auto mt-10 grid max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 sm:mt-12 sm:gap-10">

              <div className="flex flex-col items-center gap-3">
                <div className="grid h-16 w-16 place-items-center rounded-2xl border border-blue-300/30 bg-gradient-to-br from-blue-500/40 to-indigo-800/60 text-xl font-black shadow-xl shadow-blue-950/40 sm:h-24 sm:w-24 sm:text-3xl">
                  {selectedMatch.teamA?.slice(0, 3).toUpperCase()}
                </div>
                <h3 className="text-center text-sm font-bold sm:text-xl">
                  {selectedMatch.teamA}
                </h3>
              </div>

              <div className="text-center">
                <p className="text-[10px] font-black tracking-[0.3em] text-gray-400">
                  VS
                </p>
                <div className="my-3 h-px w-8 bg-white/30 sm:w-14" />
                <p className="text-[9px] font-bold tracking-widest text-gray-400">
                  INNINGS
                </p>
                <p className="mt-1 text-lg font-black text-indigo-300">
                  {selectedMatch.currentInnings}
                </p>
              </div>

              <div className="flex flex-col items-center gap-3">
                <div className="grid h-16 w-16 place-items-center rounded-2xl border border-yellow-300/30 bg-gradient-to-br from-yellow-500/30 to-orange-800/50 text-xl font-black shadow-xl shadow-orange-950/40 sm:h-24 sm:w-24 sm:text-3xl">
                  {selectedMatch.teamB?.slice(0, 3).toUpperCase()}
                </div>
                <h3 className="text-center text-sm font-bold sm:text-xl">
                  {selectedMatch.teamB}
                </h3>
              </div>
            </div>

            {/* Score */}
            <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-white/15 bg-[#090b12]/75 px-4 py-5 text-center shadow-2xl backdrop-blur-md sm:mt-10 sm:px-8 sm:py-6">
              <p className="text-[10px] font-black tracking-[0.3em] text-indigo-300">
                CURRENT SCORE
              </p>

              <p className="mt-1 text-6xl font-black tracking-tighter sm:text-8xl">
                {selectedMatch.score}
                <span className="mx-1 text-4xl text-gray-500 sm:text-6xl">/</span>
                {selectedMatch.wickets}
              </p>

              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <span className="rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold text-gray-200">
                  OVERS {selectedMatch.currentOver}.{selectedMatch.currentBall}
                </span>
                <span className="rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold text-gray-200">
                  {selectedMatch.totalOvers} OVERS
                </span>
              </div>
            </div>

          </div>
        </section>

        {/* LIVE INFORMATION */}
        <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">

          {/* Current Over */}
          <section className="rounded-2xl border border-white/10 bg-[#141722] p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black tracking-[0.25em] text-indigo-400">
                  LIVE TRACKER
                </p>
                <h3 className="mt-1 text-xl font-bold">Current Over</h3>
              </div>

              <span className="rounded-full bg-indigo-500/15 px-3 py-2 text-xs font-bold text-indigo-300">
                OVER {currentOverNumber + 1}
              </span>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              {currentOverBalls.length > 0 ? (
                currentOverBalls.map((ball) => (
                  <div
                    key={ball._id}
                    className={`grid h-12 w-12 place-items-center rounded-full border text-sm font-black ${getBallStyle(ball)}`}
                    title={`${ball.runs + (ball.extras || 0)} runs`}
                  >
                    {getBallLabel(ball)}
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500">
                  Waiting for the next delivery...
                </p>
              )}
            </div>

            <p className="mt-6 text-xs text-gray-500">
              W = Wicket · 4 = Boundary · 6 = Six
            </p>
          </section>

          {/* Commentary */}
          {(selectedMatch.status !== 'completed' || commentaryBalls.length > 0) && (
            <section className="rounded-2xl border border-white/10 bg-[#141722] p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black tracking-[0.25em] text-indigo-400">
                    BALL BY BALL
                  </p>
                  <h3 className="mt-1 text-xl font-bold">Live Commentary</h3>
                </div>

                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-gray-400">
                  {balls.length} deliveries
                </span>
              </div>

              <div className="max-h-[350px] space-y-3 overflow-y-auto pr-2">
                {visibleBalls.map((ball) => (
                  <article
                    key={ball._id}
                    className="ball-entry rounded-xl border border-white/[0.07] bg-white/[0.035] p-4 transition hover:border-indigo-400/30"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-black text-indigo-300">
                        {ball.over + 1}.{ball.ball}
                        <span className="ml-2 text-xs font-medium text-gray-500">
                          Innings {ball.innings}
                        </span>
                      </span>

                      <span className={`rounded-lg border px-3 py-1 text-[10px] font-black ${getBallStyle(ball)}`}>
                        {ball.isWicket
                          ? 'WICKET'
                          : `${ball.runs + (ball.extras || 0)} RUNS`}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-gray-300">
                      {ball.commentary || (
                        <span className="text-indigo-300">
                          ✦ Generating AI commentary...
                        </span>
                      )}
                    </p>
                  </article>
                ))}
              </div>

              {balls.length > 8 && (
                <button
                  onClick={() => setShowHistory((previous) => !previous)}
                  className="mt-4 w-full rounded-xl border border-white/10 bg-white/5 py-3 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500/10"
                >
                  {showHistory ? 'SHOW RECENT DELIVERIES' : 'VIEW FULL MATCH HISTORY'}
                </button>
              )}
            </section>
          )}
        </div>

        <footer className="border-t border-white/10 py-5 text-center text-[10px] font-semibold tracking-widest text-gray-600">
          KRIKBUZZ LIVE · POWERED BY REAL-TIME DATA & AI
        </footer>
      </div>
    </main>
  );
}

export default App;