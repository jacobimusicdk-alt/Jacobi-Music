import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  FilePlus2,
  Filter,
  FolderKanban,
  Globe,
  History,
  LayoutTemplate,
  Megaphone,
  MessageSquare,
  Newspaper,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Share2,
  SkipForward,
  Sparkles,
  Trash2,
  Trophy,
  Type,
  Tv,
  Users,
  Webhook,
  Workflow,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  WorkflowDefinition,
  WorkflowNode,
  WorkflowNodeType,
  WorkflowRun,
  WorkflowStepTrace,
  WorkflowTemplate,
  WorkflowTriggerConfig,
  WorkflowTriggerType,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';
import { NodeInspector, TriggerInspector } from './WorkflowNodeInspector';
import { ACTION_NODE_CATALOG, TRIGGER_EVENTS, getCategoryStyles, getNodeMeta } from './workflowMeta';

interface AutomationHubProps {
  token: string;
}

type HubSubTab = 'builder' | 'runs';

function renderNodeIcon(type: WorkflowNodeType, className = 'w-4 h-4') {
  switch (type) {
    case 'condition':
      return <Filter className={className} />;
    case 'template':
      return <Type className={className} />;
    case 'delay':
      return <Clock className={className} />;
    case 'ai_transform':
      return <Sparkles className={className} />;
    case 'action_fetch_news':
      return <Newspaper className={className} />;
    case 'action_create_post':
      return <FilePlus2 className={className} />;
    case 'action_live_banner':
      return <Radio className={className} />;
    case 'action_live_control':
      return <Tv className={className} />;
    case 'action_add_segment':
      return <Play className={className} />;
    case 'action_send_chat':
      return <MessageSquare className={className} />;
    case 'action_chart_rollover':
      return <Trophy className={className} />;
    case 'action_http_request':
      return <Globe className={className} />;
    case 'action_host_spotlight':
      return <Users className={className} />;
    case 'action_create_campaign':
      return <FolderKanban className={className} />;
    case 'action_ai_agency_pack':
      return <Megaphone className={className} />;
    case 'action_social_publish':
      return <Share2 className={className} />;
    default:
      return <Zap className={className} />;
  }
}

function renderTriggerIcon(type: WorkflowTriggerType, className = 'w-4 h-4') {
  switch (type) {
    case 'event':
      return <Zap className={className} />;
    case 'schedule':
      return <Clock className={className} />;
    case 'webhook':
      return <Webhook className={className} />;
    default:
      return <Play className={className} />;
  }
}

function createNodeId(): string {
  return `n_${Math.random().toString(36).slice(2, 9)}`;
}

