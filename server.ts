import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  TASK_STATIONS,
  getRoomAt,
  resolveWallCollisions,
} from './src/game/mapData.ts';
import {
  DEFAULT_ENABLED_ROLES,
  SUIT_COLORS,
  HATS,
  OUTFITS,
  PETS,
  ROLE_META,
  isCrewRole,
  isImpostorRole,
} from './src/game/types.ts';
import type {
  DeadBody,
  EnabledRolesConfig,
  HatId,
  MeetingState,
  MpActorSnapshot,
  MpPublicRoomInfo,
  MpRoomState,
  MpWorldSnapshot,
  OutfitId,
  PetId,
  Role,
  SabotageState,
  SabotageType,
  WinnerFaction,
} from './src/game/types.ts';

interface ServerPlayer extends MpActorSnapshot {
  ws: WebSocket;
  isHost: boolean;
}

interface ServerRoom {
  code: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'meeting' | 'gameover';
  isPublic: boolean;
  createdAt: number;
  impostorCount: number;
  enabledRoles: EnabledRolesConfig;
  players: Map<string, ServerPlayer>;
  bodies: DeadBody[];
  sabotage: SabotageState;
  sabotageCooldown: number;
  emergencyCooldown: number;
  meeting: MeetingState | null;
  winner: WinnerFaction | null;
  winReason: string;
}

const PORT = Number(process.env.PORT || 3000);
const rooms = new Map<string, ServerRoom>();
const clientRoomMap = new Map<WebSocket, { roomCode: string; playerId: string }>();

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}

function makePlayerId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeName(raw: unknown): string {
  const cleaned = String(raw || '').trim().slice(0, 14);
  return cleaned || 'Crew';
}

function sanitizeColorId(raw: unknown): string {
  const s = String(raw || '');
  return SUIT_COLORS.some((c) => c.id === s) ? s : 'crimson';
}

function sanitizeHatId(raw: unknown): HatId {
  const s = String(raw || '') as HatId;
  return HATS.some((h) => h.id === s) ? s : 'none';
}

function sanitizeOutfitId(raw: unknown): OutfitId {
  const s = String(raw || '') as OutfitId;
  return OUTFITS.some((o) => o.id === s) ? s : 'standard';
}

function sanitizePetId(raw: unknown): PetId {
  const s = String(raw || '') as PetId;
  return PETS.some((p) => p.id === s) ? s : 'none';
}

function sendJson(ws: WebSocket, type: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function serializeRoomState(room: ServerRoom): MpRoomState {
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    isPublic: room.isPublic,
    impostorCount: room.impostorCount,
    enabledRoles: room.enabledRoles,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      hatId: p.hatId,
      outfitId: p.outfitId,
      petId: p.petId,
      isHost: p.id === room.hostId,
    })),
  };
}

function serializePublicRooms(): MpPublicRoomInfo[] {
  const list: MpPublicRoomInfo[] = [];
  for (const room of rooms.values()) {
    if (!room.isPublic || room.players.size === 0) continue;
    const host = room.players.get(room.hostId) ?? room.players.values().next().value;
    list.push({
      code: room.code,
      hostName: host?.name ?? 'Commander',
      playerCount: room.players.size,
      maxPlayers: 9,
      phase: room.phase,
      impostorCount: room.impostorCount,
      isPublic: room.isPublic,
      createdAt: room.createdAt,
    });
  }
  list.sort((a, b) => {
    const aOpen = a.phase === 'lobby' ? 1 : 0;
    const bOpen = b.phase === 'lobby' ? 1 : 0;
    if (aOpen !== bOpen) return bOpen - aOpen;
    return b.createdAt - a.createdAt;
  });
  return list;
}

function computeTaskProgress(room: ServerRoom): { completed: number; total: number } {
  let completed = 0;
  let total = 0;
  for (const p of room.players.values()) {
    if (isCrewRole(p.role)) {
      total += p.assignedTaskIds.length;
      completed += p.completedTaskIds.length;
    }
  }
  return { completed, total };
}

function serializeWorldSnapshot(room: ServerRoom): MpWorldSnapshot {
  const progress = computeTaskProgress(room);
  return {
    code: room.code,
    phase: room.phase === 'lobby' ? 'playing' : room.phase,
    actors: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      hatId: p.hatId,
      outfitId: p.outfitId,
      petId: p.petId,
      role: p.role,
      alive: p.alive,
      x: p.x,
      z: p.z,
      rotationY: p.rotationY,
      walkPhase: p.walkPhase,
      currentRoomName: p.currentRoomName,
      inVent: p.inVent,
      currentVentId: p.currentVentId,
      killCooldown: p.killCooldown,
      abilityCooldown: p.abilityCooldown,
      shielded: p.shielded,
      shieldedBy: p.shieldedBy ?? null,
      invisibleTimer: p.invisibleTimer,
      morphCocoonTimer: p.morphCocoonTimer ?? 0,
      hasKilledRecently: p.hasKilledRecently,
      executionerTargetId: p.executionerTargetId,
      disguisedAs: p.disguisedAs,
      disguiseTimer: p.disguiseTimer,
      assignedTaskIds: p.assignedTaskIds,
      completedTaskIds: p.completedTaskIds,
    })),
    bodies: room.bodies,
    sabotage: room.sabotage,
    sabotageCooldown: room.sabotageCooldown,
    emergencyCooldown: room.emergencyCooldown,
    tasksCompleted: progress.completed,
    tasksTotal: progress.total,
    meeting: room.meeting,
    winner: room.winner,
    winReason: room.winReason,
  };
}

