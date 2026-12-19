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
  isCrewRole,
  isImpostorRole,
} from './types';

export interface AiCallbacks {
  onKill: (killer: CrewActor, victim: CrewActor) => void;
  onReportBody: (reporter: CrewActor, body: DeadBody) => void;
  onTriggerSabotage: (type: Exclude<SabotageType, null>) => void;
  onFixSabotage: (fixer: CrewActor) => void;
  onBotTaskDone: (bot: CrewActor, taskId: string) => void;
  onBotShield?: (medic: CrewActor, target: CrewActor) => void;
  onBotDisguise?: (shifter: CrewActor, target: CrewActor) => void;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function assignNextBotGoal(bot: CrewActor, sabotage: SabotageState) {
  const startWp = findNearestWaypoint(bot.x, bot.z);

  if (sabotage.type === 'reactor' && isCrewRole(bot.role) && Math.random() < 0.65) {
    const goalWp = WAYPOINT_MAP['reactor_s'] || startWp;
    bot.path = computeWaypointPath(startWp.id, goalWp.id);
    bot.targetWaypointId = bot.path.shift() ?? null;
    return;
  }

  if (sabotage.type === 'lights' && isCrewRole(bot.role) && Math.random() < 0.55) {
    const goalWp = WAYPOINT_MAP['electrical'] || startWp;
    bot.path = computeWaypointPath(startWp.id, goalWp.id);
    bot.targetWaypointId = bot.path.shift() ?? null;
    return;
  }

  // Crewmates prioritize remaining tasks
  if (isCrewRole(bot.role)) {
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

  // Patrol / fake tasks at random station waypoints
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
    if (bot.abilityCooldown > 0) {
      bot.abilityCooldown = Math.max(0, bot.abilityCooldown - dt);
    }

    // Record sightings of nearby actors (respects shapeshifter disguise name!)
    for (const other of aliveActors) {
      if (other.id === bot.id) continue;
      const dist = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (dist < 11.5 && hasLineOfSight(bot.x, bot.z, other.x, other.z)) {
        const seenName = other.disguisedAs?.name ?? other.name;
        const existing = bot.sightings.find((s) => s.actorId === other.id);
        if (existing) {
          existing.actorName = seenName;
          existing.roomName = other.currentRoomName;
          existing.timestamp = elapsedTime;
        } else {
          bot.sightings.push({
            actorId: other.id,
            actorName: seenName,
            roomName: other.currentRoomName,
            timestamp: elapsedTime,
          });
          if (bot.sightings.length > 6) bot.sightings.shift();
        }
      }
    }

    // Crew-faction bots report dead bodies in line of sight
    if (isCrewRole(bot.role)) {
      for (const body of bodies) {
        if (body.reported) continue;
        const d = Math.hypot(body.x - bot.x, body.z - bot.z);
        if (d < 8.5 && hasLineOfSight(bot.x, bot.z, body.x, body.z)) {
          callbacks.onReportBody(bot, body);
          return;
        }
      }
    }

    // Sheriff Bot: shoots confirmed killer if spotted in range
    if (bot.role === 'sheriff' && bot.killCooldown <= 0 && bot.sawKillById) {
      const suspect = aliveActors.find((a) => a.id === bot.sawKillById);
      if (suspect && Math.hypot(suspect.x - bot.x, suspect.z - bot.z) < 3.0) {
        callbacks.onKill(bot, suspect);
        bot.killCooldown = 18;
        return;
      }
    }

    // Medic & Guardian Bots: shield an unshielded nearby crewmate
    if ((bot.role === 'medic' || bot.role === 'guardian') && bot.abilityCooldown <= 0) {
      const ally = aliveActors.find(
        (a) => a.id !== bot.id && !a.shielded && Math.hypot(a.x - bot.x, a.z - bot.z) < 3.0
      );
      if (ally && callbacks.onBotShield) {
        callbacks.onBotShield(bot, ally);
        bot.abilityCooldown = 22;
      }
    }

    // Engineer Bot: occasionally uses vents to travel quickly
    if (bot.role === 'engineer' && Math.random() < dt * 0.04) {
      const nearVent = VENTS.find((v) => Math.hypot(v.x - bot.x, v.z - bot.z) < 2.4);
      if (nearVent && nearVent.links.length > 0) {
        const destVent = VENTS.find((v) => v.id === pickRandom(nearVent.links));
        if (destVent) {
          bot.x = destVent.x;
          bot.z = destVent.z;
          bot.path = [];
          bot.targetWaypointId = null;
        }
      }
    }

    // Impostor / Shapeshifter / Viper / Phantom AI logic
    if (isImpostorRole(bot.role)) {
      if (bot.role === 'phantom' && bot.abilityCooldown <= 0 && Math.random() < dt * 0.05) {
        bot.invisibleTimer = 8;
        bot.abilityCooldown = 22;
      }
      // Shapeshifter disguises occasionally before hunting
      if (bot.role === 'shapeshifter' && bot.abilityCooldown <= 0 && !bot.disguisedAs && Math.random() < dt * 0.06) {
        const sampleCrew = aliveActors.filter((a) => isCrewRole(a.role));
        if (sampleCrew.length > 0 && callbacks.onBotDisguise) {
          callbacks.onBotDisguise(bot, pickRandom(sampleCrew));
          bot.abilityCooldown = 25;
        }
      }

      if (!sabotage.type && sabotageCooldown <= 0 && Math.random() < dt * 0.08) {
        callbacks.onTriggerSabotage(Math.random() < 0.55 ? 'lights' : 'reactor');
      }

      if (bot.killCooldown <= 0) {
        for (const target of aliveActors) {
          if (target.id === bot.id || isImpostorRole(target.role)) continue;
          const distToTarget = Math.hypot(target.x - bot.x, target.z - bot.z);
          if (distToTarget < 2.7 && hasLineOfSight(bot.x, bot.z, target.x, target.z)) {
            const witnesses = aliveActors.filter((w) => {
              if (w.id === bot.id || w.id === target.id || isImpostorRole(w.role)) return false;
              const wd = Math.hypot(w.x - bot.x, w.z - bot.z);
              return wd < 11.5 && hasLineOfSight(w.x, w.z, bot.x, bot.z);
            });

            if (witnesses.length === 0 || (sabotage.type === 'lights' && Math.random() < 0.6)) {
              for (const w of witnesses) {
                w.sawKillById = bot.disguisedAs?.actorId ?? bot.id;
                w.sawKillRoom = bot.currentRoomName;
              }
              callbacks.onKill(bot, target);
              bot.killCooldown = 20;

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
        if (isCrewRole(bot.role)) {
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
        if (sabotage.type === 'reactor' && bot.currentRoom === 'reactor') {
          callbacks.onFixSabotage(bot);
        }
        if (sabotage.type === 'lights' && bot.currentRoom === 'electrical') {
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
        bot.pauseTimer = 2.0 + Math.random() * 2.2;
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
          text: `I saw ${killer.name} eliminate someone in ${bot.sawKillRoom ?? 'the station'}! Vote ${killer.name}!`,
        });
      }
    }
  }

  const shuffled = [...aliveBots].sort(() => Math.random() - 0.5).slice(0, 4);
  for (const bot of shuffled) {
    if (bot.sawKillById) continue;

    if (isImpostorRole(bot.role)) {
      const fakeRooms = ['MedBay', 'Navigation', 'Storage', 'O2 Life Support'];
      const crewTargets = actors.filter((a) => a.alive && isCrewRole(a.role));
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
    } else if (bot.role === 'jester') {
      messages.push({
        id: `msg_${bot.id}_jest`,
        senderId: bot.id,
        senderName: bot.name,
        senderColor: bot.color.hex,
        text: `Okay maybe I was near the vent... vote me if you dare!`,
      });
    } else if (bot.role === 'executioner' && bot.executionerTargetId) {
      const target = actors.find((a) => a.id === bot.executionerTargetId);
      messages.push({
        id: `msg_${bot.id}_exec`,
        senderId: bot.id,
        senderName: bot.name,
        senderColor: bot.color.hex,
        text: target
          ? `I really think ${target.name} is acting suspicious near the body!`
          : `Vote carefully this round.`,
      });
    } else {
      const recent = bot.sightings[bot.sightings.length - 1];
      if (recent && recent.actorId !== bot.id) {
        messages.push({
          id: `msg_${bot.id}_sight`,
          senderId: bot.id,
          senderName: bot.name,
          senderColor: bot.color.hex,
          text: `I saw ${recent.actorName} in ${recent.roomName}. I was working in ${bot.currentRoomName}.`,
        });
      } else {
        messages.push({
          id: `msg_${bot.id}_alibi`,
          senderId: bot.id,
          senderName: bot.name,
          senderColor: bot.color.hex,
          text:
            meeting.reason === 'body'
              ? `Found near ${meeting.victimName ? `${meeting.victimName}'s sector` : 'the deck'}? I was in ${bot.currentRoomName}.`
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

  const witnessBot = aliveBots.find((b) => b.sawKillById);
  const accusedId = witnessBot?.sawKillById ?? null;

  for (const bot of aliveBots) {
    if (votes[bot.id]) continue;

    if (isImpostorRole(bot.role)) {
      const crew = alive.filter((a) => isCrewRole(a.role));
      if (crew.length > 0 && Math.random() < 0.72) {
        votes[bot.id] = pickRandom(crew).id;
      } else {
        votes[bot.id] = 'skip';
      }
    } else if (accusedId && alive.some((a) => a.id === accusedId) && Math.random() < 0.85) {
      votes[bot.id] = accusedId;
    } else if (Math.random() < 0.58) {
      votes[bot.id] = 'skip';
    } else {
      const candidates = alive.filter((a) => a.id !== bot.id);
      votes[bot.id] = candidates.length > 0 ? pickRandom(candidates).id : 'skip';
    }
  }

  return votes;
}