export function AutomationHub({ token }: AutomationHubProps) {
  const [subTab, setSubTab] = useState<HubSubTab>('builder');
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftTriggerType, setDraftTriggerType] = useState<WorkflowTriggerType>('event');
  const [draftTriggerConfig, setDraftTriggerConfig] = useState<WorkflowTriggerConfig>({});
  const [draftNodes, setDraftNodes] = useState<WorkflowNode[]>([]);
  const [dirty, setDirty] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<'trigger' | string>('trigger');
  const [addMenuOpen, setAddMenuOpen] = useState<number | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [testPayloadOpen, setTestPayloadOpen] = useState(false);
  const [testPayloadText, setTestPayloadText] = useState('{}');
  const [lastTestRun, setLastTestRun] = useState<WorkflowRun | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [justGeneratedSecret, setJustGeneratedSecret] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.id === selectedId) ?? null,
    [workflows, selectedId]
  );

  const stepTraceMap = useMemo(() => {
    const map = new Map<string, WorkflowStepTrace>();
    if (!lastTestRun || lastTestRun.workflow_id !== selectedId) return map;
    for (const s of lastTestRun.steps) map.set(s.node_id, s);
    return map;
  }, [lastTestRun, selectedId]);

  const hydrateDraft = (wf: WorkflowDefinition) => {
    setDraftName(wf.name);
    setDraftDesc(wf.description);
    setDraftTriggerType(wf.trigger_type);
    setDraftTriggerConfig(wf.trigger_config ?? {});
    setDraftNodes(wf.nodes ?? []);
    setDirty(false);
    setSelectedNodeId('trigger');
    setAddMenuOpen(null);
    setJustGeneratedSecret(null);

    const sampleEv = TRIGGER_EVENTS.find((ev) => ev.id === wf.trigger_config?.event);
    setTestPayloadText(
      JSON.stringify(
        sampleEv?.sample ?? { title: 'Test Studio Announcement', body: 'Incoming payload from built-in test runner.' },
        null,
        2
      )
    );
  };

  const loadAll = async (preserveId?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const [wfList, tplList, runList] = await Promise.all([
        studioApi.getWorkflows(token),
        studioApi.getWorkflowTemplates(token),
        studioApi.getWorkflowRuns(token, { limit: 60 }),
      ]);
      setWorkflows(wfList);
      setTemplates(tplList);
      setRuns(runList);

      const targetId = preserveId ?? selectedId ?? wfList[0]?.id ?? null;
      const target = wfList.find((w) => w.id === targetId) ?? wfList[0] ?? null;
      if (target) {
        setSelectedId(target.id);
        hydrateDraft(target);
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load built-in automation engine.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const selectWorkflow = (wf: WorkflowDefinition) => {
    setSelectedId(wf.id);
    setLastTestRun(null);
    hydrateDraft(wf);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(`${label} copied to clipboard.`);
    } catch {
      setError('Could not copy automatically — please copy the value manually.');
    }
  };

  const handleSave = async (): Promise<WorkflowDefinition | null> => {
    if (!activeWorkflow) return null;
    if (!draftName.trim()) {
      setError('Workflow name cannot be empty.');
      return null;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.updateWorkflow(
        activeWorkflow.id,
        {
          name: draftName.trim(),
          description: draftDesc.trim(),
          trigger_type: draftTriggerType,
          trigger_config: draftTriggerConfig,
          nodes: draftNodes,
        },
        token
      );
      setWorkflows((prev) => prev.map((w) => (w.id === res.workflow.id ? res.workflow : w)));
      setDirty(false);
      if (res.webhook_secret) {
        setJustGeneratedSecret(res.webhook_secret);
      }
      setFeedback(`Saved "${res.workflow.name}".`);
      return res.workflow;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save workflow.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (wf: WorkflowDefinition) => {
    setError(null);
    try {
      const updated = await studioApi.toggleWorkflow(wf.id, !wf.enabled, token);
      setWorkflows((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      setFeedback(`"${updated.name}" is now ${updated.enabled ? 'active' : 'paused'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not toggle workflow.');
    }
  };

  const handleCreateBlank = async () => {
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.createWorkflow(
        {
          name: 'New Studio Workflow',
          description: 'Built-in automated flow — zero external tools required.',
          enabled: false,
          trigger_type: 'event',
          trigger_config: { event: 'post.published' },
          nodes: [
            {
              id: createNodeId(),
              type: 'action_send_chat',
              label: 'Post to Live Chat',
              config: { author: 'Jacobi Studio', text: '📰 New update: {{post.title}}' },
            },
          ],
        },
        token
      );
      setWorkflows((prev) => [res.workflow, ...prev]);
      setSelectedId(res.workflow.id);
      hydrateDraft(res.workflow);
      setFeedback('Created new blank workflow.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create workflow.');
    }
  };

  const handleCloneTemplate = async (tpl: WorkflowTemplate) => {
    setError(null);
    setFeedback(null);
    try {
      const clonedNodes: WorkflowNode[] = tpl.nodes.map((n) => ({
        ...n,
        id: n.id, // keep internal step references like {{steps.n_fetch.total_imported}} intact
      }));
      const res = await studioApi.createWorkflow(
        {
          name: tpl.name,
          description: tpl.description,
          enabled: false,
          trigger_type: tpl.trigger_type,
          trigger_config: tpl.trigger_config,
          nodes: clonedNodes,
        },
        token
      );
      setWorkflows((prev) => [res.workflow, ...prev]);
      setSelectedId(res.workflow.id);
      hydrateDraft(res.workflow);
      if (res.webhook_secret) {
        setJustGeneratedSecret(res.webhook_secret);
      }
      setTemplatesOpen(false);
      setFeedback(`Added template "${tpl.name}". Review the steps, then activate it.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clone template.');
    }
  };

  const handleDeleteWorkflow = async (wf: WorkflowDefinition) => {
    setError(null);
    try {
      await studioApi.deleteWorkflow(wf.id, token);
      const remaining = workflows.filter((w) => w.id !== wf.id);
      setWorkflows(remaining);
      if (selectedId === wf.id) {
        const next = remaining[0] ?? null;
        setSelectedId(next?.id ?? null);
        if (next) hydrateDraft(next);
      }
      setFeedback(`Deleted "${wf.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete workflow.');
    }
  };

  const handleRotateSecret = async () => {
    if (!activeWorkflow) return;
    setError(null);
    try {
      const res = await studioApi.rotateWorkflowSecret(activeWorkflow.id, token);
      setWorkflows((prev) => prev.map((w) => (w.id === res.workflow.id ? res.workflow : w)));
      setDraftTriggerConfig(res.workflow.trigger_config);
      setJustGeneratedSecret(res.webhook_secret);
      setFeedback('Generated new webhook secret. Copy it now.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rotate webhook secret.');
    }
  };

  const handleRunTest = async () => {
    if (!activeWorkflow) return;
    if (dirty) {
      const saved = await handleSave();
      if (!saved) return;
    }

    let payload: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(testPayloadText || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        payload = parsed as Record<string, unknown>;
      }
    } catch {
      setError('Test payload must be valid JSON.');
      return;
    }

    setRunning(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.runWorkflow(activeWorkflow.id, payload, token);
      setLastTestRun(res.run);
      setWorkflows((prev) => prev.map((w) => (w.id === res.workflow.id ? res.workflow : w)));
      setRuns((prev) => [res.run, ...prev].slice(0, 60));
      if (res.run.status === 'success') {
        setFeedback(`Workflow finished cleanly in ${res.run.duration_ms} ms!`);
      } else if (res.run.status === 'skipped') {
        setFeedback(`Workflow stopped at a condition/optional step (${res.run.duration_ms} ms).`);
      } else {
        setError(`Workflow stopped with an error: ${res.run.error_message}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run workflow.');
    } finally {
      setRunning(false);
    }
  };

  const addNodeAt = (type: WorkflowNodeType, index: number) => {
    const meta = getNodeMeta(type);
    const newNode: WorkflowNode = {
      id: createNodeId(),
      type,
      label: meta.label,
      config: { ...meta.defaultConfig },
    };
    const next = [...draftNodes];
    next.splice(index, 0, newNode);
    setDraftNodes(next);
    setSelectedNodeId(newNode.id);
    setAddMenuOpen(null);
    setDirty(true);
  };

  const moveNode = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= draftNodes.length) return;
    const next = [...draftNodes];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setDraftNodes(next);
    setDirty(true);
  };

  const updateNode = (updated: WorkflowNode) => {
    setDraftNodes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    setDirty(true);
  };

  const deleteNode = (nodeId: string) => {
    setDraftNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setSelectedNodeId('trigger');
    setDirty(true);
  };

  const selectedNode = useMemo(
    () => (selectedNodeId !== 'trigger' ? draftNodes.find((n) => n.id === selectedNodeId) ?? null : null),
    [draftNodes, selectedNodeId]
  );

  const activeCount = workflows.filter((w) => w.enabled).length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="studio-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#1D2C47] text-[#F2A634] flex items-center justify-center shrink-0">
            <Workflow className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#1D2C47]">
              Built-in 8n8 Agency Engine
            </h1>
            <p className="text-xs text-[#697586] mt-0.5">
              100% built-in visual workflow engine connecting hosts, news, campaigns, AI copy, and direct social publishing.{' '}
              <span className="font-semibold text-[#1E6B45]">{activeCount} active</span> of{' '}
              {workflows.length} flows.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#ECE5D8] p-1 gap-0.5">
            {(
              [
                { id: 'builder', label: 'Rules & Flows', icon: Workflow },
                { id: 'runs', label: `Run Log (${runs.length})`, icon: History },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    subTab === t.id ? 'bg-white text-[#1D2C47] shadow-sm' : 'text-[#4A586E] hover:text-[#1D2C47]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div className="text-xs text-[#B33922] bg-[#FCECE8] border border-[#F2C6BA] rounded-xl px-4 py-2.5 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {feedback && (
        <div className="text-xs text-[#1E6B45] bg-[#E7F6EE] border border-[#B9E2CC] rounded-xl px-4 py-2.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SUB-TAB 1: VISUAL WORKFLOW BUILDER */}
      {subTab === 'builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT RAIL: Workflow List */}
          <aside className="xl:col-span-3 studio-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#1D2C47]">Flows</h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTemplatesOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
                  title="Browse starter templates"
                >
                  <LayoutTemplate className="w-3 h-3" />
                  Templates
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateBlank()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold studio-btn-amber cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  New
                </button>
              </div>
            </div>

            {loading ? (
              <p className="text-xs text-[#697586] py-6 text-center">Loading workflows...</p>
            ) : workflows.length === 0 ? (
              <div className="text-center py-6 space-y-2">
                <p className="text-xs text-[#697586]">No workflows yet.</p>
                <button
                  type="button"
                  onClick={() => setTemplatesOpen(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer"
                >
                  Pick a template
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-0.5">
                {workflows.map((wf) => {
                  const isActive = wf.id === selectedId;
                  return (
                    <div
                      key={wf.id}
                      onClick={() => selectWorkflow(wf)}
                      className={`rounded-2xl p-3 border transition-all cursor-pointer space-y-2 ${
                        isActive
                          ? 'bg-[#1D2C47] border-[#1D2C47] text-white shadow-md'
                          : 'bg-[#FAF7F2] border-[#E4DAC9] text-[#1D2C47] hover:border-[#C8B9A0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold leading-snug line-clamp-2">{wf.name}</p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleEnabled(wf);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 cursor-pointer ${
                            wf.enabled
                              ? 'bg-[#1E6B45] text-white'
                              : isActive
                                ? 'bg-white/15 text-[#DCE3F0]'
                                : 'bg-[#E4DAC9] text-[#697586]'
                          }`}
                        >
                          {wf.enabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <div className={`flex items-center justify-between text-[10px] ${isActive ? 'text-[#C5D1E6]' : 'text-[#697586]'}`}>
                        <span className="inline-flex items-center gap-1 uppercase font-mono">
                          {renderTriggerIcon(wf.trigger_type, 'w-3 h-3')}
                          {wf.trigger_type}
                        </span>
                        <span>{wf.run_count} runs</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>

          {/* CENTER: Visual Node Canvas */}
          <section className="xl:col-span-5 studio-card rounded-3xl p-5 space-y-4">
            {!activeWorkflow ? (
              <div className="py-20 text-center space-y-3">
                <Workflow className="w-8 h-8 text-[#C8B9A0] mx-auto" />
                <p className="text-sm font-semibold text-[#1D2C47]">Select or create a workflow</p>
                <p className="text-xs text-[#697586]">
                  Chain triggers, conditions, Gemini AI, RSS newsroom, live banners, and HTTP webhooks visually.
                </p>
              </div>
            ) : (
              <>
                {/* Canvas Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDE5D8]">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-[#1D2C47] truncate">
                      {draftName || activeWorkflow.name}
                    </h2>
                    <p className="text-[10px] text-[#697586]">
                      {draftNodes.length} steps · {activeWorkflow.enabled ? 'Live & listening' : 'Paused (draft)'}
                      {dirty ? ' · Unsaved changes' : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saving || !dirty}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1D2C47] text-white hover:bg-[#27395B] cursor-pointer disabled:opacity-40"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {saving ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRunTest()}
                      disabled={running}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {running ? 'Running...' : 'Test run'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteWorkflow(activeWorkflow)}
                      className="p-1.5 rounded-xl text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
                      title="Delete workflow"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Optional Test Payload Drawer */}
                <div className="flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTestPayloadOpen((v) => !v)}
                    className="text-[#4A586E] hover:text-[#1D2C47] font-semibold cursor-pointer underline-offset-2 hover:underline"
                  >
                    {testPayloadOpen ? 'Hide test JSON payload' : 'Edit test JSON payload'}
                  </button>
                  {lastTestRun && lastTestRun.workflow_id === selectedId && (
                    <span className="font-mono text-[10px] text-[#697586]">
                      Last test: {lastTestRun.status.toUpperCase()} ({lastTestRun.duration_ms} ms)
                    </span>
                  )}
                </div>

                {testPayloadOpen && (
                  <textarea
                    rows={5}
                    value={testPayloadText}
                    onChange={(e) => setTestPayloadText(e.target.value)}
                    className="studio-input w-full rounded-2xl px-3 py-2 text-[11px] font-mono bg-[#FAF7F2]"
                  />
                )}

                {/* Interactive Vertical Node Pipeline */}
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DAC9] p-4 sm:p-5 flex flex-col items-center">
                  {/* START TRIGGER NODE */}
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId('trigger')}
                    className={`w-full max-w-sm rounded-2xl p-3.5 border-2 text-left transition-all cursor-pointer ${
                      selectedNodeId === 'trigger'
                        ? 'bg-[#FFF9ED] border-[#F2A634] shadow-md'
                        : 'bg-white border-[#E4DAC9] hover:border-[#F2A634]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#F2A634] text-[#1D2C47] flex items-center justify-center shrink-0">
                        {renderTriggerIcon(draftTriggerType, 'w-4 h-4')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#9A630A]">
                          Trigger · {draftTriggerType}
                        </span>
                        <p className="text-xs font-bold text-[#1D2C47] truncate">
                          {draftTriggerType === 'event'
                            ? TRIGGER_EVENTS.find((e) => e.id === draftTriggerConfig.event)?.label || draftTriggerConfig.event
                            : draftTriggerType === 'schedule'
                              ? `Every ${draftTriggerConfig.interval_minutes ?? 60} min`
                              : draftTriggerType === 'webhook'
                                ? `/api/workflows/hook/${draftTriggerConfig.webhook_slug || '...'}`
                                : 'Manual one-click trigger'}
                        </p>
                      </div>
                    </div>
                  </button>

                  {/* Connector + Insert at 0 */}
                  <div className="flex flex-col items-center">
                    <div className="w-0.5 h-5 bg-[#CFC2AE]" />
                    <button
                      type="button"
                      onClick={() => setAddMenuOpen(addMenuOpen === 0 ? null : 0)}
                      className="w-6 h-6 rounded-full bg-white border border-[#C8B9A0] hover:bg-[#1D2C47] hover:text-white hover:border-[#1D2C47] text-[#4A586E] flex items-center justify-center transition-colors cursor-pointer"
                      title="Insert step here"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-0.5 h-5 bg-[#CFC2AE]" />
                  </div>

                  {addMenuOpen === 0 && (
                    <AddStepPicker onPick={(t) => addNodeAt(t, 0)} onClose={() => setAddMenuOpen(null)} />
                  )}

                  {/* ACTION / LOGIC / AI NODES */}
                  {draftNodes.map((node, idx) => {
                    const meta = getNodeMeta(node.type);
                    const styles = getCategoryStyles(meta.category);
                    const isSelected = selectedNodeId === node.id;
                    const trace = stepTraceMap.get(node.id);
                    const insertPos = idx + 1;

                    return (
                      <div key={node.id} className="w-full flex flex-col items-center">
                        <div
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`w-full max-w-sm rounded-2xl p-3.5 border-2 transition-all cursor-pointer ${
                            isSelected
                              ? `${styles.bg} ${styles.border} shadow-md ring-2 ring-[#1D2C47]/10`
                              : `bg-white border-[#E4DAC9] hover:border-[#C8B9A0]`
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${styles.badge}`}>
                              {renderNodeIcon(node.type, 'w-4 h-4')}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className={`text-[9px] font-bold uppercase tracking-wider ${styles.iconText}`}>
                                  {idx + 1}. {meta.label}
                                </span>
                                <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={() => moveNode(idx, -1)}
                                    disabled={idx === 0}
                                    className="p-0.5 rounded hover:bg-black/5 disabled:opacity-25 cursor-pointer"
                                    title="Move up"
                                  >
                                    <ArrowUp className="w-3 h-3 text-[#4A586E]" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveNode(idx, 1)}
                                    disabled={idx === draftNodes.length - 1}
                                    className="p-0.5 rounded hover:bg-black/5 disabled:opacity-25 cursor-pointer"
                                    title="Move down"
                                  >
                                    <ArrowDown className="w-3 h-3 text-[#4A586E]" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-xs font-bold text-[#1D2C47] truncate">{node.label}</p>
                              {trace && (
                                <div className="mt-2 pt-2 border-t border-black/10 space-y-1">
                                  <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                                    {trace.status === 'success' && (
                                      <CheckCircle2 className="w-3 h-3 text-[#1E6B45]" />
                                    )}
                                    {trace.status === 'error' && (
                                      <XCircle className="w-3 h-3 text-[#B33922]" />
                                    )}
                                    {trace.status === 'skipped' && (
                                      <SkipForward className="w-3 h-3 text-[#697586]" />
                                    )}
                                    <span className="capitalize">{trace.status}</span>
                                    <span className="font-mono text-[#697586]">· {trace.duration_ms} ms</span>
                                  </div>
                                  {trace.error_message && (
                                    <p className="text-[10px] text-[#B33922] break-words">{trace.error_message}</p>
                                  )}
                                  {trace.output_preview && (
                                    <pre className="text-[9px] font-mono bg-white/80 rounded-lg p-1.5 max-h-20 overflow-y-auto whitespace-pre-wrap break-all text-[#1D2C47]">
                                      {trace.output_preview}
                                    </pre>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-center">
                          <div className="w-0.5 h-5 bg-[#CFC2AE]" />
                          <button
                            type="button"
                            onClick={() => setAddMenuOpen(addMenuOpen === insertPos ? null : insertPos)}
                            className="w-6 h-6 rounded-full bg-white border border-[#C8B9A0] hover:bg-[#1D2C47] hover:text-white hover:border-[#1D2C47] text-[#4A586E] flex items-center justify-center transition-colors cursor-pointer"
                            title="Add next step"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          {idx < draftNodes.length - 1 && <div className="w-0.5 h-5 bg-[#CFC2AE]" />}
                        </div>

                        {addMenuOpen === insertPos && (
                          <div className="mt-3 w-full flex justify-center">
                            <AddStepPicker
                              onPick={(t) => addNodeAt(t, insertPos)}
                              onClose={() => setAddMenuOpen(null)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* RIGHT: Node Inspector */}
          <aside className="xl:col-span-4 studio-card rounded-3xl p-5">
            {!activeWorkflow ? (
              <p className="text-xs text-[#697586] py-8 text-center">
                Pick a workflow on the left to inspect its trigger and steps.
              </p>
            ) : selectedNodeId === 'trigger' || !selectedNode ? (
              <TriggerInspector
                name={draftName}
                description={draftDesc}
                triggerType={draftTriggerType}
                triggerConfig={draftTriggerConfig}
                hasWebhookSecret={activeWorkflow.has_webhook_secret}
                webhookSecretPreview={activeWorkflow.webhook_secret_preview}
                justGeneratedSecret={justGeneratedSecret}
                origin={origin}
                onChangeName={(v) => {
                  setDraftName(v);
                  setDirty(true);
                }}
                onChangeDescription={(v) => {
                  setDraftDesc(v);
                  setDirty(true);
                }}
                onChangeTriggerType={(t) => {
                  setDraftTriggerType(t);
                  setDirty(true);
                }}
                onChangeTriggerConfig={(cfg) => {
                  setDraftTriggerConfig(cfg);
                  setDirty(true);
                }}
                onRotateSecret={() => void handleRotateSecret()}
                onCopy={(txt, lbl) => void handleCopy(txt, lbl)}
              />
            ) : (
              <NodeInspector
                node={selectedNode}
                onChange={updateNode}
                onDelete={() => deleteNode(selectedNode.id)}
              />
            )}
          </aside>
        </div>
      )}

      {/* SUB-TAB 2: EXECUTION HISTORY */}
      {subTab === 'runs' && (
        <div className="studio-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#C84B31]" />
              <h2 className="font-display text-lg font-bold text-[#1D2C47]">
                Workflow Execution Log ({runs.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void loadAll(selectedId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Refresh
            </button>
          </div>

          {runs.length === 0 ? (
            <p className="text-xs text-[#697586] py-8 text-center">
              No workflow runs yet. Click &ldquo;Test run&rdquo; on any workflow or trigger a studio event.
            </p>
          ) : (
            <div className="divide-y divide-[#EDE5D8] max-h-[560px] overflow-y-auto pr-1">
              {runs.map((run) => {
                const isOpen = expandedRunId === run.id;
                return (
                  <div key={run.id} className="py-3 space-y-2">
                    <div
                      onClick={() => setExpandedRunId(isOpen ? null : run.id)}
                      className="flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {run.status === 'success' && <CheckCircle2 className="w-4 h-4 text-[#1E6B45] shrink-0" />}
                        {run.status === 'error' && <XCircle className="w-4 h-4 text-[#B33922] shrink-0" />}
                        {run.status === 'skipped' && <SkipForward className="w-4 h-4 text-[#697586] shrink-0" />}
                        <span className="text-xs font-bold text-[#1D2C47] truncate">{run.workflow_name}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#ECE5D8] text-[#4A586E]">
                          {run.trigger_event}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#697586] shrink-0">
                        <span className="font-mono">{run.duration_ms} ms</span>
                        <span>{new Date(run.started_at).toLocaleString('en-US')}</span>
                      </div>
                    </div>

                    {run.error_message && (
                      <p className="text-[11px] text-[#B33922] pl-6">{run.error_message}</p>
                    )}

                    {isOpen && (
                      <div className="ml-6 space-y-2">
                        {run.steps.map((s) => (
                          <div
                            key={`${run.id}_${s.node_id}`}
                            className="rounded-xl bg-[#FAF7F2] border border-[#E4DAC9] p-3 space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-[#1D2C47]">{s.label}</span>
                              <span className="font-mono text-[10px] text-[#697586]">
                                {s.status} · {s.duration_ms} ms
                              </span>
                            </div>
                            {s.error_message && <p className="text-[10px] text-[#B33922]">{s.error_message}</p>}
                            {s.output_preview && (
                              <pre className="text-[10px] font-mono text-[#4A586E] overflow-x-auto max-h-28 whitespace-pre-wrap break-all">
                                {s.output_preview}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TEMPLATES MODAL */}
      {templatesOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#F6F2EA] rounded-3xl border border-[#E4DAC9] max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1D2C47]">
                  Ready-to-use Autopost Rule Templates
                </h2>
                <p className="text-xs text-[#697586]">
                  Built-in automation scenarios for Jacobi Music TV — click any template to add it.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplatesOpen(false)}
                className="p-2 rounded-xl bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="bg-white rounded-2xl border border-[#E4DAC9] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#ECE5D8] text-[#1D2C47] text-[10px] font-bold">
                        {tpl.category}
                      </span>
                      <span className="text-[10px] font-mono uppercase text-[#697586]">
                        {tpl.trigger_type} · {tpl.nodes.length} steps
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#1D2C47]">{tpl.name}</h3>
                    <p className="text-[11px] text-[#697586] leading-relaxed">{tpl.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCloneTemplate(tpl)}
                    className="w-full py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer"
                  >
                    Use template
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AddStepPicker({
  onPick,
  onClose,
}: {
  onPick: (type: WorkflowNodeType) => void;
  onClose: () => void;
}) {
  return (
    <div className="w-full max-w-md rounded-2xl bg-white border border-[#D4C7B2] shadow-lg p-3 space-y-2 mb-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-bold text-[#1D2C47]">Add a step</span>
        <button type="button" onClick={onClose} className="text-[#697586] hover:text-[#1D2C47] cursor-pointer">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-64 overflow-y-auto">
        {ACTION_NODE_CATALOG.map((entry) => {
          const styles = getCategoryStyles(entry.category);
          return (
            <button
              key={entry.type}
              type="button"
              onClick={() => onPick(entry.type)}
              className="flex items-start gap-2 p-2 rounded-xl border border-[#EDE5D8] hover:border-[#1D2C47] hover:bg-[#FAF7F2] text-left cursor-pointer transition-colors"
            >
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${styles.badge}`}>
                {renderNodeIcon(entry.type, 'w-3.5 h-3.5')}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-bold text-[#1D2C47] truncate">{entry.label}</span>
                <span className="block text-[9px] text-[#697586] line-clamp-2">{entry.shortDesc}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
