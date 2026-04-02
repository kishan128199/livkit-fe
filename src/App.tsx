import { useCallback, useState } from "react";
import { LiveKitRoom, RoomAudioRenderer } from "@livekit/components-react";
import "@livekit/components-styles";
import type { DisconnectReason } from "livekit-client";
import "./App.css";
import { VoiceInterface } from "./components/VoiceInterface";
import {
  getDisconnectFeedback,
  getErrorMessage,
  requestRoomConnection,
  type RoomConnectionDetails,
} from "./lib/livekit";

const ROOM_NAME = "demo-room";
const PARTICIPANT_IDENTITY = "user-1";

export default function App() {
  const [roomConnection, setRoomConnection] =
    useState<RoomConnectionDetails | null>(null);
  const [feedback, setFeedback] = useState<string>("");
  const [isJoining, setIsJoining] = useState(false);

  const handleJoinRoom = useCallback(async () => {
    if (isJoining) {
      return;
    }

    setIsJoining(true);
    setFeedback("");

    try {
      const nextRoomConnection = await requestRoomConnection({
        identity: PARTICIPANT_IDENTITY,
        roomName: ROOM_NAME,
        tokenServerUrl: import.meta.env.VITE_TOKEN_SERVER,
      });

      setRoomConnection(nextRoomConnection);
    } catch (error) {
      setFeedback(getErrorMessage(error));
    } finally {
      setIsJoining(false);
    }
  }, [isJoining]);

  const handleDisconnected = useCallback((reason?: DisconnectReason) => {
    setRoomConnection(null);
    setFeedback(getDisconnectFeedback(reason));
  }, []);

  const handleRoomError = useCallback((error: Error) => {
    setFeedback(error.message);
  }, []);

  return (
    <main className="app-shell">
      {roomConnection ? (
        <LiveKitRoom
          className="app-room"
          token={roomConnection.token}
          serverUrl={roomConnection.serverUrl}
          connect
          audio
          video={false}
          data-lk-theme="default"
          onDisconnected={handleDisconnected}
          onError={handleRoomError}
        >
          <RoomAudioRenderer />
          <VoiceInterface sessionMessage={feedback} />
        </LiveKitRoom>
      ) : (
        <Lobby
          feedback={feedback}
          isJoining={isJoining}
          onJoinRoom={handleJoinRoom}
        />
      )}
    </main>
  );
}

interface LobbyProps {
  feedback: string | null;
  isJoining: boolean;
  onJoinRoom: () => void;
}

function Lobby({ feedback, isJoining, onJoinRoom }: LobbyProps) {
  return (
    <section className="app-lobby">
      <div className="app-card">
        <p className="app-eyebrow">LiveKit Voice Agent</p>
        <h1 className="app-title">Join with a clean room lifecycle</h1>
        <p className="app-copy">
          Room credentials are validated before mount, and the app returns to
          this screen from LiveKit&apos;s <code>onDisconnected</code> callback
          for both manual leave and unexpected disconnects.
        </p>

        <dl className="app-meta">
          <div>
            <dt>Room</dt>
            <dd>{ROOM_NAME}</dd>
          </div>
          <div>
            <dt>Identity</dt>
            <dd>{PARTICIPANT_IDENTITY}</dd>
          </div>
        </dl>

        {feedback && (
          <p className="app-feedback" role="status" aria-live="polite">
            {feedback}
          </p>
        )}

        <button
          className="app-join-button"
          type="button"
          onClick={onJoinRoom}
          disabled={isJoining}
        >
          {isJoining ? "Connecting..." : "Start Voice Chat"}
        </button>
      </div>
    </section>
  );
}
