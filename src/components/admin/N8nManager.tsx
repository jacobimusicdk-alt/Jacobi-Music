import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import type {
  N8nApiKey,
  N8nDeliveryLog,
  N8nEventType,
  N8nScope,
  N8nWebhook,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface N8nManagerProps {
  token: string;
}

const EVENT_OPTIONS: { id: N8nEventType; label: string }[] = [
  { id: '*', label: 'All events (*)' },
  { id: 'post.published', label: 'post.published' },
  { id: 'post.scheduled', label: 'post.scheduled' },
  { id: 'post.created', label: 'post.created' },
  { id: 'post.updated', label: 'post.updated' },
  { id: 'post.deleted', label: 'post.deleted' },
  { id: 'show.published', label: 'show.published' },
  { id: 'show.live', label: 'show.live' },
  { id: 'track.voted', label: 'track.voted' },
  { id: 'chat.message', label: 'chat.message' },
];

const SCOPE_OPTIONS: { id: N8nScope; label: string }[] = [
  { id: 'posts:read', label: 'Read posts' },
  { id: 'posts:write', label: 'Create/update posts' },
  { id: 'shows:read', label: 'Read shows' },
  { id: 'live:control', label: 'Live control (banner/camera/play)' },
];

export function N8nManager({ token }: N8nManagerProps) {
  const [webhooks, setWebhooks] = useState<N8nWebhook[]>([]);
  const [logs, setLogs] = useState<N8nDeliveryLog[]>([]);
  const [apiKeys, setApiKeys] = useState<N8nApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Webhook form state
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whSecret, setWhSecret] = useState('');
  const [whEvents, setWhEvents] = useState<N8nEventType[]>(['post.published', 'show.live']);
  const [savingWh, setSavingWh] = useState(false);

  // API key form state
  const [keyName, setKeyName] = useState('');
  const [keyScopes, setKeyScopes] = useState<N8nScope[]>(['posts:read', 'posts:write', 'shows:read']);
  const [creatingKey, setCreatingKey] = useState(false);
  const [justCreatedKey, setJustCreatedKey] = useState<string | null>(null);

  const [testingId, setTestingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [whData, logData, keyData] = await Promise.all([
        studioApi.getN8nWebhooks(token),
        studioApi.getN8nLogs(token, 60),
        studioApi.getN8nApiKeys(token),
      ]);
      setWebhooks(whData);
      setLogs(logData);
      setApiKeys(keyData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load n8n settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(`${label} copied to clipboard.`);
    } catch {
      setError('Could not copy automatically — please select and copy the text manually.');
    }
  };

  const toggleEvent = (ev: N8nEventType) => {
    setWhEvents((prev) => {
      if (ev === '*') return ['*'];
      const withoutAll = prev.filter((item) => item !== '*');
      if (withoutAll.includes(ev)) {
        const next = withoutAll.filter((item) => item !== ev);
        return next.length > 0 ? next : ['post.published'];
      }
      return [...withoutAll, ev];
    });
  };

  const toggleScope = (scope: N8nScope) => {
    setKeyScopes((prev) => {
      if (prev.includes(scope)) {
        return prev.length === 1 ? prev : prev.filter((s) => s !== scope);
      }
      return [...prev, scope];
    });
  };

  const handleCreateWebhook = async (e: FormEvent) => {
    e.preventDefault();
    if (!whName.trim() || !whUrl.trim()) return;
    setSavingWh(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await studioApi.createN8nWebhook(
        {
          name: whName.trim(),
          url: whUrl.trim(),
          events: whEvents,
          signing_secret: whSecret.trim() || undefined,
          enabled: true,
        },
        token
      );
      setWebhooks((prev) => [created, ...prev]);
      setWhName('');
      setWhUrl('');
      setWhSecret('');
      setFeedback(`Webhook "${created.name}" created and ready for n8n.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create webhook.');
    } finally {
      setSavingWh(false);
    }
  };

  const handleToggleWebhook = async (wh: N8nWebhook) => {
    setError(null);
    try {
      const updated = await studioApi.updateN8nWebhook(wh.id, { enabled: !wh.enabled }, token);
      setWebhooks((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update webhook.');
    }
  };

  const handleDeleteWebhook = async (wh: N8nWebhook) => {
    setError(null);
    try {
      await studioApi.deleteN8nWebhook(wh.id, token);
      setWebhooks((prev) => prev.filter((w) => w.id !== wh.id));
      setFeedback('Webhook deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete webhook.');
    }
  };

  const handleTestWebhook = async (wh: N8nWebhook) => {
    setTestingId(wh.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.testN8nWebhook(wh.id, token);
      setWebhooks((prev) => prev.map((w) => (w.id === res.webhook.id ? res.webhook : w)));
      setLogs((prev) => [res.log, ...prev].slice(0, 60));
      if (res.log.ok) {
        setFeedback(`Test ping succeeded! HTTP ${res.log.status_code} (${res.log.duration_ms} ms).`);
      } else {
        setError(res.log.error_message || `Test ping failed (HTTP ${res.log.status_code ?? 'none'}).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test ping failed.');
    } finally {
      setTestingId(null);
    }
  };

  const handleCreateApiKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;
    setCreatingKey(true);
    setError(null);
    setFeedback(null);
    setJustCreatedKey(null);
    try {
      const res = await studioApi.createN8nApiKey(
        { name: keyName.trim(), scopes: keyScopes },
        token
      );
      setApiKeys((prev) => [res.api_key, ...prev]);
      setJustCreatedKey(res.plaintext_key);
      setKeyName('');
      setFeedback('API key created. Copy it now — it will only be shown once.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create API key.');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (key: N8nApiKey) => {
    setError(null);
    try {
      await studioApi.revokeN8nApiKey(key.id, token);
      setApiKeys((prev) => prev.map((k) => (k.id === key.id ? { ...k, revoked: true } : k)));
      setFeedback(`API key "${key.name}" has been revoked.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke API key.');
    }
  };

  const handleRetryLog = async (log: N8nDeliveryLog) => {
    setRetryingId(log.id);
    setError(null);
    try {
      const retried = await studioApi.retryN8nLog(log.id, token);
      setLogs((prev) => [retried, ...prev].slice(0, 60));
      setFeedback(
        retried.ok
          ? `Retry succeeded (HTTP ${retried.status_code}).`
          : `Retry failed: ${retried.error_message || retried.status_code}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setRetryingId(null);
    }
  };

  const sampleCurl = `curl -X POST "${origin}/api/n8n/inbound/posts" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: <YOUR_N8N_API_KEY>" \\
  -d '{"title":"New post from n8n","excerpt":"Automated draft","body":"Ready for review in the Control Room.","category":"News","channels":["web","instagram"],"status":"draft"}'`;

  return (
    <div className="space-y-5">
      {error && (
        <p className="text-xs text-[#B33922] bg-[#FCECE8] border border-[#F2C6BA] rounded-xl px-4 py-2.5">
          {error}
        </p>
      )}
      {feedback && (
        <p className="text-xs text-[#1E6B45] bg-[#E7F6EE] border border-[#B9E2CC] rounded-xl px-4 py-2.5 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </p>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* Outbound Webhooks */}
        <div className="studio-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-[#C84B31]" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#1D2C47]">
                  Outbound webhooks (Studio → n8n)
                </h2>
                <p className="text-[11px] text-[#697586]">
                  Sends signed JSON events to your n8n Webhook nodes (blocks local/private IPs).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="p-2 rounded-xl bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <form onSubmit={handleCreateWebhook} className="rounded-2xl bg-[#FAF7F2] border border-[#E4DAC9] p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                required
                placeholder="Name (e.g. Social Media Autopost)"
                className="studio-input rounded-xl px-3 py-2 text-xs bg-white"
              />
              <input
                type="password"
                value={whSecret}
                onChange={(e) => setWhSecret(e.target.value)}
                placeholder="Optional signing secret"
                className="studio-input rounded-xl px-3 py-2 text-xs bg-white"
              />
            </div>
            <input
              type="url"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              required
              placeholder="https://your-n8n-instance.com/webhook/jacobi-post"
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            <div className="flex flex-wrap gap-1.5">
              {EVENT_OPTIONS.map((ev) => {
                const active = whEvents.includes(ev.id);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => toggleEvent(ev.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#1D2C47] text-white'
                        : 'bg-white border border-[#DDD2C0] text-[#4A586E]'
                    }`}
                  >
                    {ev.label}
                  </button>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={savingWh}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingWh ? 'Adding...' : 'Add webhook'}</span>
            </button>
          </form>

          {loading ? (
            <p className="text-xs text-[#697586] py-3">Loading webhooks...</p>
          ) : webhooks.length === 0 ? (
            <p className="text-xs text-[#697586] py-3">
              No n8n webhooks configured yet. Paste a webhook URL from your n8n workflow above.
            </p>
          ) : (
            <div className="space-y-2.5">
              {webhooks.map((wh) => (
                <div
                  key={wh.id}
                  className="rounded-2xl bg-[#FAF7F2] border border-[#E4DAC9] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1D2C47] truncate">{wh.name}</p>
                      <p className="text-[11px] font-mono text-[#697586] truncate">{wh.url}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleWebhook(wh)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer shrink-0 ${
                        wh.enabled
                          ? 'bg-[#E7F6EE] text-[#1E6B45]'
                          : 'bg-[#ECE5D8] text-[#697586]'
                      }`}
                    >
                      {wh.enabled ? 'Active' : 'Disabled'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {wh.events.map((ev) => (
                      <span
                        key={ev}
                        className="px-1.5 py-0.5 rounded bg-white border border-[#E4DAC9] font-mono text-[#4A586E]"
                      >
                        {ev}
                      </span>
                    ))}
                    {wh.has_secret && (
                      <span className="px-1.5 py-0.5 rounded bg-[#FEF3DD] text-[#9A630A] font-semibold">
                        HMAC signed
                      </span>
                    )}
                    {wh.last_status !== null && (
                      <span className="text-[#697586]">Last HTTP: {wh.last_status}</span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleTestWebhook(wh)}
                      disabled={testingId === wh.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#1D2C47] text-white hover:bg-[#27395B] cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      <span>{testingId === wh.id ? 'Sending...' : 'Test ping'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteWebhook(wh)}
                      className="p-1.5 rounded-lg text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
                      title="Delete webhook"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Inbound API Keys + Endpoint Guide */}
        <div className="studio-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#C84B31]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#1D2C47]">
                Inbound API keys (n8n → Studio)
              </h2>
              <p className="text-[11px] text-[#697586]">
                Allow n8n to create posts, read shows, or control live banners/camera with a hashed key.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateApiKey} className="rounded-2xl bg-[#FAF7F2] border border-[#E4DAC9] p-4 space-y-3">
            <input
              type="text"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              required
              placeholder="Key name (e.g. n8n Production Workflow)"
              className="studio-input w-full rounded-xl px-3 py-2 text-xs bg-white"
            />
            <div className="flex flex-wrap gap-1.5">
              {SCOPE_OPTIONS.map((sc) => {
                const active = keyScopes.includes(sc.id);
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => toggleScope(sc.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#1D2C47] text-white'
                        : 'bg-white border border-[#DDD2C0] text-[#4A586E]'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={creatingKey}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{creatingKey ? 'Creating...' : 'Create API key'}</span>
            </button>
          </form>

          {justCreatedKey && (
            <div className="rounded-2xl bg-[#FEF3DD] border border-[#F2A634] p-3.5 space-y-2">
              <p className="text-[11px] font-bold text-[#9A630A]">
                Copy this key now — it is stored hashed and cannot be shown again:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono bg-white rounded-lg px-2.5 py-1.5 border border-[#E9CF9B] truncate text-[#1D2C47]">
                  {justCreatedKey}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(justCreatedKey, 'API key')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#1D2C47] text-white cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </button>
              </div>
            </div>
          )}

          {apiKeys.length > 0 && (
            <div className="divide-y divide-[#EDE5D8]">
              {apiKeys.map((k) => (
                <div key={k.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className={`text-xs font-bold truncate ${k.revoked ? 'text-[#8C7A65] line-through' : 'text-[#1D2C47]'}`}>
                      {k.name}{' '}
                      <span className="font-mono font-normal text-[10px] text-[#697586]">
                        ({k.key_prefix})
                      </span>
                    </p>
                    <p className="text-[10px] text-[#697586]">
                      {k.scopes.join(', ')}
                      {k.last_used_at ? ` · Last used: ${new Date(k.last_used_at).toLocaleString('en-US')}` : ''}
                    </p>
                  </div>
                  {k.revoked ? (
                    <span className="text-[10px] font-semibold text-[#8C7A65]">Revoked</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRevokeKey(k)}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-semibold text-[#B33922] bg-[#FCECE8] hover:bg-[#F7DBD3] cursor-pointer shrink-0"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Quick Reference for n8n HTTP Request Node */}
          <div className="rounded-2xl bg-[#152238] text-[#F6F2EA] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#F2A634]">n8n HTTP Request endpoints</p>
              <button
                type="button"
                onClick={() => void copyText(sampleCurl, 'cURL example')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copy cURL</span>
              </button>
            </div>
            <ul className="text-[11px] font-mono space-y-1 text-[#DCE3F0]">
              <li>GET /api/n8n/inbound/posts</li>
              <li>POST /api/n8n/inbound/posts</li>
              <li>PATCH /api/n8n/inbound/posts/:id</li>
              <li>GET /api/n8n/inbound/shows</li>
              <li>POST /api/n8n/inbound/live-control</li>
            </ul>
            <p className="text-[10px] text-[#A8B6CE]">
              Header: <code>X-API-Key: &lt;your_key&gt;</code> · Outbound webhooks are signed with{' '}
              <code>X-Jacobi-Signature: sha256=...</code>
            </p>
          </div>
        </div>
      </div>

      {/* Delivery Logs */}
      <div className="studio-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#C84B31]" />
            <h2 className="font-display text-lg font-bold text-[#1D2C47]">
              Delivery log ({logs.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Refresh log</span>
          </button>
        </div>

        {logs.length === 0 ? (
          <p className="text-xs text-[#697586] py-6 text-center">
            No n8n events recorded yet. Send a test ping or publish a post to see the log here.
          </p>
        ) : (
          <div className="divide-y divide-[#EDE5D8] max-h-[420px] overflow-y-auto pr-1">
            {logs.map((log) => {
              const isOpen = expandedLogId === log.id;
              return (
                <div key={log.id} className="py-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      className="flex items-center gap-2 min-w-0 cursor-pointer flex-1"
                      onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                    >
                      {log.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-[#1E6B45] shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#B33922] shrink-0" />
                      )}
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          log.direction === 'outbound'
                            ? 'bg-[#FEF3DD] text-[#9A630A]'
                            : 'bg-[#E8EEF9] text-[#1D2C47]'
                        }`}
                      >
                        {log.direction === 'outbound' ? 'OUT' : 'IN'}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#1D2C47] truncate">
                        {log.event}
                      </span>
                      <span className="text-[11px] text-[#697586] truncate hidden sm:inline">
                        {log.webhook_name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-[#697586] shrink-0">
                      <span className="font-mono">
                        {log.status_code !== null ? `HTTP ${log.status_code}` : 'ERR'}
                      </span>
                      <span>{log.duration_ms} ms</span>
                      <span>{new Date(log.created_at).toLocaleTimeString('en-US')}</span>
                      {log.direction === 'outbound' && log.webhook_id && (
                        <button
                          type="button"
                          onClick={() => void handleRetryLog(log)}
                          disabled={retryingId === log.id}
                          title="Retry delivery"
                          className="p-1.5 rounded-lg bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {log.error_message && (
                    <p className="text-[11px] text-[#B33922] pl-6">{log.error_message}</p>
                  )}

                  {isOpen && (
                    <div className="ml-6 rounded-xl bg-[#FAF7F2] border border-[#E4DAC9] p-3 space-y-2">
                      <p className="text-[10px] font-bold text-[#4A586E]">Payload JSON</p>
                      <pre className="text-[10px] font-mono text-[#1D2C47] overflow-x-auto max-h-40 whitespace-pre-wrap break-all">
                        {log.payload_json}
                      </pre>
                      {log.response_preview && (
                        <>
                          <p className="text-[10px] font-bold text-[#4A586E]">Response</p>
                          <pre className="text-[10px] font-mono text-[#4A586E] overflow-x-auto max-h-24 whitespace-pre-wrap break-all">
                            {log.response_preview}
                          </pre>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
