import { CarBodyId, TeamColor } from '../types';

export type OnlineRoomMode = 'public' | 'private';
export type OnlineRoomPhase = 'waiting' | 'countdown' | 'playing' | 'goal' | 'ended';

export interface OnlineCarSnapshot {
  id: string;
  name: string;
  team: TeamColor;
  body: CarBodyId;
  primaryColor: string;
  accentColor: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  boosting: boolean;
  isHost: boolean;
}

export interface OnlineBallSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface OnlineGoalEvent {
  scorer: string;
  team: TeamColor;
  speedKph: number;
}

export interface OnlineRoomSnapshot {
  code: string;
  mode: OnlineRoomMode;
  phase: OnlineRoomPhase;
  hostId: string;
  blueScore: number;
  orangeScore: number;
  timeRemaining: number;
  isOvertime: boolean;
  countdown: number;
  ball: OnlineBallSnapshot;
  players: OnlineCarSnapshot[];
  lastGoal?: OnlineGoalEvent | null;
}

export interface ClientCarStatePayload {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  boosting: boolean;
}

export interface OnlinePlayerProfile {
  name: string;
  body: CarBodyId;
  bluePrimary: string;
  blueAccent: string;
  orangePrimary: string;
  orangeAccent: string;
}

export type ServerToClientMsg =
  | { type: 'room:joined'; playerId: string; room: OnlineRoomSnapshot }
  | { type: 'room:state'; room: OnlineRoomSnapshot }
  | { type: 'room:left' }
  | { type: 'room:error'; messageAr: string; messageEn: string }
  | { type: 'room:goal'; goal: OnlineGoalEvent; room: OnlineRoomSnapshot }
  | { type: 'room:ended'; room: OnlineRoomSnapshot };

export type ClientToServerMsg =
  | { type: 'join_public'; profile: OnlinePlayerProfile }
  | { type: 'create_private'; profile: OnlinePlayerProfile }
  | { type: 'join_private'; code: string; profile: OnlinePlayerProfile }
  | { type: 'switch_team' }
  | { type: 'start_match' }
  | { type: 'restart_match' }
  | { type: 'leave_room' }
  | { type: 'car:state'; state: ClientCarStatePayload };
