import { DisconnectReason } from "livekit-client";

export interface RoomConnectionDetails {
  serverUrl: string;
  token: string;
}

interface RequestRoomConnectionOptions {
  identity: string;
  roomName: string;
  tokenServerUrl: string | undefined;
}

export async function requestRoomConnection({
  identity,
  roomName,
  tokenServerUrl,
}: RequestRoomConnectionOptions): Promise<RoomConnectionDetails> {
  if (!tokenServerUrl) {
    throw new Error(
      "Missing VITE_TOKEN_SERVER. Add your LiveKit token server URL to the frontend environment.",
    );
  }

  const requestUrl = buildTokenRequestUrl(tokenServerUrl, identity, roomName);
  const response = await fetch(requestUrl);

  if (!response.ok) {
    throw new Error(
      `Token server request failed with ${response.status} ${response.statusText}.`,
    );
  }

  const payload: unknown = await response.json();
  return parseRoomConnection(payload);
}

export function getDisconnectFeedback(reason?: DisconnectReason): string {
  switch (reason) {
    case undefined:
    case DisconnectReason.CLIENT_INITIATED:
      return "";
    case DisconnectReason.DUPLICATE_IDENTITY:
      return "This participant identity is already connected in another tab or device.";
    case DisconnectReason.JOIN_FAILURE:
      return "Unable to join the room. Verify the token server response and LiveKit credentials.";
    case DisconnectReason.PARTICIPANT_REMOVED:
      return "You were removed from the room.";
    case DisconnectReason.ROOM_DELETED:
    case DisconnectReason.ROOM_CLOSED:
      return "The room has ended.";
    default:
      return "The room disconnected unexpectedly. Try joining again.";
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong while talking to LiveKit.";
}

function buildTokenRequestUrl(
  tokenServerUrl: string,
  identity: string,
  roomName: string,
): URL {
  const normalizedBaseUrl = tokenServerUrl.endsWith("/")
    ? tokenServerUrl
    : `${tokenServerUrl}/`;
  const requestUrl = new URL("api/token", normalizedBaseUrl);

  requestUrl.searchParams.set("identity", identity);
  requestUrl.searchParams.set("room", roomName);

  return requestUrl;
}

function parseRoomConnection(payload: unknown): RoomConnectionDetails {
  if (
    !isRecord(payload) ||
    typeof payload.token !== "string" ||
    payload.token.length === 0 ||
    typeof payload.url !== "string" ||
    payload.url.length === 0
  ) {
    throw new Error(
      "Token server response must include non-empty string values for `token` and `url`.",
    );
  }

  return {
    token: payload.token,
    serverUrl: payload.url,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
