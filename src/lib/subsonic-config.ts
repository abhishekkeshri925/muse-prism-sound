// Shared types + storage key for the user's Subsonic/Navidrome server.
// Credentials are stored in localStorage on the client and posted to server
// functions per request — they never live in code.

export type SubsonicConfig = {
  baseUrl: string; // e.g. https://music.example.com
  username: string;
  password: string;
};

// Hardcoded server credentials. Edit these values to point at your own server.
export const SUBSONIC_CONFIG: SubsonicConfig = {
  baseUrl: "http://localhost:4533/",
  username: "username",
  password: "password",
};

export type Song = {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  year?: number;
  genre?: string;
  coverArt?: string;
  duration?: number;
  suffix?: string;
  bitRate?: number;
  sampleRate?: number;
  track?: number;
};
