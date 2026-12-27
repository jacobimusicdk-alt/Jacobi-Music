import { Copy, KeyRound, RotateCw, Trash2 } from 'lucide-react';
import type {
  PostCategory,
  PostChannel,
  PostStatus,
  SocialPlatform,
  WorkflowNode,
  WorkflowTriggerConfig,
  WorkflowTriggerType,
} from '../../types/studio';
import { TRIGGER_EVENTS, TRIGGER_TYPES, VARIABLE_CHIPS, getNodeMeta } from './workflowMeta';

interface TriggerInspectorProps {
  name: string;
  description: string;
  triggerType: WorkflowTriggerType;
  triggerConfig: WorkflowTriggerConfig;
  hasWebhookSecret: boolean;
  webhookSecretPreview: string;
  justGeneratedSecret: string | null;
  origin: string;
  onChangeName: (v: string) => void;
  onChangeDescription: (v: string) => void;
  onChangeTriggerType: (t: WorkflowTriggerType) => void;
  onChangeTriggerConfig: (cfg: WorkflowTriggerConfig) => void;
  onRotateSecret: () => void;
  onCopy: (text: string, label: string) => void;
}

export function TriggerInspector({
  name,
  description,
  triggerType,
  triggerConfig,
  hasWebhookSecret,
  webhookSecretPreview,
  justGeneratedSecret,
  origin,
  onChangeName,
  onChangeDescription,
  onChangeTriggerType,
  onChangeTriggerConfig,
  onRotateSecret,
  onCopy,
}: TriggerInspectorProps) {
  const hookUrl = triggerConfig.webhook_slug
    ? `${origin}/api/workflows/hook/${triggerConfig.webhook_slug}`
    : `${origin}/api/workflows/hook/<save-to-generate>`;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <span className="inline-block px-2 py-0.5 rounded-md bg-[#F2A634] text-[#1D2C47] text-[10px] font-bold uppercase tracking-wider">
          Trigger
        </span>
        <h3 className="font-display text-base font-bold text-[#1D2C47]">Flow & Start Trigger</h3>
      </div>

      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-[#4A586E]">Workflow name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-[#4A586E]">Description</span>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white resize-none"
        />
      </label>

      <div className="space-y-1.5">
        <span className="text-[11px] font-bold text-[#4A586E]">When should this flow run?</span>
        <div className="grid grid-cols-2 gap-1.5">
          {TRIGGER_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTriggerType(t.id)}
              className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                triggerType === t.id
                  ? 'bg-[#1D2C47] border-[#1D2C47] text-white'
                  : 'bg-[#FAF7F2] border-[#E4DAC9] text-[#1D2C47] hover:border-[#C8B9A0]'
              }`}
            >
              <p className="text-[11px] font-bold">{t.label}</p>
            </button>
          ))}
        </div>
      </div>

      {triggerType === 'event' && (
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-[#4A586E]">Studio event</span>
          <select
            value={triggerConfig.event || 'post.published'}
            onChange={(e) =>
              onChangeTriggerConfig({ ...triggerConfig, event: e.target.value as WorkflowTriggerConfig['event'] })
            }
            className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
          >
            {TRIGGER_EVENTS.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.label} ({ev.id})
              </option>
            ))}
          </select>
        </label>
      )}

      {triggerType === 'schedule' && (
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-[#4A586E]">Repeat interval</span>
          <select
            value={Number(triggerConfig.interval_minutes ?? 60)}
            onChange={(e) =>
              onChangeTriggerConfig({ ...triggerConfig, interval_minutes: Number(e.target.value) })
            }
            className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
          >
            <option value={15}>Every 15 minutes</option>
            <option value={30}>Every 30 minutes</option>
            <option value={60}>Every hour</option>
            <option value={180}>Every 3 hours</option>
            <option value={360}>Every 6 hours</option>
            <option value={720}>Every 12 hours</option>
            <option value={1440}>Once daily</option>
          </select>
        </label>
      )}

      {triggerType === 'webhook' && (
        <div className="rounded-2xl bg-[#152238] text-[#F6F2EA] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#F2A634] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              Built-in Webhook URL
            </span>
            <button
              type="button"
              onClick={() => onCopy(hookUrl, 'Webhook URL')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              Copy
            </button>
          </div>
          <code className="block text-[10px] font-mono bg-black/30 rounded-lg px-2.5 py-2 break-all text-[#DCE3F0]">
            POST {hookUrl}
          </code>
          <p className="text-[10px] text-[#A8B6CE]">
            Header: <code>X-Workflow-Secret: &lt;your_secret&gt;</code>
            {hasWebhookSecret && !justGeneratedSecret && (
              <span className="block mt-0.5 text-[#F2A634]">Active key: {webhookSecretPreview}</span>
            )}
          </p>
          {justGeneratedSecret && (
            <div className="rounded-lg bg-[#FEF3DD] text-[#1D2C47] p-2 space-y-1">
              <p className="text-[10px] font-bold text-[#9A630A]">Copy secret now (shown once):</p>
              <div className="flex items-center gap-1.5">
                <code className="text-[10px] font-mono flex-1 truncate">{justGeneratedSecret}</code>
                <button
                  type="button"
                  onClick={() => onCopy(justGeneratedSecret, 'Webhook secret')}
                  className="px-2 py-0.5 rounded bg-[#1D2C47] text-white text-[10px] font-bold cursor-pointer"
                >
                  Copy
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onRotateSecret}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
            <span>{hasWebhookSecret ? 'Rotate secret key' : 'Generate secret key'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface NodeInspectorProps {
  node: WorkflowNode;
  onChange: (updated: WorkflowNode) => void;
  onDelete: () => void;
}

const POST_CATEGORIES: PostCategory[] = ['News', 'Broadcast', 'Artist', 'Chart', 'Social', 'Studio'];
const POST_CHANNELS: PostChannel[] = ['web', 'instagram', 'tiktok', 'youtube', 'newsletter', 'discord'];
const POST_STATUSES: PostStatus[] = ['draft', 'published'];
const SOCIAL_PLATFORMS: Array<{ id: SocialPlatform; label: string }> = [
  { id: 'instagram', label: 'IG' },
  { id: 'facebook', label: 'FB' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'x', label: 'X' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
];

export function NodeInspector({ node, onChange, onDelete }: NodeInspectorProps) {
  const meta = getNodeMeta(node.type);
  const cfg = node.config ?? {};

  const setCfg = (patch: Record<string, unknown>) => {
    onChange({ ...node, config: { ...cfg, ...patch } });
  };

  const insertVarInto = (key: string, token: string) => {
    const current = String(cfg[key] ?? '');
    setCfg({ [key]: current ? `${current} ${token}` : token });
  };

  const renderVarChips = (targetKey: string) => (
    <div className="flex flex-wrap gap-1 pt-1">
      {VARIABLE_CHIPS.slice(0, 8).map((chip) => (
        <button
          key={chip}
          type="button"
          onClick={() => insertVarInto(targetKey, chip)}
          className="px-1.5 py-0.5 rounded bg-[#ECE5D8] hover:bg-[#E0D4BF] text-[#1D2C47] font-mono text-[9px] cursor-pointer"
        >
          +{chip}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <span className="inline-block px-2 py-0.5 rounded-md bg-[#1D2C47] text-white text-[10px] font-bold uppercase tracking-wider">
            {meta.label}
          </span>
          <p className="text-[11px] text-[#697586]">{meta.shortDesc}</p>
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="p-2 rounded-xl text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer shrink-0"
          title="Remove step"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-[#4A586E]">Step label</span>
        <input
          type="text"
          value={node.label}
          onChange={(e) => onChange({ ...node, label: e.target.value })}
          className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
        />
      </label>

      {node.type === 'condition' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Field path</span>
            <input
              type="text"
              value={String(cfg.field ?? '')}
              onChange={(e) => setCfg({ field: e.target.value })}
              placeholder="e.g. post.category or track.votes"
              className="studio-input w-full rounded-xl px-3 py-2 text-xs font-mono bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Operator</span>
            <select
              value={String(cfg.operator ?? 'equals')}
              onChange={(e) => setCfg({ operator: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            >
              <option value="equals">equals</option>
              <option value="not_equals">does not equal</option>
              <option value="contains">contains</option>
              <option value="not_contains">does not contain</option>
              <option value="gt">greater than (&gt;)</option>
              <option value="gte">greater or equal (&ge;)</option>
              <option value="lt">less than (&lt;)</option>
              <option value="lte">less or equal (&le;)</option>
              <option value="exists">exists (not empty)</option>
              <option value="is_empty">is empty</option>
            </select>
          </label>
          {cfg.operator !== 'exists' && cfg.operator !== 'is_empty' && (
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Expected value</span>
              <input
                type="text"
                value={String(cfg.value ?? '')}
                onChange={(e) => setCfg({ value: e.target.value })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              />
            </label>
          )}
        </div>
      )}

      {node.type === 'template' && (
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-[#4A586E]">Formatted output template</span>
          <textarea
            rows={4}
            value={String(cfg.output_template ?? '')}
            onChange={(e) => setCfg({ output_template: e.target.value })}
            className="studio-input w-full rounded-xl px-3 py-2 text-xs font-mono bg-white"
          />
          {renderVarChips('output_template')}
        </label>
      )}

      {node.type === 'delay' && (
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-[#4A586E]">Wait duration (1–10 seconds)</span>
          <input
            type="number"
            min={1}
            max={10}
            value={Number(cfg.seconds ?? 2)}
            onChange={(e) => setCfg({ seconds: Number(e.target.value) })}
            className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
          />
        </label>
      )}

      {node.type === 'ai_transform' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">System role / tone</span>
            <textarea
              rows={2}
              value={String(cfg.system_instruction ?? '')}
              onChange={(e) => setCfg({ system_instruction: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Prompt template (Gemini AI)</span>
            <textarea
              rows={4}
              value={String(cfg.prompt ?? '')}
              onChange={(e) => setCfg({ prompt: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('prompt')}
          </label>
        </div>
      )}

      {node.type === 'action_fetch_news' && (
        <p className="text-xs text-[#4A586E] bg-[#FAF7F2] border border-[#E4DAC9] rounded-xl p-3">
          Automatically fetches all enabled RSS/Atom sources in your Newsroom and exposes{' '}
          <code className="font-mono text-[10px]">last.total_imported</code> and{' '}
          <code className="font-mono text-[10px]">last.latest_title</code> to the next step.
        </p>
      )}

      {node.type === 'action_create_post' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Post title</span>
            <input
              type="text"
              value={String(cfg.title ?? '')}
              onChange={(e) => setCfg({ title: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('title')}
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Excerpt / summary</span>
            <textarea
              rows={2}
              value={String(cfg.excerpt ?? '')}
              onChange={(e) => setCfg({ excerpt: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Body</span>
            <textarea
              rows={3}
              value={String(cfg.body ?? '')}
              onChange={(e) => setCfg({ body: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('body')}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Category</span>
              <select
                value={String(cfg.category ?? 'News')}
                onChange={(e) => setCfg({ category: e.target.value })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              >
                {POST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Status</span>
              <select
                value={String(cfg.status ?? 'draft')}
                onChange={(e) => setCfg({ status: e.target.value })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              >
                {POST_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Channels</span>
            <div className="flex flex-wrap gap-1.5">
              {POST_CHANNELS.map((ch) => {
                const list = Array.isArray(cfg.channels) ? (cfg.channels as string[]) : ['web'];
                const active = list.includes(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      const next = active ? list.filter((x) => x !== ch) : [...list, ch];
                      setCfg({ channels: next.length > 0 ? next : ['web'] });
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                      active ? 'bg-[#1D2C47] text-white' : 'bg-white border border-[#DDD2C0] text-[#4A586E]'
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {node.type === 'action_live_banner' && (
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-[#4A586E]">On-air ticker message</span>
          <textarea
            rows={3}
            value={String(cfg.message ?? '')}
            onChange={(e) => setCfg({ message: e.target.value })}
            className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
          />
          {renderVarChips('message')}
        </label>
      )}

      {node.type === 'action_live_control' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Studio command</span>
            <select
              value={String(cfg.action ?? 'screen')}
              onChange={(e) => setCfg({ action: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            >
              <option value="screen">Switch LED wall screen</option>
              <option value="camera">Switch camera angle</option>
              <option value="start">Start playback</option>
              <option value="pause">Pause playback</option>
              <option value="next">Next rundown segment</option>
              <option value="prev">Previous rundown segment</option>
            </select>
          </label>
          {cfg.action === 'screen' && (
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">LED wall mode</span>
              <select
                value={String(cfg.screen_mode ?? 'visualizer')}
                onChange={(e) => setCfg({ screen_mode: e.target.value })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              >
                <option value="logo">Jacobi Music Logo</option>
                <option value="now_playing">Now Playing</option>
                <option value="visualizer">Visualizer</option>
                <option value="closeup">Host Close-up</option>
              </select>
            </label>
          )}
          {cfg.action === 'camera' && (
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Camera angle</span>
              <select
                value={String(cfg.camera_mode ?? 'wide')}
                onChange={(e) => setCfg({ camera_mode: e.target.value })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              >
                <option value="wide">Wide shot</option>
                <option value="closeup">Close-up</option>
                <option value="twoshot">Two-shot</option>
              </select>
            </label>
          )}
        </div>
      )}

      {node.type === 'action_add_segment' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Type</span>
              <select
                value={String(cfg.segment_type ?? 'news')}
                onChange={(e) => setCfg({ segment_type: e.target.value })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              >
                <option value="news">News</option>
                <option value="intro">Intro</option>
                <option value="interview">Interview</option>
                <option value="outro">Outro</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Duration (sec)</span>
              <input
                type="number"
                min={5}
                max={600}
                value={Number(cfg.duration ?? 26)}
                onChange={(e) => setCfg({ duration: Number(e.target.value) })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Spoken script template</span>
            <textarea
              rows={3}
              value={String(cfg.script ?? '')}
              onChange={(e) => setCfg({ script: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('script')}
          </label>
        </div>
      )}

      {node.type === 'action_send_chat' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Sender name</span>
            <input
              type="text"
              value={String(cfg.author ?? 'Jacobi Studio')}
              onChange={(e) => setCfg({ author: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Chat message</span>
            <textarea
              rows={2}
              value={String(cfg.text ?? '')}
              onChange={(e) => setCfg({ text: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('text')}
          </label>
        </div>
      )}

      {node.type === 'action_chart_rollover' && (
        <p className="text-xs text-[#4A586E] bg-[#FAF7F2] border border-[#E4DAC9] rounded-xl p-3">
          Snapshots current votes into the weekly Top 100 chart and exposes{' '}
          <code className="font-mono text-[10px]">last.week_id</code>,{' '}
          <code className="font-mono text-[10px]">last.total_tracks</code>, and{' '}
          <code className="font-mono text-[10px]">last.total_votes</code>.
        </p>
      )}

      {node.type === 'action_http_request' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Method</span>
              <select
                value={String(cfg.method ?? 'POST')}
                onChange={(e) => setCfg({ method: e.target.value })}
                className="studio-input w-full rounded-xl px-2 py-2 text-xs bg-white"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
              </select>
            </label>
            <label className="block space-y-1 col-span-2">
              <span className="text-[11px] font-bold text-[#4A586E]">Target HTTPS URL</span>
              <input
                type="url"
                value={String(cfg.url ?? '')}
                onChange={(e) => setCfg({ url: e.target.value })}
                placeholder="https://discord.com/api/webhooks/..."
                className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
              />
            </label>
          </div>
          {cfg.method !== 'GET' && (
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">JSON Body template</span>
              <textarea
                rows={4}
                value={String(cfg.body_template ?? '')}
                onChange={(e) => setCfg({ body_template: e.target.value })}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs font-mono bg-white"
              />
              {renderVarChips('body_template')}
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={String(cfg.custom_header_name ?? '')}
              onChange={(e) => setCfg({ custom_header_name: e.target.value })}
              placeholder="Header (optional)"
              className="studio-input rounded-xl px-2.5 py-1.5 text-[11px] bg-white"
            />
            <input
              type="password"
              value={String(cfg.custom_header_value ?? '')}
              onChange={(e) => setCfg({ custom_header_value: e.target.value })}
              placeholder="Header value"
              className="studio-input rounded-xl px-2.5 py-1.5 text-[11px] bg-white"
            />
          </div>
          <p className="text-[10px] text-[#697586]">
            Leave URL empty to skip this step cleanly. Local and private network URLs are automatically blocked.
          </p>
        </div>
      )}

      {node.type === 'action_host_spotlight' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Selection mode</span>
            <select
              value={String(cfg.mode ?? 'rotate')}
              onChange={(e) => setCfg({ mode: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            >
              <option value="rotate">Rotate through all Studio A hosts</option>
              <option value="specific">Pick a specific host by slug</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">
              Host slug (optional — e.g. lily-cobi, zara-cobi, maya-cobi)
            </span>
            <input
              type="text"
              value={String(cfg.host_slug ?? '')}
              onChange={(e) => setCfg({ host_slug: e.target.value })}
              placeholder="Leave empty to rotate automatically"
              className="studio-input w-full rounded-xl px-3 py-2 text-xs font-mono bg-white"
            />
          </label>
          <p className="text-[10px] text-[#697586] bg-[#FEF6E7] border border-[#F0CF95] rounded-xl p-2.5">
            Exposes <code className="font-mono">{'{{host.name}}'}</code>, <code className="font-mono">{'{{host.role}}'}</code>,{' '}
            <code className="font-mono">{'{{host.profile_url}}'}</code>, <code className="font-mono">{'{{host.avatar_url}}'}</code>, and{' '}
            <code className="font-mono">{'{{last.text}}'}</code> to the next steps.
          </p>
        </div>
      )}

      {node.type === 'action_create_campaign' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Campaign name</span>
            <input
              type="text"
              value={String(cfg.name ?? '')}
              onChange={(e) => setCfg({ name: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('name')}
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Objective</span>
            <textarea
              rows={2}
              value={String(cfg.objective ?? '')}
              onChange={(e) => setCfg({ objective: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Campaign status</span>
            <select
              value={String(cfg.status ?? 'active')}
              onChange={(e) => setCfg({ status: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            >
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="paused">Paused</option>
            </select>
          </label>
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Target platforms</span>
            <div className="flex flex-wrap gap-1.5">
              {SOCIAL_PLATFORMS.map((p) => {
                const list = Array.isArray(cfg.platforms) ? (cfg.platforms as string[]) : ['instagram', 'facebook', 'x'];
                const active = list.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      const next = active ? list.filter((x) => x !== p.id) : [...list, p.id];
                      setCfg({ platforms: next.length > 0 ? next : ['instagram'] });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                      active ? 'bg-[#C84B31] text-white' : 'bg-white border border-[#DDD2C0] text-[#4A586E]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {node.type === 'action_ai_agency_pack' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Topic / source brief</span>
            <textarea
              rows={3}
              value={String(cfg.topic ?? '')}
              onChange={(e) => setCfg({ topic: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('topic')}
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Brand voice / tone</span>
            <input
              type="text"
              value={String(cfg.tone ?? '')}
              onChange={(e) => setCfg({ tone: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Link URL (optional)</span>
            <input
              type="text"
              value={String(cfg.link_url ?? '')}
              onChange={(e) => setCfg({ link_url: e.target.value })}
              placeholder="/news?story={{post.slug}}"
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <p className="text-[10px] text-[#697586] bg-[#FEF6E7] border border-[#F0CF95] rounded-xl p-2.5">
            Writes tailored captions for Instagram, Facebook, LinkedIn, X, TikTok &amp; YouTube and passes them directly to the next Social Publish step.
          </p>
        </div>
      )}

      {node.type === 'action_social_publish' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Publishing mode</span>
              <select
                value={String(cfg.mode ?? 'draft')}
                onChange={(e) => setCfg({ mode: e.target.value })}
                className="studio-input w-full rounded-xl px-2.5 py-2 text-xs bg-white"
              >
                <option value="draft">Save in Approval Queue (Draft)</option>
                <option value="scheduled">Schedule Auto-Publish</option>
                <option value="publish_now">Publish Direct Now</option>
              </select>
            </label>
            {cfg.mode === 'scheduled' && (
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[#4A586E]">Delay (minutes)</span>
                <input
                  type="number"
                  min={1}
                  max={10080}
                  value={Number(cfg.schedule_delay_minutes ?? 30)}
                  onChange={(e) => setCfg({ schedule_delay_minutes: Number(e.target.value) })}
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
                />
              </label>
            )}
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Post title</span>
            <input
              type="text"
              value={String(cfg.title ?? '')}
              onChange={(e) => setCfg({ title: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            {renderVarChips('title')}
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Default caption (or uses AI Copy Pack)</span>
            <textarea
              rows={3}
              value={String(cfg.caption ?? '')}
              onChange={(e) => setCfg({ caption: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Link URL</span>
              <input
                type="text"
                value={String(cfg.link_url ?? '')}
                onChange={(e) => setCfg({ link_url: e.target.value })}
                className="studio-input w-full rounded-xl px-2.5 py-2 text-xs bg-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4A586E]">Media URL</span>
              <input
                type="text"
                value={String(cfg.media_url ?? '')}
                onChange={(e) => setCfg({ media_url: e.target.value })}
                className="studio-input w-full rounded-xl px-2.5 py-2 text-xs bg-white"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Hashtags (comma-separated)</span>
            <input
              type="text"
              value={String(cfg.hashtags ?? '')}
              onChange={(e) => setCfg({ hashtags: e.target.value })}
              placeholder="JacobiMusicTV, StudioA, NewMusic"
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
          </label>
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-[#4A586E]">Publish channels</span>
            <div className="flex flex-wrap gap-1.5">
              {SOCIAL_PLATFORMS.map((p) => {
                const list = Array.isArray(cfg.platforms)
                  ? (cfg.platforms as string[])
                  : ['instagram', 'facebook', 'linkedin', 'x'];
                const active = list.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      const next = active ? list.filter((x) => x !== p.id) : [...list, p.id];
                      setCfg({ platforms: next.length > 0 ? next : ['instagram'] });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                      active ? 'bg-[#1D2C47] text-white' : 'bg-white border border-[#DDD2C0] text-[#4A586E]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
