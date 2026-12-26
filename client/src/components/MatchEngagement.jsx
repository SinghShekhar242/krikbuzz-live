import { useCallback, useEffect, useState } from "react";
import "./MatchEngagement.css";
import socket from "../socket";

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getToken = () =>
  localStorage.getItem("krikbuzz_token") ||
  localStorage.getItem("token");

export default function MatchEngagement({ matchId, status }) {
  const [predictions, setPredictions] = useState([]);
  const [bucket, setBucket] = useState("ZERO_TO_FIVE");
  const [chat, setChat] = useState([]);
  const [message, setMessage] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [leaderboard, setLeaderboard] = useState([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const token = getToken();

  const authHeaders = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const loadData = useCallback(async () => {
    try {
      const [chatResponse, leaderboardResponse] = await Promise.all([
        fetch(`${API}/chat/${matchId}`),
        fetch(`${API}/predictions/leaderboard`),
      ]);

      if (chatResponse.ok) {
        const data = await chatResponse.json();
        setChat(data.messages || []);
      }

      if (leaderboardResponse.ok) {
        const data = await leaderboardResponse.json();
        setLeaderboard(data.leaderboard || []);
      }

      if (token) {
        const predictionResponse = await fetch(
          `${API}/predictions/mine`,
          { headers: authHeaders }
        );

        if (predictionResponse.ok) {
          const data = await predictionResponse.json();
          setPredictions(data.predictions || []);
        }
      }
    } catch (error) {
      console.error("Could not load match engagement:", error);
    }
  }, [matchId, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

useEffect(() => {
  const handleMessage = (newMessage) => {
    if (newMessage.matchId !== matchId) return;

    setChat((current) => {
      if (current.some((item) => item.id === newMessage.id)) {
        return current;
      }

      return [...current, newMessage].slice(-50);
    });
  };

  socket.emit("match:join", matchId);
  socket.on("chat:message", handleMessage);

  return () => {
    socket.off("chat:message", handleMessage);
    socket.emit("match:leave", matchId);
  };
}, [matchId]);

  const submitPrediction = async () => {
    if (!token) {
      setNotice("Please log in to submit a prediction.");
      return;
    }

    setBusy(true);
    setNotice("");

    try {
      const response = await fetch(`${API}/predictions`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ matchId, bucket }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Prediction failed");
      }

      setNotice(
        `Prediction saved for innings ${data.prediction.innings}, over ${data.prediction.over + 1}.`
      );

      await loadData();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();

    if (!token) {
      setNotice("Please log in to join the fan chat.");
      return;
    }

    if (!message.trim()) return;

    try {
      const response = await fetch(`${API}/chat/${matchId}`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ text: message }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Message could not be sent");
      }

      setChat((current) => {
        if (current.some((item) => item.id === data.message.id)) {
          return current;
        }

        return [...current, data.message].slice(-50);
      });

      setMessage("");
      setNotice("");
    } catch (error) {
      setNotice(error.message);
    }
  };

  const askQuestion = async (event) => {
    event.preventDefault();

    if (!question.trim()) return;

    setBusy(true);
    setAnswer("");

    try {
      const response = await fetch(`${API}/ask/${matchId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not answer question");
      }

      setAnswer(data.answer);
    } catch (error) {
      setAnswer(error.message);
    } finally {
      setBusy(false);
    }
  };

  const myMatchPredictions = predictions.filter(
    (item) => item.matchId === matchId
  );

  return (
    <section className="engagement-page">
      <div className="engagement-heading">
        <span>FAN ZONE</span>
        <h2>Join the action</h2>
        <p>Predict, chat and follow the leaderboard.</p>
      </div>

      {notice && (
        <div className="engagement-notice">{notice}</div>
      )}

      <div className="engagement-grid">
        <section className="engagement-card prediction-card">
          <span className="engagement-kicker">MAKE YOUR CALL</span>
          <h3>Over Prediction</h3>
          <p>Predict the total runs scored in the next eligible over.</p>

          {status !== "LIVE" ? (
            <p className="engagement-muted">
              Predictions are available during live matches.
            </p>
          ) : (
            <>
              <div className="prediction-options">
                {[
                  ["ZERO_TO_FIVE", "0–5 runs"],
                  ["SIX_TO_TEN", "6–10 runs"],
                  ["ELEVEN_PLUS", "11+ runs"],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={bucket === value ? "selected" : ""}
                    onClick={() => setBucket(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="engagement-primary"
                onClick={submitPrediction}
                disabled={busy}
              >
                {busy ? "Submitting..." : "Submit prediction"}
              </button>

              <small>Correct prediction = 10 points</small>
            </>
          )}

          <div className="my-predictions">
            <h4>Your recent predictions</h4>
            {myMatchPredictions.length === 0 ? (
              <p className="engagement-muted">No predictions yet.</p>
            ) : (
              myMatchPredictions.slice(0, 5).map((item) => (
                <div className="prediction-row" key={item.id}>
                  <span>
                    Innings {item.innings} · Over {item.over + 1}
                  </span>
                  <strong>
                    {item.bucket.replaceAll("_", " ")}
                  </strong>
                  <b>{item.points} pts</b>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="engagement-card ask-card">
          <span className="engagement-kicker">MATCH INTELLIGENCE</span>
          <h3>Ask the Match</h3>
          <p>Ask questions about the live match.</p>

          <form onSubmit={askQuestion}>
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="e.g. What is the current run rate?"
              maxLength={500}
            />
            <button
              className="engagement-primary"
              disabled={busy || !question.trim()}
            >
              {busy ? "Thinking..." : "Ask"}
            </button>
          </form>

          {answer && (
            <div className="ask-answer">
              <strong>Krikbuzz Assistant</strong>
              <p>{answer}</p>
            </div>
          )}
        </section>

        <section className="engagement-card chat-card">
          <span className="engagement-kicker">LIVE COMMUNITY</span>
          <h3>Fan Chat</h3>
          <div className="fan-chat-messages">
            {chat.length === 0 ? (
              <p className="engagement-muted">
                No messages yet. Start the conversation.
              </p>
            ) : (
              chat.map((item) => (
                <article className="fan-chat-message" key={item.id}>
                  <strong>{item.user?.name || "Fan"}</strong>
                  <p>{item.text}</p>
                  <time>
                    {new Date(item.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </article>
              ))
            )}
          </div>

          <form onSubmit={sendMessage} className="fan-chat-form">
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Share your thoughts..."
              maxLength={500}
            />
            <button type="submit">Send</button>
          </form>
        </section>

        <section className="engagement-card leaderboard-card">
          <span className="engagement-kicker">TOP FANS</span>
          <h3>Leaderboard</h3>

          {leaderboard.length === 0 ? (
            <p className="engagement-muted">
              The leaderboard will appear when fans earn points.
            </p>
          ) : (
            leaderboard.slice(0, 10).map((item) => (
              <div className="leaderboard-row" key={item.userId}>
                <span className="leaderboard-rank">#{item.rank}</span>
                <strong>{item.name}</strong>
                <b>{item.points} pts</b>
              </div>
            ))
          )}
        </section>
      </div>
    </section>
  );
}