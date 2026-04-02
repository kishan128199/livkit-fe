import {
  BarVisualizer,
  DisconnectButton,
  useAudioPlayback,
  useConnectionState,
  useLocalParticipant,
  useRoomContext,
  useTranscriptions,
  useVoiceAssistant,
} from "@livekit/components-react";
import type { TextStreamData } from "@livekit/components-core";
import {
  ConnectionState,
  RpcError,
  type RpcInvocationData,
} from "livekit-client";
import { useEffect, useRef, useState } from "react";
import "./VoiceInterface.css";

const assistantStateLabels: Record<string, string> = {
  connecting: "Connecting to the agent",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
};
const GET_USER_LOCATION_RPC_METHOD = "getUserLocation";
const GEOLOCATION_PERMISSION_DENIED = 1;
const GEOLOCATION_POSITION_UNAVAILABLE = 2;
const GEOLOCATION_TIMEOUT = 3;

export interface VoiceInterfaceProps {
  sessionMessage?: string;
}

export function VoiceInterface({
  sessionMessage,
}: VoiceInterfaceProps): React.JSX.Element {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const { localParticipant } = useLocalParticipant();
  const { state: assistantState, audioTrack } = useVoiceAssistant();
  const { canPlayAudio, startAudio } = useAudioPlayback(room);
  const transcriptions = useTranscriptions();
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const [audioPlaybackMessage, setAudioPlaybackMessage] = useState("");

  const { label: connectionLabel, tone: connectionTone } =
    getConnectionBadge(connectionState);
  const isConnected = connectionState === ConnectionState.Connected;
  const isMicrophoneEnabled = localParticipant.isMicrophoneEnabled;
  const hasAgentAudio = Boolean(audioTrack?.publication?.track?.mediaStream);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcriptions]);

  useEffect(() => {
    room.registerRpcMethod(
      GET_USER_LOCATION_RPC_METHOD,
      async (data: RpcInvocationData) => {
        const request = parseLocationRequestPayload(data.payload);

        try {
          const position = await getCurrentPosition({
            enableHighAccuracy: request.highAccuracy ?? false,
            timeout: data.responseTimeout,
            maximumAge: 0,
          });
          console.log(position, "fe");

          return JSON.stringify({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        } catch (error) {
          throw toLocationRpcError(error);
        }
      },
    );

    return () => {
      room.unregisterRpcMethod(GET_USER_LOCATION_RPC_METHOD);
    };
  }, [room]);

  const handleToggleMicrophone = () => {
    void localParticipant
      .setMicrophoneEnabled(!isMicrophoneEnabled)
      .catch(() => undefined);
  };

  const handleEnableSpeakerAudio = () => {
    setAudioPlaybackMessage("");

    void startAudio().catch((error: unknown) => {
      if (error instanceof Error) {
        setAudioPlaybackMessage(error.message);
        return;
      }

      setAudioPlaybackMessage("Could not start speaker audio.");
    });
  };

  return (
    <section className="voice-ui">
      <header className="voice-ui__header">
        <div>
          <p className="voice-ui__eyebrow">Live conversation</p>
          <h2 className="voice-ui__title">Voice Q&amp;A</h2>
        </div>

        <div className="voice-ui__header-actions">
          <span
            className={`voice-ui__connection voice-ui__connection--${connectionTone}`}
          >
            {connectionLabel}
          </span>
          <DisconnectButton className="voice-ui__disconnect">
            Leave room
          </DisconnectButton>
        </div>
      </header>

      {sessionMessage && (
        <p className="voice-ui__feedback" role="status" aria-live="polite">
          {sessionMessage}
        </p>
      )}

      {!canPlayAudio && isConnected && (
        <div className="voice-ui__audio-unlock">
          <p className="voice-ui__audio-unlock-copy">
            Browser audio playback is blocked. Click once to allow the assistant
            voice through your speakers.
          </p>
          <button
            className="voice-ui__audio-unlock-button"
            type="button"
            onClick={handleEnableSpeakerAudio}
          >
            Enable speaker audio
          </button>
        </div>
      )}

      {audioPlaybackMessage && (
        <p className="voice-ui__feedback" role="status" aria-live="polite">
          {audioPlaybackMessage}
        </p>
      )}

      <div className="voice-ui__agent-state">
        {assistantState
          ? (assistantStateLabels[assistantState] ?? assistantState)
          : "Waiting for the agent"}
      </div>

      <section className="voice-ui__visualizer" aria-label="Agent audio">
        <div className="voice-visualizer-shell">
          <BarVisualizer
            state={assistantState}
            track={audioTrack}
            barCount={32}
            className="voice-bar-visualizer"
            style={{ height: "100%", width: "100%" }}
            options={{ minHeight: 12, maxHeight: 100 }}
          >
            <span className="voice-bar" />
          </BarVisualizer>
        </div>

        {!hasAgentAudio && (
          <p className="voice-ui__visualizer-empty">
            Waiting for the agent audio track...
          </p>
        )}
      </section>

      <section className="voice-ui__transcript" aria-live="polite">
        {transcriptions.length === 0 ? (
          <p className="voice-ui__transcript-empty">
            Conversation transcripts will appear here once the session starts.
          </p>
        ) : (
          transcriptions.map((segment: TextStreamData) => {
            const isUserMessage =
              segment.participantInfo.identity === localParticipant.identity;

            return (
              <article
                key={segment.streamInfo.id}
                className={`voice-ui__message ${
                  isUserMessage
                    ? "voice-ui__message--user"
                    : "voice-ui__message--agent"
                }`}
              >
                <span className="voice-ui__message-role">
                  {isUserMessage ? "You" : "Agent"}
                </span>
                <div className="voice-ui__message-bubble">{segment.text}</div>
              </article>
            );
          })
        )}
        <div ref={transcriptEndRef} />
      </section>

      <footer className="voice-ui__controls">
        <button
          className={`voice-ui__microphone ${
            isMicrophoneEnabled
              ? "voice-ui__microphone--on"
              : "voice-ui__microphone--off"
          }`}
          type="button"
          onClick={handleToggleMicrophone}
          disabled={!isConnected}
        >
          {isMicrophoneEnabled ? "Mute microphone" : "Unmute microphone"}
        </button>
      </footer>
    </section>
  );
}

function getConnectionBadge(connectionState: ConnectionState) {
  switch (connectionState) {
    case ConnectionState.Connected:
      return { label: "Connected", tone: "connected" as const };
    case ConnectionState.Reconnecting:
    case ConnectionState.SignalReconnecting:
      return { label: "Reconnecting", tone: "warning" as const };
    case ConnectionState.Disconnected:
      return { label: "Disconnected", tone: "neutral" as const };
    case ConnectionState.Connecting:
    default:
      return { label: "Connecting", tone: "neutral" as const };
  }
}

interface LocationRequestPayload {
  highAccuracy?: boolean;
}

function parseLocationRequestPayload(payload: string): LocationRequestPayload {
  if (!payload) {
    return {};
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(payload);
  } catch {
    throw new RpcError(2001, "Location request payload is invalid.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new RpcError(2001, "Location request payload is invalid.");
  }

  const request = parsed as Record<string, unknown>;

  if ("highAccuracy" in request && typeof request.highAccuracy !== "boolean") {
    throw new RpcError(2001, "Location request payload is invalid.");
  }

  return {
    highAccuracy:
      typeof request.highAccuracy === "boolean"
        ? request.highAccuracy
        : undefined,
  };
}

function getCurrentPosition(
  options: PositionOptions,
): Promise<GeolocationPosition> {
  if (!navigator.geolocation) {
    throw new RpcError(2002, "Browser geolocation is not available.");
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function toLocationRpcError(error: unknown): RpcError {
  if (error instanceof RpcError) {
    return error;
  }

  if (isGeolocationPositionError(error)) {
    switch (error.code) {
      case GEOLOCATION_PERMISSION_DENIED:
        return new RpcError(2003, "Location permission was denied.");
      case GEOLOCATION_POSITION_UNAVAILABLE:
        return new RpcError(2004, "Current location is unavailable.");
      case GEOLOCATION_TIMEOUT:
        return new RpcError(2005, "Location request timed out.");
      default:
        return new RpcError(
          2006,
          error.message || "Could not retrieve location.",
        );
    }
  }

  if (error instanceof Error) {
    return new RpcError(2007, error.message);
  }

  return new RpcError(2008, "Could not retrieve location.");
}

function isGeolocationPositionError(
  value: unknown,
): value is GeolocationPositionError {
  return typeof value === "object" && value !== null && "code" in value;
}
