import type {
  EnabledRolesConfig,
  HatId,
  MpPublicRoomInfo,
  MpRoomState,
  MpWorldSnapshot,
  OutfitId,
  PetId,
  SabotageType,
} from './types';

const MP_SERVER_STORAGE_KEY = 'orbit_breach_mp_server_v1';
export const DEFAULT_CLOUD_SERVER =
  'https://ais-pre-bmh5wn3vhweaml5lhgsjkx-1045597361118.asia-east1.run.app';

export interface NetworkAddressInfo {
  iface: string;
  ip: string;
  url: string;
  isHotspot: boolean;
}

export function toHttpUrl(serverUrl?: string): string {
  const cleaned = (serverUrl || getDefaultServerUrl()).trim().replace(/\/+$/, '');
  if (cleaned.startsWith('wss://')) return `https://${cleaned.slice(6).replace(/\/ws$/, '')}`;
  if (cleaned.startsWith('ws://')) return `http://${cleaned.slice(5).replace(/\/ws$/, '')}`;
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    return cleaned.replace(/\/ws$/, '');
  }
  if (
    cleaned.startsWith('192.168.') ||
    cleaned.startsWith('172.') ||
    cleaned.startsWith('10.') ||
    cleaned.startsWith('localhost')
  ) {
    return `http://${cleaned}`;
  }
  return `https://${cleaned}`;
}

export async function fetchPublicRooms(serverUrl?: string): Promise<MpPublicRoomInfo[]> {
  try {
    const base = toHttpUrl(serverUrl);
    const res = await fetch(`${base}/api/rooms`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { rooms?: MpPublicRoomInfo[] };
    return Array.isArray(data.rooms) ? data.rooms : [];
  } catch {
    return [];
  }
}

export async function fetchLocalNetworkInfo(): Promise<NetworkAddressInfo[]> {
  try {
    const base =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
        ? window.location.origin
        : 'http://localhost:3000';
    const res = await fetch(`${base}/api/network-info`);
    if (!res.ok) return [];
    const data = (await res.json()) as { addresses?: NetworkAddressInfo[] };
    return Array.isArray(data.addresses) ? data.addresses : [];
  } catch {
    return [];
  }
}

export function getDefaultServerUrl(): string {
  try {
    const saved = localStorage.getItem(MP_SERVER_STORAGE_KEY);
    if (saved) return saved;
  } catch {
    // ignore
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
    window.location.hostname !== 'localhost'
  ) {
    return window.location.origin;
  }
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'http:' &&
    window.location.port === '3000'
  ) {
    return window.location.origin;
  }
  return DEFAULT_CLOUD_SERVER;
}

export function saveServerUrl(url: string) {
  try {
    localStorage.setItem(MP_SERVER_STORAGE_KEY, url.trim());
  } catch {
    // ignore
  }
}

export function toWebSocketUrl(httpOrWsUrl: string): string {
  const cleaned = httpOrWsUrl.trim().replace(/\/+$/, '');
  if (cleaned.startsWith('ws://') || cleaned.startsWith('wss://')) {
    return cleaned.endsWith('/ws') ? cleaned : `${cleaned}/ws`;
  }
  if (cleaned.startsWith('https://')) {
    return `wss://${cleaned.slice('https://'.length)}/ws`;
  }
  if (cleaned.startsWith('http://')) {
    return `ws://${cleaned.slice('http://'.length)}/ws`;
  }
  if (
    cleaned.startsWith('192.168.') ||
    cleaned.startsWith('172.') ||
    cleaned.startsWith('10.') ||
    cleaned.startsWith('localhost')
  ) {
    return `ws://${cleaned}/ws`;
  }
  return `wss://${cleaned}/ws`;
}

export interface MultiplayerEvents {
  onStatusChange?: (status: 'disconnected' | 'connecting' | 'connected') => void;
  onPublicRooms?: (rooms: MpPublicRoomInfo[]) => void;
  onJoined?: (playerId: string, room: MpRoomState) => void;
  onRoomState?: (room: MpRoomState) => void;
  onMatchStarted?: (world: MpWorldSnapshot) => void;
  onWorldUpdate?: (world: MpWorldSnapshot) => void;
  onReturnedLobby?: (room: MpRoomState) => void;
  onKilled?: (payload: {
    victimId: string;
    killerId: string;
    shieldBlocked?: boolean;
    blockedReason?: 'shield' | 'immortal';
  }) => void;
  onInspectResult?: (text: string) => void;
  onSabotageStarted?: (payload: { type: SabotageType }) => void;
  onLeft?: () => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents = {};
  public status: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
  public playerId: string | null = null;

  public setEvents(events: MultiplayerEvents) {
    this.events = events;
  }