function broadcastRoomState(room: ServerRoom) {
  const state = serializeRoomState(room);
  for (const p of room.players.values()) {
    sendJson(p.ws, 'mp:room_state', state);
  }
}

function broadcastWorldSnapshot(room: ServerRoom) {
  if (room.phase === 'lobby') return;
  const snap = serializeWorldSnapshot(room);
  for (const p of room.players.values()) {
    sendJson(p.ws, 'mp:world', snap);
  }
}

function broadcastEvent(room: ServerRoom, type: string, payload: unknown) {
  for (const p of room.players.values()) {
    sendJson(p.ws, type, payload);
  }
}

function checkWinConditions(room: ServerRoom): boolean {
  if (room.phase !== 'playing' && room.phase !== 'meeting') return false;
  const players = Array.from(room.players.values());
  const aliveCrew = players.filter((p) => p.alive && isCrewRole(p.role)).length;
  const aliveImps = players.filter((p) => p.alive && isImpostorRole(p.role)).length;
  const progress = computeTaskProgress(room);

  if (aliveImps === 0) {
    room.phase = 'gameover';
    room.winner = 'crewmate';
    room.winReason = 'All Impostors have been ejected from the station.';
    room.meeting = null;
    broadcastRoomState(room);
    broadcastWorldSnapshot(room);
    broadcastPublicRoomsFn?.();
    return true;
  }

  if (progress.total > 0 && progress.completed >= progress.total) {
    room.phase = 'gameover';
    room.winner = 'crewmate';
    room.winReason = 'All station tasks have been completed by the Crew.';
    room.meeting = null;
    broadcastRoomState(room);
    broadcastWorldSnapshot(room);
    broadcastPublicRoomsFn?.();
    return true;
  }

  if (aliveImps >= aliveCrew) {
    room.phase = 'gameover';
    room.winner = 'impostor';
    room.winReason = 'Impostors outnumber the remaining Crewmates.';
    room.meeting = null;
    broadcastRoomState(room);
    broadcastWorldSnapshot(room);
    broadcastPublicRoomsFn?.();
    return true;
  }

  return false;
}

