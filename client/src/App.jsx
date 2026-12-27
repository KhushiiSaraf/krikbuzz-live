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
    <main className="min-h-screen bg-[#0c0d13] text-white">

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#101116]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight">
              KRIK<span className="text-indigo-400">BUZZ</span>
            </h1>
            <p className="text-[10px] font-semibold tracking-[0.25em] text-gray-500">
              LIVE CRICKET EXPERIENCE
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2">
            <span className={`h-2 w-2 rounded-full ${
              connection === 'connected'
                ? 'bg-emerald-400'
                : 'bg-red-400'
            }`} />
            <span className="text-xs text-gray-300">
              {connection === 'connected' ? 'Live connected' : 'Reconnecting'}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-7 sm:px-6">

        {/* Page heading */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-indigo-400">
              MATCH CENTRE
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
              The live action.
            </h2>
          </div>

          <select
            value={selectedMatch._id}
            onChange={async (event) => {
              const matchId = event.target.value;

              try {
                setSwitchingMatch(true);

                const response = await fetch(`${API}/matches/${matchId}`);

                if (!response.ok) {
                  throw new Error('Unable to fetch latest match details');
                }

                const latestMatch = await response.json();

                setSelectedMatch(latestMatch);
                setShowHistory(false);
              } catch (err) {
                setError(err.message);
              } finally {
                setSwitchingMatch(false);
              }
            }}
            className="max-w-full rounded-xl border border-white/10 bg-[#191a23] px-4 py-3 text-sm text-white outline-none"
          >
            {matches.map((match) => (
              <option key={match._id} value={match._id}>
                {match.teamA} vs {match.teamB}
              </option>
            ))}
          </select>
        </div>
         {switchingMatch && (
            <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 text-center text-sm text-indigo-300">
              Updating match score...
            </div>
          )}   
        {/* Match hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#28264a] via-[#191a2b] to-[#11121a] p-6 shadow-2xl shadow-indigo-950/20 sm:p-9">

          <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-indigo-500/20 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-purple-500/15 blur-[90px]" />

          <div className="relative">
            <div className="mb-10 flex items-center justify-between">
              <span className="rounded-full border border-red-400/20 bg-red-500/10 px-4 py-2 text-xs font-bold tracking-wider text-red-400">
                {selectedMatch.status === 'live' ? '● LIVE MATCH' : selectedMatch.status.toUpperCase()}
              </span>

              <span className="text-xs text-gray-400">
                T20 · {selectedMatch.totalOvers} overs
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">

              <div className="flex flex-col items-center gap-4">
                <TeamBadge name={selectedMatch.teamA} />
                <h3 className="text-center text-base font-bold sm:text-xl">
                  {selectedMatch.teamA}
                </h3>
              </div>

              <div className="text-center">
                <p className="text-xs font-bold tracking-widest text-gray-500">
                  VS
                </p>
                <div className="my-3 h-px w-10 bg-white/20" />
                <p className="text-xs text-gray-500">INNINGS</p>
                <p className="mt-1 font-bold text-indigo-300">
                  {selectedMatch.currentInnings}
                </p>
              </div>

              <div className="flex flex-col items-center gap-4">
                <TeamBadge name={selectedMatch.teamB} />
                <h3 className="text-center text-base font-bold sm:text-xl">
                  {selectedMatch.teamB}
                </h3>
              </div>
            </div>

            <div className="mt-10 rounded-2xl border border-white/10 bg-black/20 p-5 text-center sm:p-7">
              <p className="text-xs font-bold tracking-[0.2em] text-gray-400">
                CURRENT SCORE
              </p>

              <p className="mt-3 text-5xl font-black tracking-tight sm:text-7xl">
                {selectedMatch.score}
                <span className="mx-1 text-3xl text-gray-500 sm:text-5xl">/</span>
                {selectedMatch.wickets}
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <span className="rounded-full bg-white/5 px-4 py-2 text-sm text-gray-300">
                  Overs {selectedMatch.currentOver}.{selectedMatch.currentBall}
                </span>
                <span className="rounded-full bg-white/5 px-4 py-2 text-sm text-gray-300">
                  {selectedMatch.totalOvers} overs
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Current over */}
        <section className="rounded-3xl border border-white/10 bg-[#171820] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[0.2em] text-indigo-400">
                LIVE TRACKER
              </p>
              <h3 className="mt-2 text-xl font-bold">
                Current Over
              </h3>
            </div>

            <span className="rounded-full bg-indigo-500/10 px-4 py-2 text-sm font-semibold text-indigo-300">
              Over {currentOverNumber + 1}
            </span>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {currentOverBalls.length > 0 ? (
              currentOverBalls.map((ball) => (
                <div
                  key={ball._id}
                  className={`grid h-12 w-12 place-items-center rounded-full border text-sm font-bold ${getBallStyle(ball)}`}
                  title={`${ball.runs + (ball.extras || 0)} runs`}
                >
                  {getBallLabel(ball)}
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500">
                Waiting for the next over...
              </p>
            )}
          </div>

          <p className="mt-4 text-xs text-gray-500">
            W = Wicket · 4 = Boundary · 6 = Six
          </p>
        </section>

        {/* Commentary */}
        {(selectedMatch.status !== 'completed' || commentaryBalls.length > 0) && (
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[0.2em] text-indigo-400">
                BALL BY BALL
              </p>
              <h3 className="mt-2 text-xl font-bold">
                Live Commentary
              </h3>
            </div>

            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-gray-400">
              {balls.length} deliveries
            </span>
          </div>

          <div className="space-y-3">
            {visibleBalls.map((ball) => (
              <article
                key={ball._id}
                className="ball-entry rounded-2xl border border-white/10 bg-[#171820] p-4 transition hover:border-indigo-400/30 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-sm font-bold text-indigo-300">
                      {ball.over + 1}.{ball.ball}
                    </span>
                    <span className="ml-3 text-xs text-gray-500">
                      Innings {ball.innings}
                    </span>
                  </div>

                  <span className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${getBallStyle(ball)}`}>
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
              className="mt-5 w-full rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-indigo-300 transition hover:bg-white/10"
            >
              {showHistory ? 'Show recent deliveries' : 'View full match history'}
            </button>
          )}
        </section>
        )}

        <footer className="border-t border-white/10 py-6 text-center text-xs text-gray-600">
          KRIKBUZZ LIVE · Powered by real-time data & AI
        </footer>
      </div>
    </main>
  );
}

export default App;