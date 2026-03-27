/* eslint-disable @typescript-eslint/no-explicit-any */
import "@livekit/components-styles"; // ✅ FIX 1: Required CSS for BarVisualizer to render
import {
  useVoiceAssistant,
  useConnectionState,
  useLocalParticipant,
  BarVisualizer,
  useTranscriptions,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import { useEffect, useRef } from "react";

const stateLabel: Record<string, string> = {
  connecting: "⏳ Connecting...",
  listening: "👂 Listening",
  thinking: "💭 Thinking...",
  speaking: "🗣 Speaking",
};

export function VoiceInterface() {
  const connectionState = useConnectionState();
  const { localParticipant } = useLocalParticipant();
  const { state: agentState, audioTrack } = useVoiceAssistant();
  const transcriptions = useTranscriptions();
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const isConnected = connectionState === ConnectionState.Connected;
  const micEnabled = localParticipant.isMicrophoneEnabled;

  const toggleMic = () => localParticipant.setMicrophoneEnabled(!micEnabled);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcriptions]);

  const finalSegments = transcriptions.filter((t: any) => t.final);

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <h2 style={styles.title}>Voice Q&A</h2>
        <span
          style={{ fontSize: 13, color: isConnected ? "#22c55e" : "#f59e0b" }}
        >
          {isConnected ? "● Connected" : "● Connecting..."}
        </span>
      </div>

      {/* Agent state badge */}
      <div style={styles.badge}>
        {agentState ? (stateLabel[agentState] ?? agentState) : "—"}
      </div>

      {/* ✅ FIX 2: pass state prop + wrap in explicit-height div */}
      <div style={styles.visualizer}>
        <div style={{ height: 80, width: "100%" }}>
          <BarVisualizer
            state={agentState} // ✅ required for animation
            trackRef={audioTrack}
            barCount={32}
            style={{ height: "100%", width: "100%" }}
            options={{ minHeight: 20 }}
          />
        </div>
        {!audioTrack && (
          <div style={styles.visualizerPlaceholder}>
            Waiting for agent audio...
          </div>
        )}
      </div>

      {/* Live transcript */}
      <div style={styles.transcript}>
        {finalSegments.length === 0 && (
          <p style={styles.empty}>Conversation will appear here...</p>
        )}
        {finalSegments.map((segment: any) => {
          const isUser =
            segment.participantInfo?.identity === localParticipant.identity;
          return (
            <div
              key={segment?.id}
              style={{
                ...styles.message,
                alignSelf: isUser ? "flex-end" : "flex-start",
              }}
            >
              <span style={styles.messageRole}>{isUser ? "You" : "Agent"}</span>
              <div
                style={{
                  ...styles.messageBubble,
                  background: isUser ? "#3b82f6" : "#f3f4f6",
                  color: isUser ? "#fff" : "#111",
                }}
              >
                {segment.text}
              </div>
            </div>
          );
        })}
        <div ref={transcriptEndRef} />
      </div>

      {/* Mic button */}
      <button
        style={{
          ...styles.micBtn,
          background: micEnabled ? "#ef4444" : "#3b82f6",
        }}
        onClick={toggleMic}
      >
        {micEnabled ? "🔴 Mute" : "🎙 Unmute"}
      </button>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: 520,
    margin: "0 auto",
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    padding: "24px 20px",
    gap: 16,
    fontFamily: "system-ui, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { margin: 0, fontSize: 22, fontWeight: 600 },
  badge: {
    alignSelf: "center",
    padding: "6px 18px",
    borderRadius: 20,
    background: "#f3f4f6",
    fontSize: 14,
    fontWeight: 500,
  },
  visualizer: {
    border: "1px solid #e5e7eb",
    borderRadius: 10,
    padding: 12,
    minHeight: 104,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  visualizerPlaceholder: { color: "#9ca3af", fontSize: 13 },
  transcript: {
    flex: 1,
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: 10,
    padding: "8px 0",
  },
  empty: { color: "#9ca3af", textAlign: "center", fontSize: 14, marginTop: 40 },
  message: {
    display: "flex",
    flexDirection: "column",
    maxWidth: "80%",
    gap: 4,
  },
  messageRole: { fontSize: 11, color: "#6b7280", paddingLeft: 4 },
  messageBubble: {
    padding: "8px 14px",
    borderRadius: 10,
    fontSize: 14,
    lineHeight: 1.5,
  },
  micBtn: {
    padding: "14px",
    fontSize: 16,
    borderRadius: 10,
    border: "none",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 500,
  },
};