function startMatch(room: ServerRoom) {
  const list = Array.from(room.players.values());
  if (list.length < 2) return;

  const impCount =
    list.length >= 4 ? Math.min(2, Math.max(1, room.impostorCount)) : 1;
  const remainingSlots = list.length - impCount;
  const er = room.enabledRoles;

  const enabledImpPool: Role[] = [];
  if (er.shapeshifter) enabledImpPool.push('shapeshifter');
  if (er.viper) enabledImpPool.push('viper');
  if (er.phantom) enabledImpPool.push('phantom');
  enabledImpPool.sort(() => Math.random() - 0.5);

  const impRoles: Role[] = [];
  for (const r of enabledImpPool) {
    if (impRoles.length < impCount) impRoles.push(r);
  }
  while (impRoles.length < impCount) {
    impRoles.push('impostor');
  }

  const neutralRoles: Role[] = [];
  const enabledNeutralPool: Role[] = [];
  if (er.jester) enabledNeutralPool.push('jester');
  if (er.executioner && list.length >= 4) enabledNeutralPool.push('executioner');
  enabledNeutralPool.sort(() => Math.random() - 0.5);
  for (const nr of enabledNeutralPool) {
    if (neutralRoles.length < Math.max(0, remainingSlots - 1)) {
      neutralRoles.push(nr);
    }
  }

  const crewNeeded = remainingSlots - neutralRoles.length;
  const enabledCrewPool: Role[] = [];
  if (er.sheriff) enabledCrewPool.push('sheriff');
  if (er.engineer) enabledCrewPool.push('engineer');
  if (er.medic) enabledCrewPool.push('medic');
  if (er.scientist) enabledCrewPool.push('scientist');
  if (er.detective) enabledCrewPool.push('detective');
  if (er.snitch) enabledCrewPool.push('snitch');
  if (er.guardian) enabledCrewPool.push('guardian');
  enabledCrewPool.sort(() => Math.random() - 0.5);

  const crewRoles: Role[] = [];
  for (const cr of enabledCrewPool) {
    if (crewRoles.length < crewNeeded) crewRoles.push(cr);
  }
  while (crewRoles.length < crewNeeded) {
    crewRoles.push('crewmate');
  }

  const roleDeck = [...impRoles, ...neutralRoles, ...crewRoles].sort(() => Math.random() - 0.5);
  const shuffledPlayers = [...list].sort(() => Math.random() - 0.5);
  const taskIds = TASK_STATIONS.map((t) => t.id);

  shuffledPlayers.forEach((p, idx) => {
    const angle = (idx / list.length) * Math.PI * 2;
    const pickedTasks = [...taskIds]
      .sort(() => Math.random() - 0.5)
      .slice(0, 4);
    const assignedRole = roleDeck[idx] ?? 'crewmate';

    p.role = assignedRole;
    p.alive = true;
    p.x = Math.cos(angle) * 4.4;
    p.z = Math.sin(angle) * 4.4;
    p.rotationY = Math.atan2(-p.x, -p.z);
    p.walkPhase = 0;
    p.currentRoomName = 'Cafeteria';
    p.inVent = false;
    p.currentVentId = null;
    p.killCooldown = isImpostorRole(assignedRole) || assignedRole === 'sheriff' ? 12 : 0;
    p.abilityCooldown =
      assignedRole === 'medic' ||
      assignedRole === 'guardian' ||
      assignedRole === 'detective' ||
      assignedRole === 'shapeshifter' ||
      assignedRole === 'phantom'
        ? 10
        : 0;
    p.shielded = false;
    p.shieldedBy = null;
    p.invisibleTimer = 0;
    p.morphCocoonTimer = 0;
    p.hasKilledRecently = false;
    p.executionerTargetId = null;
    p.disguisedAs = null;
    p.disguiseTimer = 0;
    p.assignedTaskIds = pickedTasks;
    p.completedTaskIds = [];
  });

  // Assign random Crewmate target to each Executioner
  const crewList = list.filter((p) => isCrewRole(p.role));
  for (const p of list) {
    if (p.role === 'executioner') {
      if (crewList.length > 0) {
        const tgt = crewList[Math.floor(Math.random() * crewList.length)];
        p.executionerTargetId = tgt.id;
      } else {
        p.role = 'jester';
      }
    }
  }

  room.phase = 'playing';
  room.bodies = [];
  room.sabotage = { type: null, timer: 0, fixedByPlayer: false };
  room.sabotageCooldown = 12;
  room.emergencyCooldown = 12;
  room.meeting = null;
  room.winner = null;
  room.winReason = '';

  broadcastRoomState(room);
  broadcastEvent(room, 'mp:match_started', serializeWorldSnapshot(room));
  broadcastPublicRoomsFn?.();
}

function startMeeting(
  room: ServerRoom,
  reason: 'emergency' | 'body',
  caller: ServerPlayer,
  body?: DeadBody
) {
  if (room.phase !== 'playing') return;

  room.phase = 'meeting';
  room.sabotage = { type: null, timer: 0, fixedByPlayer: false };
  room.bodies = [];

  const list = Array.from(room.players.values());
  list.forEach((p, idx) => {
    const angle = (idx / list.length) * Math.PI * 2;
    p.x = Math.cos(angle) * 4.4;
    p.z = Math.sin(angle) * 4.4;
    p.rotationY = Math.atan2(-p.x, -p.z);
    p.inVent = false;
    p.currentVentId = null;
    p.disguisedAs = null;
    p.disguiseTimer = 0;
    p.currentRoomName = 'Cafeteria';
  });

  const victimSuit = body?.color;
  room.meeting = {
    reason,
    callerId: caller.id,
    callerName: caller.name,
    victimName: body?.victimName,
    victimColor: victimSuit,
    phase: 'discussing',
    timer: 15,
    votes: {},
    chat: [
      {
        id: `sys_${Date.now()}`,
        senderId: 'system',
        senderName: 'Station AI',
        senderColor: '#38bdf8',
        isSystem: true,
        text:
          reason === 'body' && body
            ? `${caller.name} reported ${body.victimName}'s body in ${body.roomName}.`
            : `${caller.name} called an Emergency Meeting.`,
      },
    ],
    ejectedId: null,
    wasTie: false,
  };

  broadcastRoomState(room);
  broadcastWorldSnapshot(room);
}

