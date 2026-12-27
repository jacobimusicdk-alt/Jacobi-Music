import { useState, type FormEvent } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Monitor,
  Pause,
  Play,
  Radio,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CameraMode,
  ChatMessage,
  Host,
  LiveStudioState,
  ScreenMode,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface LiveControlDeckProps {
  hosts: Host[];
  chatMessages: ChatMessage[];
  liveState: LiveStudioState;
  token: string;
}

export function LiveControlDeck({
  hosts,
  chatMessages,
  liveState,
  token,
}: LiveControlDeckProps) {
  const [bannerDraft, setBannerDraft] = useState(liveState.banner_message);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendControl = async (
    payload: Parameters<typeof studioApi.sendLiveControl>[0],
    msg: string
  ) => {
    setError(null);
    try {
      await studioApi.sendLiveControl(payload, token);
      setFeedback(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send live command.');
    }
  };

  const handleBannerSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendControl(
      { action: 'banner', banner_message: bannerDraft.trim() },
      bannerDraft.trim() ? 'Banner message shown on screen!' : 'Screen banner cleared.'
    );
  };

  return (
    <div className="space-y-5">
      {error && (
        <p className="text-xs text-[#B33922] bg-[#FCECE8] border border-[#F2C6BA] rounded-xl px-4 py-2.5">
          {error}
        </p>
      )}
      {feedback && (
        <p className="text-xs text-[#1E6B45] bg-[#E7F6EE] border border-[#B9E2CC] rounded-xl px-4 py-2.5">
          {feedback}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Show Playback & Rundown */}
        <div className="studio-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#C84B31]" />
            <h2 className="font-display text-lg font-bold text-[#1D2C47]">
              Live broadcast
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void sendControl({ action: 'prev' }, 'Jumped to previous segment.')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void sendControl(
                  { action: liveState.is_playing ? 'pause' : 'start' },
                  liveState.is_playing ? 'Show paused.' : 'Show started live!'
                )
              }
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                liveState.is_playing ? 'studio-btn-coral' : 'studio-btn-amber'
              }`}
            >
              {liveState.is_playing ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Pause show</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start live</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void sendControl({ action: 'next' }, 'Skipped to next segment.')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
            >
              <span>Skip / Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Camera & Wall Screen Switchers */}
        <div className="studio-card rounded-3xl p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1D2C47]">
              <Camera className="w-4 h-4 text-[#C84B31]" />
              <span>Camera</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'wide', label: 'Wide shot' },
                  { id: 'closeup', label: 'Host close-up' },
                  { id: 'twoshot', label: 'Two-shot' },
                ] as { id: CameraMode; label: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    void sendControl(
                      { action: 'camera', camera_mode: c.id },
                      `Camera switched to ${c.label}.`
                    )
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    liveState.camera_mode === c.id
                      ? 'bg-[#1D2C47] text-white'
                      : 'bg-[#FAF7F2] border border-[#DDD2C0] text-[#1D2C47]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1D2C47]">
              <Monitor className="w-4 h-4 text-[#C84B31]" />
              <span>Wall screen</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'logo', label: 'Logo' },
                  { id: 'now_playing', label: 'Now playing' },
                  { id: 'visualizer', label: 'Visualizer' },
                  { id: 'closeup', label: 'Host close-up' },
                ] as { id: ScreenMode; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    void sendControl(
                      { action: 'screen', screen_mode: s.id },
                      `Wall screen set to ${s.label}.`
                    )
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    liveState.screen_mode === s.id
                      ? 'bg-[#F2A634] text-[#1D2C47]'
                      : 'bg-[#FAF7F2] border border-[#DDD2C0] text-[#1D2C47]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Trigger Lower-Third */}
        <div className="studio-card rounded-3xl p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#1D2C47]">
            Trigger lower-third
          </h2>
          <p className="text-xs text-[#697586]">
            Click a host to instantly animate their nameplate on air for all viewers.
          </p>
          <div className="flex flex-wrap gap-2">
            {hosts.map((host) => (
              <button
                key={host.id}
                type="button"
                onClick={() =>
                  void sendControl(
                    { action: 'trigger_lower_third', host_id: host.id },
                    `Lower-third sent for ${host.name}.`
                  )
                }
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-[#FAF7F2] hover:bg-[#ECE5D8] border border-[#DDD2C0] text-[#1D2C47] cursor-pointer"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: host.color }}
                />
                <span>{host.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Push Message to Studio Screen */}
        <form onSubmit={handleBannerSubmit} className="studio-card rounded-3xl p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#1D2C47]">
            Push message to screen
          </h2>
          <input
            type="text"
            value={bannerDraft}
            onChange={(e) => setBannerDraft(e.target.value)}
            maxLength={220}
            placeholder="e.g. Vote for the next track now!"
            className="studio-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer"
            >
              Show on screen
            </button>
            <button
              type="button"
              onClick={() => {
                setBannerDraft('');
                void sendControl({ action: 'banner', banner_message: '' }, 'Screen banner cleared.');
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </form>
      </div>

      {/* Quick Chat Moderation */}
      <div className="studio-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#C84B31]" />
          <h2 className="font-display text-lg font-bold text-[#1D2C47]">
            Chat moderation ({chatMessages.length})
          </h2>
        </div>
        <div className="divide-y divide-[#EDE5D8] max-h-60 overflow-y-auto">
          {chatMessages.map((m) => (
            <div key={m.id} className="py-2 flex items-center justify-between gap-3">
              <p className="text-xs text-[#1D2C47] min-w-0 truncate">
                <span className="font-bold text-[#C84B31]">{m.author}:</span> {m.text}
              </p>
              <button
                type="button"
                onClick={() => void studioApi.deleteChat(m.id, token)}
                aria-label="Delete message"
                className="p-1.5 rounded-lg text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
