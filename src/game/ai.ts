import {
  TASK_STATIONS,
  VENTS,
  WAYPOINTS,
  WAYPOINT_MAP,
  computeWaypointPath,
  findNearestWaypoint,
  getRoomAt,
  hasLineOfSight,
  resolveWallCollisions,
} from './mapData';
import {
  ChatMessage,
  CrewActor,
  DeadBody,
  MeetingState,
  SabotageState,
  SabotageType,
} from './types';

export interface AiCallbacks {
  onKill: (killer: CrewActor, victim: CrewActor) => void;
  onReportBody: (reporter: CrewActor, body: DeadBody) => void;
  onTriggerSabotage: (type: Exclude<SabotageType, null>) => void;
  onFixSabotage: (fixer: CrewActor) => void;
  onBotTaskDone: (bot: CrewActor, taskId: string) => void;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function assignNextBotGoal(bot: CrewActor, sabotage: SabotageState) {
  const startWp = findNearestWaypoint(bot.x, bot.z);

  // If reactor sabotage is active and bot is crewmate, 55% chance to rush to Reactor
  if (sabotage.type === 'reactor' && bot.role === 'crewmate' && Math.random() < 0.6) {
    const goalWp = WAYPOINT_MAP['reactor_s'] || startWp;
    bot.path = computeWaypointPath(startWp.id, goalWp.id);
    bot.targetWaypointId = bot.path.shift() ?? null;
    return;
  }

  // Crewmates prioritize remaining tasks
  if (bot.role === 'crewmate') {
    const remaining = bot.assignedTaskIds.filter((id) => !bot.completedTaskIds.includes(id));
    if (remaining.length > 0) {
      const taskId = pickRandom(remaining);
      const station = TASK_STATIONS.find((t) => t.id === taskId);
      if (station) {
        const goalWp = findNearestWaypoint(station.x, station.z);
        bot.path = computeWaypointPath(startWp.id, goalWp.id);
        bot.targetWaypointId = bot.path.shift() ?? null;
        return;
      }
    }
  }

  // Otherwise patrol / fake tasks at random station waypoints
  const randomWp = pickRandom(WAYPOINTS);
  bot.path = computeWaypointPath(startWp.id, randomWp.id);
  bot.targetWaypointId = bot.path.shift() ?? null;
}

export function updateAiBots(
  dt: number,
  elapsedTime: number,
  actors: CrewActor[],
  bodies: DeadBody[],
  sabotage: SabotageState,
  sabotageCooldown: number,
  callbacks: AiCallbacks
) {
  const aliveActors = actors.filter((a) => a.alive && !a.inVent);

  for (const bot of actors) {
    if (bot.isPlayer || !bot.alive) continue;

    if (bot.killCooldown > 0) {
      bot.killCooldown = Math.max(0, bot.killCooldown - dt);
    }

    // Record sightings of nearby actors
    for (const other of aliveActors) {
      if (other.id === bot.id) continue;
      const dist = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (dist < 11.5 && hasLineOfSight(bot.x, bot.z, other.x, other.z)) {
        const existing = bot.sightings.find((s) => s.actorId === other.id);
        if (existing) {
          existing.roomName = other.currentRoomName;
          existing.timestamp = elapsedTime;
        } else {
          bot.sightings.push({
            actorId: other.id,
            actorName: other.name,
            roomName: other.currentRoomName,
            timestamp: elapsedTime,
          });
          if (bot.sightings.length > 6) bot.sightings.shift();
        }
      }
    }

    // Check for dead bodies in line of sight (Crewmates report!)
    if (bot.role === 'crewmate') {
      for (const body of bodies) {
        if (body.reported) continue;
        const d = Math.hypot(body.x - bot.x, body.z - bot.z);
        if (d < 8.5 && hasLineOfSight(bot.x, bot.z, body.x, body.z)) {
          callbacks.onReportBody(bot, body);
          return;
        }
      }
    }

    // AI Impostor combat & sabotage logic
    if (bot.role === 'impostor') {
      // Trigger sabotage occasionally when cooldown is ready
      if (!sabotage.type && sabotageCooldown <= 0 && Math.random() < dt * 0.08) {
        callbacks.onTriggerSabotage(Math.random() < 0.55 ? 'lights' : 'reactor');
      }

      // Look for an isolated victim
      if (bot.killCooldown <= 0) {
        for (const target of aliveActors) {
          if (target.id === bot.id || target.role === 'impostor') continue;
          const distToTarget = Math.hypot(target.x - bot.x, target.z - bot.z);
          if (distToTarget < 2.6 && hasLineOfSight(bot.x, bot.z, target.x, target.z)) {
            // Check if a 3rd crewmate has clear line-of-sight
            const witnesses = aliveActors.filter((w) => {
              if (w.id === bot.id || w.id === target.id || w.role === 'impostor') return false;
              const wd = Math.hypot(w.x - bot.x, w.z - bot.z);
              return wd < 11.5 && hasLineOfSight(w.x, w.z, bot.x, bot.z);
            });

            if (witnesses.length === 0 || (sabotage.type === 'lights' && Math.random() < 0.6)) {
              // Check if any witness saw the kill happen (e.g. during lights off edge case)
              for (const w of witnesses) {
                w.sawKillById = bot.id;
                w.sawKillRoom = bot.currentRoomName;
              }
              callbacks.onKill(bot, target);
              bot.killCooldown = 20;

              // Escape toward nearest vent or corridor
              const nearVent = VENTS.find((v) => Math.hypot(v.x - bot.x, v.z - bot.z) < 6);
              if (nearVent && nearVent.links.length > 0 && Math.random() < 0.6) {
                const destVent = VENTS.find((v) => v.id === pickRandom(nearVent.links));
                if (destVent) {
                  bot.x = destVent.x;
                  bot.z = destVent.z;
                  bot.path = [];
                  bot.targetWaypointId = null;
                }
              }
              return;
            }
          }
        }
      }
    }

    // Handle pausing at a task/patrol point
    if (bot.pauseTimer > 0) {
      bot.pauseTimer -= dt;
      if (bot.pauseTimer <= 0) {
        // Complete a nearby task if crewmate
        if (bot.role === 'crewmate') {
          const nearTask = TASK_STATIONS.find(
            (t) =>
              bot.assignedTaskIds.includes(t.id) &&
              !bot.completedTaskIds.includes(t.id) &&
              Math.hypot(t.x - bot.x, t.z - bot.z) < 4.5
          );
          if (nearTask) {
            bot.completedTaskIds.push(nearTask.id);
            callbacks.onBotTaskDone(bot, nearTask.id);
          }
        }
        // Fix reactor sabotage if bot reached reactor
        if (sabotage.type === 'reactor' && bot.currentRoom === 'reactor') {
          callbacks.onFixSabotage(bot);
        }
        assignNextBotGoal(bot, sabotage);
      }
      continue;
    }

    // Move along waypoint path
    if (!bot.targetWaypointId) {
      assignNextBotGoal(bot, sabotage);
    }

    const wp = bot.targetWaypointId ? WAYPOINT_MAP[bot.targetWaypointId] : null;
    if (!wp) continue;

    const dx = wp.x - bot.x;
    const dz = wp.z - bot.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.65) {
      if (bot.path.length > 0) {
        bot.targetWaypointId = bot.path.shift() ?? null;
      } else {
        bot.targetWaypointId = null;
        bot.pauseTimer = 2.2 + Math.random() * 2.5;
      }
    } else {
      const step = Math.min(dist, bot.speed * dt);
      const nx = bot.x + (dx / dist) * step;
      const nz = bot.z + (dz / dist) * step;
      const resolved = resolveWallCollisions(nx, nz, 0.44);
      bot.x = resolved.x;
      bot.z = resolved.z;

      const targetRot = Math.atan2(dx, dz);
      let diff = targetRot - bot.rotationY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bot.rotationY += diff * Math.min(1, dt * 10);
      bot.walkPhase += dt * 10.5;

      const room = getRoomAt(bot.x, bot.z);
      bot.currentRoom = room.id;
      bot.currentRoomName = room.name;
    }
  }
}

