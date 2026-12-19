import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, ListChecks, MessageSquare, Send, SkipForward, Users } from 'lucide-react';
import { computeAiVotes } from '../game/ai';
import { soundEngine } from '../game/audio';
import { CrewActor, MeetingState, ROLE_META, isImpostorRole } from '../game/types';

interface MeetingModalProps {
  meeting: MeetingState;
  actors: CrewActor[];
  playerId: string;
  isMultiplayer?: boolean;
  onMpChat?: (text: string) => void;
  onMpVote?: (targetId: string | 'skip') => void;
  onUpdateMeeting: (next: MeetingState) => void;
  onCompleteMeeting: (ejectedId: string | null) => void;
}

export const MeetingModal: React.FC<MeetingModalProps> = ({
  meeting,
  actors,
  playerId,
  isMultiplayer = false,
  onMpChat,
  onMpVote,
  onUpdateMeeting,
  onCompleteMeeting,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [activeTab, setActiveTab] = useState<'vote' | 'votes' | 'chat'>('vote');
  const player = actors.find((a) => a.id === playerId);
  const playerCanVote = Boolean(player?.alive);
  const playerVote = meeting.votes[playerId];

  // Countdown timer for discussion -> voting -> results -> finish (singleplayer only; server drives multiplayer)
  useEffect(() => {
    if (isMultiplayer) return;
    const id = window.setTimeout(() => {
      if (meeting.phase === 'results') {
        if (meeting.timer <= 1) {
          onCompleteMeeting(meeting.ejectedId);
        } else {
          onUpdateMeeting({ ...meeting, timer: meeting.timer - 1 });
        }
        return;
      }

      if (meeting.timer <= 1) {
        if (meeting.phase === 'discussing') {
          onUpdateMeeting({ ...meeting, phase: 'voting', timer: 30 });
        } else if (meeting.phase === 'voting') {
          finalizeVotes(meeting);
        }
      } else {
        onUpdateMeeting({ ...meeting, timer: meeting.timer - 1 });
      }
    }, 1000);

    return () => clearTimeout(id);
  }, [meeting, isMultiplayer]);

  const finalizeVotes = (current: MeetingState) => {
    const fullVotes = computeAiVotes(actors, current.votes);
    const counts: Record<string, number> = {};
    Object.values(fullVotes).forEach((v) => {
      counts[v] = (counts[v] || 0) + 1;
    });

    let topKey: string | null = null;
    let topCount = 0;
    let tie = false;

    for (const [k, c] of Object.entries(counts)) {
      if (c > topCount) {
        topCount = c;
        topKey = k;
        tie = false;
      } else if (c === topCount) {
        tie = true;
      }
    }

    const ejectedId = !tie && topKey && topKey !== 'skip' ? topKey : null;
    if (ejectedId) {
      soundEngine.playEject();
    } else {
      soundEngine.playClick();
    }

    onUpdateMeeting({
      ...current,
      votes: fullVotes,
      phase: 'results',
      timer: 5,
      ejectedId,
      wasTie: tie || topKey === 'skip',
    });
  };

  const handleVote = (targetId: string | 'skip') => {
    if (!playerCanVote || playerVote || meeting.phase === 'results') return;
    if (isMultiplayer) {
      if (meeting.phase !== 'voting') return;
      soundEngine.playClick();
      onMpVote?.(targetId);
      return;
    }
    soundEngine.playClick();
    const updatedVotes = { ...meeting.votes, [playerId]: targetId };
    const nextMeeting: MeetingState = { ...meeting, votes: updatedVotes };
    // Auto-resolve once player votes so single-player flow is snappy!
    finalizeVotes(nextMeeting);
  };

  const handleSendChat = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !player) return;
    soundEngine.playClick();
    if (isMultiplayer) {
      onMpChat?.(trimmed);
      setChatInput('');
      return;
    }
    onUpdateMeeting({
      ...meeting,
      chat: [
        ...meeting.chat,
        {
          id: `user_${Date.now()}`,
          senderId: player.id,
          senderName: player.name,
          senderColor: player.color.hex,
          text: trimmed,
        },
      ],
    });
    setChatInput('');
  };

  const ejectedActor = meeting.ejectedId
    ? actors.find((a) => a.id === meeting.ejectedId)
    : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 md:p-6">
      <div className="flex w-full max-w-4xl flex-col rounded-xl border border-slate-700 bg-[#0b111e] shadow-2xl overflow-hidden max-h-[92vh]">
        {/* Header Banner */}
        <div
          className={`flex items-center justify-between px-5 py-3.5 border-b border-slate-800 ${
            meeting.reason === 'body' ? 'bg-amber-950/60' : 'bg-rose-950/60'
          }`}
        >
          <div className="flex items-center gap-3">
            <AlertTriangle
              className={`h-5 w-5 ${
                meeting.reason === 'body' ? 'text-amber-400' : 'text-rose-400'
              }`}
            />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-50">
                {meeting.reason === 'body'
                  ? `Body Reported — ${meeting.victimName}`
                  : 'Emergency Station Meeting'}
              </h2>
              <p className="text-xs text-slate-300">
                Called by {meeting.callerName}
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[11px] text-slate-400">
              {meeting.phase === 'discussing'
                ? 'Discussion'
                : meeting.phase === 'voting'
                  ? 'Voting Open'
                  : 'Results'}
            </div>
            <div className="font-mono-num text-xl font-bold text-slate-100">
              {meeting.timer}s
            </div>
          </div>
        </div>

        {/* Tab Bar (clear Vote Log tab on mobile & desktop!) */}
        <div className="flex border-b border-slate-800 bg-slate-950/75 px-3 pt-2 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('vote')}
            className={`flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'vote'
                ? 'border-cyan-400 text-cyan-200 bg-slate-900/90'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Players</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('votes')}
            className={`flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'votes'
                ? 'border-amber-400 text-amber-200 bg-slate-900/90'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>Votes ({Object.keys(meeting.votes).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`lg:hidden flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'chat'
                ? 'border-cyan-400 text-cyan-200 bg-slate-900/90'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Chat ({meeting.chat.length})</span>
          </button>
        </div>

        {/* Body: Voting Grid + Vote Log + Deduction Chat */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Left: Crewmate Voting Grid OR Who-Voted-Whom Breakdown */}
          <div
            className={`lg:col-span-7 p-4 overflow-y-auto thin-scroll border-b lg:border-b-0 lg:border-r border-slate-800 ${
              activeTab === 'chat' ? 'hidden lg:block' : ''
            }`}
          >
            {activeTab === 'votes' ? (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 mb-2">
                  Who Voted for Whom
                </div>
                {actors.filter((a) => a.alive || a.id in meeting.votes).map((voter) => {
                  const targetId = meeting.votes[voter.id];
                  const revealExact = meeting.phase === 'results' || !isMultiplayer || voter.id === playerId;
                  const targetActor =
                    targetId && targetId !== 'skip'
                      ? actors.find((a) => a.id === targetId)
                      : null;
                  return (
                    <div
                      key={voter.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/20"
                          style={{ backgroundColor: voter.color.hex }}
                        />
                        <span className="font-bold text-slate-100 truncate">
                          {voter.name}
                          {voter.isPlayer ? ' (You)' : ''}
                        </span>
                      </span>

                      <span className="flex items-center gap-1.5 shrink-0">
                        <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                        {!targetId ? (
                          <span className="text-[11px] text-slate-500">Thinking...</span>
                        ) : !revealExact ? (
                          <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                            Voted
                          </span>
                        ) : targetId === 'skip' ? (
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                            Skipped
                          </span>
                        ) : targetActor ? (
                          <span className="flex items-center gap-1.5 rounded bg-rose-950/50 border border-rose-500/35 px-2 py-0.5 text-[11px] font-bold text-rose-200">
                            <span
                              className="h-2.5 w-2.5 rounded-sm"
                              style={{ backgroundColor: targetActor.color.hex }}
                            />
                            <span>{targetActor.name}</span>
                          </span>
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : meeting.phase === 'results' ? (
              <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                {ejectedActor ? (
                  <>
                    <div
                      className="mb-3 h-16 w-16 rounded-2xl border-2 border-white/20 flex items-center justify-center"
                      style={{ backgroundColor: ejectedActor.color.hex }}
                    >
                      <span className="h-4 w-7 rounded-full bg-sky-100/90 translate-x-1 -translate-y-1" />
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-slate-50">
                      {ejectedActor.name} was ejected.
                    </h3>
                    <p className="mt-1 text-sm text-slate-300">
                      {ejectedActor.name} was{' '}
                      <span
                        className={
                          ROLE_META[ejectedActor.role].faction === 'impostor'
                            ? 'font-bold text-rose-400'
                            : ROLE_META[ejectedActor.role].faction === 'neutral'
                              ? 'font-bold text-fuchsia-300'
                              : 'font-bold text-cyan-300'
                        }
                      >
                        {ROLE_META[ejectedActor.role].faction === 'impostor'
                          ? `an Impostor (${ROLE_META[ejectedActor.role].name})`
                          : ROLE_META[ejectedActor.role].faction === 'neutral'
                            ? `a Neutral (${ROLE_META[ejectedActor.role].name})`
                            : `a Crewmate (${ROLE_META[ejectedActor.role].name})`}
                      </span>
                      .
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="font-display text-2xl font-extrabold text-slate-100">
                      No one was ejected.
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      {meeting.wasTie ? 'Vote ended in a tie or skip.' : 'Insufficient votes.'}
                    </p>
                  </>
                )}

                <div className="mt-6 w-full max-w-md space-y-1.5 text-left">
                  {actors
                    .filter((a) => a.alive || a.id === meeting.ejectedId)
                    .map((target) => {
                      const voters = Object.entries(meeting.votes)
                        .filter(([, v]) => v === target.id)
                        .map(([voterId]) => actors.find((x) => x.id === voterId))
                        .filter(Boolean) as CrewActor[];
                      if (voters.length === 0) return null;
                      return (
                        <div
                          key={target.id}
                          className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-slate-200">
                            {target.name}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {voters.map((v) => (
                              <span
                                key={v.id}
                                title={v.name}
                                className="h-3.5 w-3.5 rounded-full border border-white/30"
                                style={{ backgroundColor: v.color.hex }}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {actors.map((a) => {
                    const votedForMe = playerVote === a.id;
                    const votingLocked = isMultiplayer && meeting.phase === 'discussing';
                    const disabled = !a.alive || !playerCanVote || Boolean(playerVote) || votingLocked;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleVote(a.id)}
                        className={`flex items-center justify-between rounded-lg border p-2.5 text-left transition-colors ${
                          !a.alive
                            ? 'border-slate-800/50 bg-slate-900/30 opacity-45 cursor-not-allowed'
                            : votedForMe
                              ? 'border-cyan-400 bg-cyan-950/50'
                              : 'border-slate-800 bg-slate-900 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-8 w-8 shrink-0 rounded-lg border border-white/15 flex items-center justify-center"
                            style={{ backgroundColor: a.color.hex }}
                          >
                            <span className="h-2 w-4 rounded-full bg-sky-100/85 translate-x-0.5 -translate-y-0.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-slate-100">
                              {a.name}
                              {a.isPlayer ? ' (You)' : ''}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {a.alive ? 'Alive' : 'Eliminated'}
                              {player && isImpostorRole(player.role) && isImpostorRole(a.role)
                                ? ' · Impostor'
                                : ''}
                            </div>
                          </div>
                        </div>

                        {votedForMe ? (
                          <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                        ) : a.alive && playerCanVote && !playerVote ? (
                          <span className="text-[11px] font-semibold text-cyan-400 shrink-0">
                            Vote
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    {isMultiplayer && meeting.phase === 'discussing'
                      ? `Voting opens in ${Math.max(0, Math.ceil(meeting.timer))}s`
                      : 'Click a crewmate to cast your vote, or skip.'}
                  </span>
                  <button
                    type="button"
                    disabled={
                      !playerCanVote ||
                      Boolean(playerVote) ||
                      (isMultiplayer && meeting.phase === 'discussing')
                    }
                    onClick={() => handleVote('skip')}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    <span>Skip Vote</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Crew Discussion */}
          <div
            className={`lg:col-span-5 flex flex-col bg-slate-950/60 max-h-96 lg:max-h-none ${
              activeTab === 'chat' ? '' : 'hidden lg:flex'
            }`}
          >
            <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-semibold text-slate-300">
              Crew Comms Log
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 thin-scroll">
              {meeting.chat.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-lg border border-slate-800/80 bg-slate-900/90 px-3 py-2"
                >
                  <div className="flex items-center gap-2 mb-0.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: msg.senderColor }}
                    />
                    <span className="text-xs font-bold text-slate-200">
                      {msg.senderName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{msg.text}</p>
                </div>
              ))}
            </div>

            {playerCanVote && meeting.phase !== 'results' && (
              <div className="border-t border-slate-800 p-2.5 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    `I was in ${player?.currentRoomName ?? 'Cafeteria'}.`,
                    'Where was the body?',
                    'Skip this round.',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSendChat(q)}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendChat(chatInput);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Share your alibi or suspect..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-cyan-500 px-3 py-1.5 text-slate-950 hover:bg-cyan-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