  public connect(serverUrl?: string): Promise<void> {
    const target = toWebSocketUrl(serverUrl || getDefaultServerUrl());
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    this.disconnect();
    this.status = 'connecting';
    this.events.onStatusChange?.('connecting');

    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(target);
      this.ws = ws;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          this.status = 'disconnected';
          this.events.onStatusChange?.('disconnected');
          reject(new Error('Connection timed out. Check the Hotspot / server address.'));
        }
      }, 8000);

      ws.onopen = () => {
        window.clearTimeout(timeout);
        this.status = 'connected';
        this.events.onStatusChange?.('connected');
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      ws.onmessage = (evt) => {
        let msg: { type?: string; payload?: unknown };
        try {
          msg = JSON.parse(String(evt.data));
        } catch {
          return;
        }
        const payload = msg.payload as Record<string, unknown>;
        switch (msg.type) {
          case 'mp:public_rooms':
            this.events.onPublicRooms?.(
              Array.isArray(msg.payload) ? (msg.payload as MpPublicRoomInfo[]) : []
            );
            break;
          case 'mp:joined': {
            const p = msg.payload as { playerId: string; room: MpRoomState };
            this.playerId = p.playerId;
            this.events.onJoined?.(p.playerId, p.room);
            break;
          }
          case 'mp:room_state':
            this.events.onRoomState?.(msg.payload as MpRoomState);
            break;
          case 'mp:match_started':
            this.events.onMatchStarted?.(msg.payload as MpWorldSnapshot);
            break;
          case 'mp:world':
            this.events.onWorldUpdate?.(msg.payload as MpWorldSnapshot);
            break;
          case 'mp:returned_lobby':
            this.events.onReturnedLobby?.(msg.payload as MpRoomState);
            break;
          case 'mp:killed':
            this.events.onKilled?.(
              msg.payload as { victimId: string; killerId: string; shieldBlocked?: boolean }
            );
            break;
          case 'mp:inspect_result':
            this.events.onInspectResult?.(String(payload?.text || ''));
            break;
          case 'mp:sabotage_started':
            this.events.onSabotageStarted?.(msg.payload as { type: SabotageType });
            break;
          case 'mp:left':
            this.playerId = null;
            this.events.onLeft?.();
            break;
          case 'mp:error':
            this.events.onError?.(String(payload?.message || 'Multiplayer error'));
            break;
        }
      };

      ws.onerror = () => {
        window.clearTimeout(timeout);
        if (!settled) {
          settled = true;
          this.status = 'disconnected';
          this.events.onStatusChange?.('disconnected');
          reject(new Error('Could not connect to multiplayer server.'));
        }
      };

      ws.onclose = () => {
        window.clearTimeout(timeout);
        const wasConnected = this.status === 'connected';
        this.status = 'disconnected';
        this.ws = null;
        this.events.onStatusChange?.('disconnected');
        if (wasConnected && this.playerId) {
          this.playerId = null;
          this.events.onLeft?.();
          this.events.onError?.('Disconnected from server.');
        }
      };
    });
  }

  public disconnect() {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.playerId = null;
    this.status = 'disconnected';
    this.events.onStatusChange?.('disconnected');
  }

  private send(type: string, payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    }
  }

  public requestPublicRooms() {
    this.send('mp:list_rooms', {});
  }

  public createRoom(
    name: string,
    colorId: string,
    hatId: HatId,
    outfitId: OutfitId,
    petId: PetId,
    isPublic = true
  ) {
    this.send('mp:create_room', { name, colorId, hatId, outfitId, petId, isPublic });
  }

  public joinRoom(
    code: string,
    name: string,
    colorId: string,
    hatId: HatId,
    outfitId: OutfitId,
    petId: PetId
  ) {
    this.send('mp:join_room', { code, name, colorId, hatId, outfitId, petId });
  }

  public leaveRoom() {
    this.send('mp:leave_room', {});
  }

  public updateAppearance(
    name: string,
    colorId: string,
    hatId: HatId,
    outfitId: OutfitId,
    petId: PetId
  ) {
    this.send('mp:update_appearance', { name, colorId, hatId, outfitId, petId });
  }

  public updateSettings(
    impostorCount: number,
    enabledRoles?: EnabledRolesConfig,
    isPublic?: boolean
  ) {
    this.send('mp:update_settings', { impostorCount, enabledRoles, isPublic });
  }

  public startGame() {
    this.send('mp:start_game', {});
  }

  public returnToLobby() {
    this.send('mp:return_lobby', {});
  }

  public sendMove(x: number, z: number, rotationY: number, walkPhase: number) {
    this.send('mp:move', { x, z, rotationY, walkPhase });
  }

  public completeTask(taskId: string) {
    this.send('mp:complete_task', { taskId });
  }

  public kill(targetId: string) {
    this.send('mp:kill', { targetId });
  }

  public useAbility(targetId = '') {
    this.send('mp:ability', { targetId });
  }

  public vent(inVent: boolean, ventId: string | null, x: number, z: number) {
    this.send('mp:vent', { inVent, ventId, x, z });
  }

  public sabotage(type: SabotageType) {
    this.send('mp:sabotage', { type });
  }

  public fixSabotage() {
    this.send('mp:fix_sabotage', {});
  }

  public reportBody(bodyId: string) {
    this.send('mp:report_body', { bodyId });
  }

  public emergency() {
    this.send('mp:emergency', {});
  }

  public sendChat(text: string) {
    this.send('mp:chat', { text });
  }

  public vote(targetId: string) {
    this.send('mp:vote', { targetId });
  }
}

export const mpClient = new MultiplayerClient();