function tallyMeetingVotes(room: ServerRoom) {
  const m = room.meeting;
  if (!m) return;

  const counts: Record<string, number> = {};
  for (const target of Object.values(m.votes)) {
    counts[target] = (counts[target] || 0) + 1;
  }

  let topTarget: string | null = null;
  let topCount = 0;
  let tie = false;

  for (const [target, c] of Object.entries(counts)) {
    if (c > topCount) {
      topCount = c;
      topTarget = target;
      tie = false;
    } else if (c === topCount && c > 0) {
      tie = true;
    }
  }

  const ejectedId = !tie && topTarget && topTarget !== 'skip' ? topTarget : null;
  m.phase = 'results';
  m.timer = 4;
  m.ejectedId = ejectedId;
  m.wasTie = tie;

  if (ejectedId) {
    const targetPlayer = room.players.get(ejectedId);
    if (targetPlayer) {
      targetPlayer.alive = false;
      m.chat.push({
        id: `sys_res_${Date.now()}`,
        senderId: 'system',
        senderName: 'Station AI',
        senderColor: '#f59e0b',
        isSystem: true,
        text: `${targetPlayer.name} was ejected (${ROLE_META[targetPlayer.role].name}).`,
      });
    }
  } else {
    m.chat.push({
      id: `sys_res_${Date.now()}`,
      senderId: 'system',
      senderName: 'Station AI',
      senderColor: '#94a3b8',
      isSystem: true,
      text: tie ? 'Vote tied. Nobody was ejected.' : 'Crew skipped vote.',
    });
  }

  broadcastWorldSnapshot(room);
}

function finishMeeting(room: ServerRoom) {
  const ejectedId = room.meeting?.ejectedId ?? null;
  room.meeting = null;

  // Check Neutral Solo Victory: Jester voted out!
  if (ejectedId) {
    const ejected = room.players.get(ejectedId);
    if (ejected && ejected.role === 'jester') {
      room.phase = 'gameover';
      room.winner = 'jester';
      room.winReason = `${ejected.name} (Jester) tricked the crew into ejecting them!`;
      broadcastRoomState(room);
      broadcastWorldSnapshot(room);
      broadcastPublicRoomsFn?.();
      return;
    }

    // Check Neutral Solo Victory: Executioner's target voted out!
    const execWinner = Array.from(room.players.values()).find(
      (p) => p.alive && p.role === 'executioner' && p.executionerTargetId === ejectedId
    );
    if (execWinner) {
      room.phase = 'gameover';
      room.winner = 'executioner';
      room.winReason = `${execWinner.name} (Executioner) got their target ejected!`;
      broadcastRoomState(room);
      broadcastWorldSnapshot(room);
      broadcastPublicRoomsFn?.();
      return;
    }
  }

  room.phase = 'playing';
  room.emergencyCooldown = 12;
  for (const p of room.players.values()) {
    p.invisibleTimer = 0;
    if (isImpostorRole(p.role) || p.role === 'sheriff') {
      p.killCooldown = Math.max(p.killCooldown, 10);
    }
  }
  if (!checkWinConditions(room)) {
    broadcastRoomState(room);
    broadcastWorldSnapshot(room);
  }
}

function leaveCurrentRoom(ws: WebSocket) {
  const membership = clientRoomMap.get(ws);
  if (!membership) return;
  clientRoomMap.delete(ws);

  const room = rooms.get(membership.roomCode);
  if (!room) return;

  room.players.delete(membership.playerId);
  if (room.players.size === 0) {
    rooms.delete(room.code);
    broadcastPublicRoomsFn?.();
    return;
  }

  if (room.hostId === membership.playerId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      nextHost.isHost = true;
      room.hostId = nextHost.id;
    }
  }

  broadcastRoomState(room);
  broadcastPublicRoomsFn?.();
  if (room.phase !== 'lobby') {
    if (!checkWinConditions(room)) {
      broadcastWorldSnapshot(room);
    }
  }
}

let broadcastPublicRoomsFn: (() => void) | null = null;

function getLocalNetworkUrls(): { iface: string; ip: string; url: string; isHotspot: boolean }[] {
  const nets = os.networkInterfaces();
  const out: { iface: string; ip: string; url: string; isHotspot: boolean }[] = [];
  for (const [iface, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        const isHotspot =
          info.address.startsWith('192.168.43.') ||
          info.address.startsWith('192.168.137.') ||
          info.address.startsWith('172.20.10.') ||
          /ap|wlan|wi-fi|hotspot/i.test(iface);
        out.push({
          iface,
          ip: info.address,
          url: `http://${info.address}:${PORT}`,
          isHotspot,
        });
      }
    }
  }
  out.sort((a, b) => Number(b.isHotspot) - Number(a.isHotspot));
  return out;
}