export function generateAiMeetingChat(
  actors: CrewActor[],
  meeting: MeetingState
): ChatMessage[] {
  const messages: ChatMessage[] = [];
  const aliveBots = actors.filter((a) => a.alive && !a.isPlayer);

  // Witness statements first
  for (const bot of aliveBots) {
    if (bot.sawKillById) {
      const killer = actors.find((a) => a.id === bot.sawKillById);
      if (killer && killer.alive) {
        messages.push({
          id: `msg_${bot.id}_witness`,
          senderId: bot.id,
          senderName: bot.name,
          senderColor: bot.color.hex,
          text: `I witnessed ${killer.name} eliminate someone in ${bot.sawKillRoom ?? 'the station'}! Vote ${killer.name}!`,
        });
      }
    }
  }

  // Sighting clues & alibis (limit 4 bots so chat stays readable)
  const shuffled = [...aliveBots].sort(() => Math.random() - 0.5).slice(0, 4);
  for (const bot of shuffled) {
    if (bot.sawKillById) continue;

    if (bot.role === 'impostor') {
      const fakeRooms = ['MedBay', 'Navigation', 'Storage', 'O2 Life Support'];
      const crewTargets = actors.filter((a) => a.alive && a.role === 'crewmate');
      const scapegoat = crewTargets.length > 0 ? pickRandom(crewTargets) : null;
      const lines = [
        `I was doing tasks in ${pickRandom(fakeRooms)}. Where was everybody?`,
        scapegoat
          ? `Saw ${scapegoat.name} moving away from the corridor quickly.`
          : `Anyone have solid alibis for this round?`,
        `Skip or gather more proof unless someone saw the act.`,
      ];
      messages.push({
        id: `msg_${bot.id}_imp`,
        senderId: bot.id,
        senderName: bot.name,
        senderColor: bot.color.hex,
        text: pickRandom(lines),
      });
    } else {
      const recent = bot.sightings[bot.sightings.length - 1];
      if (recent && recent.actorId !== bot.id) {
        messages.push({
          id: `msg_${bot.id}_sight`,
          senderId: bot.id,
          senderName: bot.name,
          senderColor: bot.color.hex,
          text: `I crossed paths with ${recent.actorName} in ${recent.roomName}. I was working in ${bot.currentRoomName}.`,
        });
      } else {
        messages.push({
          id: `msg_${bot.id}_alibi`,
          senderId: bot.id,
          senderName: bot.name,
          senderColor: bot.color.hex,
          text:
            meeting.reason === 'body'
              ? `Found in ${meeting.victimName ? `${meeting.victimName}'s sector` : 'the deck'}? I was near ${bot.currentRoomName}.`
              : `No suspicious activity near ${bot.currentRoomName} from my side.`,
        });
      }
    }
  }

  return messages;
}

export function computeAiVotes(
  actors: CrewActor[],
  existingVotes: Record<string, string | 'skip'>
): Record<string, string | 'skip'> {
  const votes = { ...existingVotes };
  const alive = actors.filter((a) => a.alive);
  const aliveBots = alive.filter((a) => !a.isPlayer);

  // Check if any bot has hard witness proof
  const witnessBot = aliveBots.find((b) => b.sawKillById);
  const accusedId = witnessBot?.sawKillById ?? null;

  for (const bot of aliveBots) {
    if (votes[bot.id]) continue;

    if (bot.role === 'impostor') {
      const crew = alive.filter((a) => a.role === 'crewmate');
      if (crew.length > 0 && Math.random() < 0.72) {
        votes[bot.id] = pickRandom(crew).id;
      } else {
        votes[bot.id] = 'skip';
      }
    } else if (accusedId && alive.some((a) => a.id === accusedId) && Math.random() < 0.85) {
      votes[bot.id] = accusedId;
    } else if (Math.random() < 0.55) {
      votes[bot.id] = 'skip';
    } else {
      const candidates = alive.filter((a) => a.id !== bot.id);
      votes[bot.id] = candidates.length > 0 ? pickRandom(candidates).id : 'skip';
    }
  }

  return votes;
}
