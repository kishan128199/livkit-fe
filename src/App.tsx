import { useState } from "react";
import { LiveKitRoom, RoomAudioRenderer } from "@livekit/components-react"; // 👈 add import
import "@livekit/components-styles";
import { VoiceInterface } from "./components/VoiceInterface";

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [wsUrl, setWsUrl] = useState<string | null>(null);

  const joinRoom = async () => {
    const res = await fetch(
      `${import.meta.env.VITE_TOKEN_SERVER}/api/token?identity=user-1&room=demo-room`,
    );
    const data = await res.json();
    setToken(data.token);
    setWsUrl(data.url);
  };

  if (!token || !wsUrl) {
    return (
      <div style={styles.center}>
        <button style={styles.joinBtn} onClick={joinRoom}>
          🎙 Start Voice Chat
        </button>
      </div>
    );
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={wsUrl}
      connect={true}
      audio={true}
      video={false}
      onDisconnected={() => {
        setToken(null);
        setWsUrl(null);
      }}
    >
      {/* 👇 This is what actually plays the agent's audio — without it you're deaf */}
      <RoomAudioRenderer />
      <VoiceInterface />
    </LiveKitRoom>
  );
}

const styles: Record<string, React.CSSProperties> = {
  center: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
  joinBtn: {
    padding: "14px 36px",
    fontSize: 18,
    borderRadius: 10,
    border: "1px solid #ccc",
    cursor: "pointer",
    background: "#fff",
  },
};