// 10Hz server-authoritative game loop (timers, sabotages, meeting countdown, disguises)
setInterval(() => {
  const dt = 0.1;
  for (const room of rooms.values()) {
    if (room.phase === 'playing') {
      room.emergencyCooldown = Math.max(0, room.emergencyCooldown - dt);
      room.sabotageCooldown = Math.max(0, room.sabotageCooldown - dt);

      for (const p of room.players.values()) {
        if ((isImpostorRole(p.role) || p.role === 'sheriff') && p.alive && !p.inVent) {
          p.killCooldown = Math.max(0, p.killCooldown - dt);
        }
        if (
          (p.role === 'medic' ||
            p.role === 'guardian' ||
            p.role === 'detective' ||
            p.role === 'shapeshifter' ||
            p.role === 'phantom') &&
          !p.inVent &&
          (p.alive || p.role === 'guardian')
        ) {
          p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
        }
        if (p.invisibleTimer && p.invisibleTimer > 0) {
          p.invisibleTimer = Math.max(0, p.invisibleTimer - dt);
        }
        if (p.morphCocoonTimer && p.morphCocoonTimer > 0) {
          p.morphCocoonTimer = Math.max(0, p.morphCocoonTimer - dt);
        }
        if (p.disguisedAs && typeof p.disguiseTimer === 'number') {
          p.disguiseTimer = Math.max(0, p.disguiseTimer - dt);
          if (p.disguiseTimer <= 0) {
            p.disguisedAs = null;
          }
        }
      }

      // Dissolve Viper acid bodies after timer hits 0
      for (let i = room.bodies.length - 1; i >= 0; i--) {
        const b = room.bodies[i];
        if (typeof b.dissolveTimer === 'number' && b.dissolveTimer > 0) {
          b.dissolveTimer = Math.max(0, b.dissolveTimer - dt);
          if (b.dissolveTimer <= 0) {
            room.bodies.splice(i, 1);
          }
        }
      }

      if (room.sabotage.type === 'reactor') {
        room.sabotage.timer -= dt;
        if (room.sabotage.timer <= 0) {
          room.phase = 'gameover';
          room.winner = 'impostor';
          room.winReason = 'Reactor meltdown destroyed Orbital Station Skeld-9.';
          broadcastRoomState(room);
          broadcastWorldSnapshot(room);
          continue;
        }
      }
    } else if (room.phase === 'meeting' && room.meeting) {
      room.meeting.timer -= dt;
      if (room.meeting.phase === 'discussing' && room.meeting.timer <= 0) {
        room.meeting.phase = 'voting';
        room.meeting.timer = 20;
        broadcastWorldSnapshot(room);
      } else if (room.meeting.phase === 'voting' && room.meeting.timer <= 0) {
        tallyMeetingVotes(room);
      } else if (room.meeting.phase === 'results' && room.meeting.timer <= 0) {
        finishMeeting(room);
      }
    }
  }
}, 100);

// 20Hz live position & world broadcast during active games
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.phase !== 'lobby') {
      broadcastWorldSnapshot(room);
    }
  }
}, 50);

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, timestamp: Date.now() });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({
      rooms: serializePublicRooms(),
      timestamp: Date.now(),
    });
  });

  app.get('/api/network-info', (_req, res) => {
    res.json({
      port: PORT,
      addresses: getLocalNetworkUrls(),
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      const idx = path.join(distDir, 'index.html');
      if (fs.existsSync(idx)) {
        res.sendFile(idx);
      } else {
        res.status(404).send('Build not found');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcastPublicRooms = () => {
    const list = serializePublicRooms();
    for (const client of wss.clients) {
      sendJson(client, 'mp:public_rooms', list);
    }
  };
  broadcastPublicRoomsFn = broadcastPublicRooms;

  wss.on('connection', (ws) => {
    sendJson(ws, 'mp:public_rooms', serializePublicRooms());

    ws.on('message', (raw) => {
      let msg: { type?: string; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = msg.type;
      const payload = msg.payload || {};

      if (type === 'mp:list_rooms') {
        sendJson(ws, 'mp:public_rooms', serializePublicRooms());
        return;
      }

      if (type === 'mp:create_room') {
        leaveCurrentRoom(ws);
        const code = makeRoomCode();
        const playerId = makePlayerId();
        const player: ServerPlayer = {
          ws,
          id: playerId,
          isHost: true,
          name: sanitizeName(payload.name),
          colorId: sanitizeColorId(payload.colorId),
          hatId: sanitizeHatId(payload.hatId),
          outfitId: sanitizeOutfitId(payload.outfitId),
          petId: sanitizePetId(payload.petId),
          role: 'crewmate',
          alive: true,
          x: 0,
          z: 4.5,
          rotationY: 0,
          walkPhase: 0,
          currentRoomName: 'Cafeteria',
          inVent: false,
          currentVentId: null,
          killCooldown: 0,
          abilityCooldown: 0,
          shielded: false,
          disguisedAs: null,
          disguiseTimer: 0,
          assignedTaskIds: [],
          completedTaskIds: [],
        };

        const room: ServerRoom = {
          code,
          hostId: playerId,
          phase: 'lobby',
          isPublic: payload.isPublic !== false,
          createdAt: Date.now(),
          impostorCount: 1,
          enabledRoles: { ...DEFAULT_ENABLED_ROLES },
          players: new Map([[playerId, player]]),
          bodies: [],
          sabotage: { type: null, timer: 0, fixedByPlayer: false },
          sabotageCooldown: 12,
          emergencyCooldown: 12,
          meeting: null,
          winner: null,
          winReason: '',
        };

        rooms.set(code, room);
        clientRoomMap.set(ws, { roomCode: code, playerId });
        sendJson(ws, 'mp:joined', {
          playerId,
          room: serializeRoomState(room),
        });
        broadcastPublicRooms();
        return;
      }

      if (type === 'mp:join_room') {
        const code = String(payload.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, 'mp:error', { message: `Room "${code}" not found.` });
          return;
        }
        if (room.phase !== 'lobby') {
          sendJson(ws, 'mp:error', { message: 'Match already in progress in that room.' });
          return;
        }
        if (room.players.size >= 9) {
          sendJson(ws, 'mp:error', { message: 'Room is full (max 9 players).' });
          return;
        }

        leaveCurrentRoom(ws);
        const playerId = makePlayerId();
        const player: ServerPlayer = {
          ws,
          id: playerId,
          isHost: false,
          name: sanitizeName(payload.name),
          colorId: sanitizeColorId(payload.colorId),
          hatId: sanitizeHatId(payload.hatId),
          outfitId: sanitizeOutfitId(payload.outfitId),
          petId: sanitizePetId(payload.petId),
          role: 'crewmate',
          alive: true,
          x: 0,
          z: 4.5,
          rotationY: 0,
          walkPhase: 0,
          currentRoomName: 'Cafeteria',
          inVent: false,
          currentVentId: null,
          killCooldown: 0,
          abilityCooldown: 0,
          shielded: false,
          disguisedAs: null,
          disguiseTimer: 0,
          assignedTaskIds: [],
          completedTaskIds: [],
        };

        room.players.set(playerId, player);
        clientRoomMap.set(ws, { roomCode: code, playerId });
        sendJson(ws, 'mp:joined', {
          playerId,
          room: serializeRoomState(room),
        });
        broadcastRoomState(room);
        broadcastPublicRooms();
        return;
      }

      if (type === 'mp:leave_room') {
        leaveCurrentRoom(ws);
        sendJson(ws, 'mp:left', {});
        return;
      }

      const membership = clientRoomMap.get(ws);
      if (!membership) return;
      const room = rooms.get(membership.roomCode);
      if (!room) return;
      const player = room.players.get(membership.playerId);
      if (!player) return;

      if (type === 'mp:update_appearance') {
        if (payload.name !== undefined) player.name = sanitizeName(payload.name);
        if (payload.colorId !== undefined) player.colorId = sanitizeColorId(payload.colorId);
        if (payload.hatId !== undefined) player.hatId = sanitizeHatId(payload.hatId);
        if (payload.outfitId !== undefined) player.outfitId = sanitizeOutfitId(payload.outfitId);
        if (payload.petId !== undefined) player.petId = sanitizePetId(payload.petId);
        broadcastRoomState(room);
        if (room.phase !== 'lobby') {
          broadcastWorldSnapshot(room);
        }
        return;
      }

      if (type === 'mp:update_settings') {
        if (player.id !== room.hostId || room.phase !== 'lobby') return;
        if (payload.isPublic !== undefined) {
          room.isPublic = Boolean(payload.isPublic);
        }
        const count = Number(payload.impostorCount);
        if (count === 1 || count === 2) {
          room.impostorCount = count;
        }
        if (payload.enabledRoles && typeof payload.enabledRoles === 'object') {
          const er = payload.enabledRoles as Partial<EnabledRolesConfig>;
          const keys = Object.keys(DEFAULT_ENABLED_ROLES) as (keyof EnabledRolesConfig)[];
          const next = { ...room.enabledRoles };
          for (const k of keys) {
            if (er[k] !== undefined) next[k] = Boolean(er[k]);
          }
          room.enabledRoles = next;
        }
        broadcastRoomState(room);
        broadcastPublicRooms();
        return;
      }

      if (type === 'mp:start_game') {
        if (player.id !== room.hostId) return;
        if (room.players.size < 2) {
          sendJson(ws, 'mp:error', { message: 'Need at least 2 players to start multiplayer.' });
          return;
        }
        startMatch(room);
        return;
      }

      if (type === 'mp:return_lobby') {
        if (player.id !== room.hostId) return;
        room.phase = 'lobby';
        room.bodies = [];
        room.meeting = null;
        room.winner = null;
        room.winReason = '';
        room.sabotage = { type: null, timer: 0, fixedByPlayer: false };
        broadcastRoomState(room);
        broadcastEvent(room, 'mp:returned_lobby', serializeRoomState(room));
        broadcastPublicRooms();
        return;
      }

      if (type === 'mp:move' && room.phase === 'playing') {
        const nx = Number(payload.x);
        const nz = Number(payload.z);
        if (Number.isFinite(nx) && Number.isFinite(nz)) {
          const clamped = resolveWallCollisions(nx, nz, 0.42);
          player.x = clamped.x;
          player.z = clamped.z;
          player.rotationY = Number(payload.rotationY) || 0;
          player.walkPhase = Number(payload.walkPhase) || 0;
          const rz = getRoomAt(clamped.x, clamped.z);
          player.currentRoomName = rz ? rz.name : 'Corridor';
        }
        return;
      }

      if (type === 'mp:complete_task' && room.phase === 'playing') {
        const taskId = String(payload.taskId || '');
        if (
          isCrewRole(player.role) &&
          player.assignedTaskIds.includes(taskId) &&
          !player.completedTaskIds.includes(taskId)
        ) {
          player.completedTaskIds.push(taskId);
          checkWinConditions(room);
          broadcastWorldSnapshot(room);
        }
        return;
      }

      if (type === 'mp:ability' && room.phase === 'playing') {
        if (player.inVent || player.abilityCooldown > 0) return;

        // Phantom Cloak: self-activated invisibility
        if (player.role === 'phantom' && player.alive) {
          player.invisibleTimer = 8;
          player.abilityCooldown = 22;
          broadcastWorldSnapshot(room);
          return;
        }

        if (!player.alive && player.role !== 'guardian') return;
        const targetId = String(payload.targetId || '');
        const target = room.players.get(targetId);
        if (!target || !target.alive || target.id === player.id) return;

        if (player.role === 'medic' || player.role === 'guardian') {
          const dist = Math.hypot(player.x - target.x, player.z - target.z);
          if (dist <= 4.8) {
            // Only 1 active shield allowed at a time! Clear any existing shield.
            for (const other of room.players.values()) {
              other.shielded = false;
              other.shieldedBy = null;
            }
            target.shielded = true;
            target.shieldedBy = player.id;
            player.abilityCooldown = 22;
            broadcastWorldSnapshot(room);
          }
        } else if (player.role === 'detective' && player.alive) {
          const dist = Math.hypot(player.x - target.x, player.z - target.z);
          if (dist <= 4.5) {
            player.abilityCooldown = 14;
            const sus = Boolean(target.hasKilledRecently);
            sendJson(ws, 'mp:inspect_result', {
              text: sus
                ? `${target.name}: Traces of blood detected! Suspect!`
                : `${target.name}: Clean suit — no recent elimination trace.`,
            });
            broadcastWorldSnapshot(room);
          }
        } else if (player.role === 'shapeshifter' && player.alive) {
          player.disguisedAs = {
            actorId: target.id,
            name: target.name,
            colorId: target.colorId,
            hatId: target.hatId,
            outfitId: target.outfitId,
          };
          player.morphCocoonTimer = 1.25;
          player.disguiseTimer = 15;
          player.abilityCooldown = 26;
          broadcastWorldSnapshot(room);
        }
        return;
      }

      if (type === 'mp:kill' && room.phase === 'playing') {
        const isImp = isImpostorRole(player.role);
        const isSheriff = player.role === 'sheriff';
        if (!player.alive || (!isImp && !isSheriff) || player.killCooldown > 0 || player.inVent) {
          return;
        }
        const targetId = String(payload.targetId || '');
        const target = room.players.get(targetId);
        if (!target || !target.alive || target.inVent || target.id === player.id) return;
        if (isImp && isImpostorRole(target.role)) return;

        const dist = Math.hypot(player.x - target.x, player.z - target.z);
        if (dist > 4.2) return;

        // Sheriff misfire on innocent crewmate eliminates Sheriff!
        if (isSheriff && isCrewRole(target.role)) {
          player.alive = false;
          player.killCooldown = 22;
          const pSuit = SUIT_COLORS.find((c) => c.id === player.colorId) ?? SUIT_COLORS[0];
          room.bodies.push({
            id: `body_${player.id}_${Date.now()}`,
            victimId: player.id,
            victimName: player.name,
            color: pSuit,
            x: player.x,
            z: player.z,
            rotationY: player.rotationY,
            roomName: player.currentRoomName,
            reported: false,
          });
          broadcastEvent(room, 'mp:killed', {
            victimId: player.id,
            killerId: target.id,
            shieldBlocked: false,
          });
          if (!checkWinConditions(room)) {
            broadcastWorldSnapshot(room);
          }
          return;
        }

        // Guardian becomes Immortal once all their tasks are complete!
        const isGuardianImmortal =
          target.role === 'guardian' &&
          target.assignedTaskIds.length > 0 &&
          target.completedTaskIds.length >= target.assignedTaskIds.length;
        if (isImp && isGuardianImmortal) {
          player.killCooldown = 12;
          broadcastEvent(room, 'mp:killed', {
            victimId: target.id,
            killerId: player.id,
            shieldBlocked: true,
            blockedReason: 'immortal',
          });
          broadcastWorldSnapshot(room);
          return;
        }

        // Check invisible Medic/Guardian Shield on victim
        if (isImp && target.shielded) {
          target.shielded = false;
          target.shieldedBy = null;
          player.killCooldown = 12;
          broadcastEvent(room, 'mp:killed', {
            victimId: target.id,
            killerId: player.id,
            shieldBlocked: true,
            blockedReason: 'shield',
          });
          broadcastWorldSnapshot(room);
          return;
        }

        target.alive = false;
        player.x = target.x;
        player.z = target.z;
        player.hasKilledRecently = true;
        player.invisibleTimer = 0;
        player.killCooldown = isSheriff ? 22 : 20;

        // If an Executioner's target gets killed (not voted out), convert Executioner into Jester!
        for (const p of room.players.values()) {
          if (p.role === 'executioner' && p.executionerTargetId === target.id) {
            p.role = 'jester';
            p.executionerTargetId = null;
          }
        }

        const targetSuit = SUIT_COLORS.find((c) => c.id === target.colorId) ?? SUIT_COLORS[0];
        const body: DeadBody = {
          id: `body_${target.id}_${Date.now()}`,
          victimId: target.id,
          victimName: target.name,
          color: targetSuit,
          x: target.x,
          z: target.z,
          rotationY: target.rotationY,
          roomName: target.currentRoomName,
          reported: false,
          dissolveTimer: player.role === 'viper' ? 10 : undefined,
        };
        room.bodies.push(body);
        broadcastEvent(room, 'mp:killed', {
          victimId: target.id,
          killerId: player.id,
          shieldBlocked: false,
        });
        if (!checkWinConditions(room)) {
          broadcastWorldSnapshot(room);
        }
        return;
      }

      if (type === 'mp:vent' && room.phase === 'playing') {
        if (!player.alive || (!isImpostorRole(player.role) && player.role !== 'engineer')) return;
        player.inVent = Boolean(payload.inVent);
        player.currentVentId = payload.ventId ? String(payload.ventId) : null;
        if (Number.isFinite(Number(payload.x)) && Number.isFinite(Number(payload.z))) {
          player.x = Number(payload.x);
          player.z = Number(payload.z);
        }
        broadcastWorldSnapshot(room);
        return;
      }

      if (type === 'mp:sabotage' && room.phase === 'playing') {
        if (!isImpostorRole(player.role) || room.sabotage.type || room.sabotageCooldown > 0) return;
        const sType =
          payload.type === 'lights' || payload.type === 'reactor'
            ? (payload.type as SabotageType)
            : null;
        if (!sType) return;
        room.sabotage = {
          type: sType,
          timer: sType === 'reactor' ? 45 : 0,
          fixedByPlayer: false,
        };
        room.sabotageCooldown = 28;
        broadcastEvent(room, 'mp:sabotage_started', { type: sType });
        broadcastWorldSnapshot(room);
        return;
      }

      if (type === 'mp:fix_sabotage' && room.phase === 'playing') {
        if (!room.sabotage.type) return;
        room.sabotage = { type: null, timer: 0, fixedByPlayer: true };
        broadcastWorldSnapshot(room);
        return;
      }

      if (type === 'mp:report_body' && room.phase === 'playing') {
        if (!player.alive) return;
        const bodyId = String(payload.bodyId || '');
        const body = room.bodies.find((b) => b.id === bodyId);
        if (!body) return;
        startMeeting(room, 'body', player, body);
        return;
      }

      if (type === 'mp:emergency' && room.phase === 'playing') {
        if (!player.alive || room.emergencyCooldown > 0 || room.sabotage.type) return;
        startMeeting(room, 'emergency', player);
        return;
      }

      if (type === 'mp:chat' && room.phase === 'meeting' && room.meeting) {
        if (!player.alive) return;
        const text = String(payload.text || '').trim().slice(0, 140);
        if (!text) return;
        const suit = SUIT_COLORS.find((c) => c.id === player.colorId) ?? SUIT_COLORS[0];
        room.meeting.chat.push({
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: player.id,
          senderName: player.name,
          senderColor: suit.hex,
          text,
        });
        broadcastWorldSnapshot(room);
        return;
      }

      if (type === 'mp:vote' && room.phase === 'meeting' && room.meeting) {
        if (!player.alive || room.meeting.phase !== 'voting') return;
        if (room.meeting.votes[player.id]) return;
        const targetId = String(payload.targetId || 'skip');
        room.meeting.votes[player.id] = targetId;

        const aliveCount = Array.from(room.players.values()).filter((p) => p.alive).length;
        if (Object.keys(room.meeting.votes).length >= aliveCount) {
          tallyMeetingVotes(room);
        } else {
          broadcastWorldSnapshot(room);
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Orbit Breach server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
