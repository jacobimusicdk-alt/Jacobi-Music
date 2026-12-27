import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Film,
  FolderOpen,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { newFilmId } from '../../lib/filmStudioDb';
import { videoEditorApi } from '../../lib/videoEditorApi';
import { editorDb } from '../../lib/videoEditorDb';
import {
  computeTimelineDuration,
  createEmptyTimeline,
  DEFAULT_CLIP_TRANSFORM,
  DEFAULT_COLOR_EFFECTS,
  getClipEffectiveDuration,
  type EditorAspectRatio,
  type EditorAssetDoc,
  type EditorAudioClip,
  type EditorCapabilities,
  type EditorFps,
  type EditorOverlayKind,
  type EditorProjectDoc,
  type EditorResolution,
  type EditorTextOverlay,
  type EditorTimelineState,
  type EditorVideoClip,
} from '../../types/videoEditor';
import { AdminGate } from '../admin/AdminGate';
import { EditorExportModal } from './EditorExportModal';
import { EditorInspector, type SelectedItem } from './EditorInspector';
import { EditorMediaLibrary } from './EditorMediaLibrary';
import { EditorPreviewMonitor } from './EditorPreviewMonitor';
import { EditorTimeline } from './EditorTimeline';

interface VideoEditorPageProps {
  onBackToStudio: () => void;
  onOpenAdmin: () => void;
  onOpenFilmStudio: () => void;
}

const MAX_HISTORY = 40;

export const VideoEditorPage: React.FC<VideoEditorPageProps> = ({
  onBackToStudio,
  onOpenAdmin,
  onOpenFilmStudio,
}) => {
  const { ready, token, isAdmin, user, adminEmail, authError } = useAuth();

  const [capabilities, setCapabilities] = useState<EditorCapabilities | null>(null);
  const [projects, setProjects] = useState<EditorProjectDoc[]>([]);
  const [assets, setAssets] = useState<EditorAssetDoc[]>([]);
  const [activeProject, setActiveProject] = useState<EditorProjectDoc | null>(null);
  const [projectTitle, setProjectTitle] = useState('Untitled Sequence');
  const [resolution, setResolution] = useState<EditorResolution>('1920x1080');
  const [fps, setFps] = useState<EditorFps>(30);
  const [aspectRatio, setAspectRatio] = useState<EditorAspectRatio>('16:9');

  const [timeline, setTimeline] = useState<EditorTimelineState>(() => createEmptyTimeline());
  const [undoStack, setUndoStack] = useState<EditorTimelineState[]>([]);
  const [redoStack, setRedoStack] = useState<EditorTimelineState[]>([]);
  const dragSnapshotRef = useRef<EditorTimelineState | null>(null);

  const [selected, setSelected] = useState<SelectedItem>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [masterMuted, setMasterMuted] = useState(false);
  const [previewRate, setPreviewRate] = useState(1);

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [banner, setBanner] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [recoveryDraft, setRecoveryDraft] = useState<{
    title: string;
    fps: EditorFps;
    resolution: EditorResolution;
    aspectRatio: EditorAspectRatio;
    timeline: EditorTimelineState;
    savedAt: string;
  } | null>(null);

  const recoveryKey = `jacobi_nle_recovery_${activeProject?.id || 'draft'}`;

  // Check for saved recovery draft on mount or project switch
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(recoveryKey);
      if (!raw) {
        setRecoveryDraft(null);
        return;
      }
      const parsed = JSON.parse(raw) as {
        title: string;
        fps: EditorFps;
        resolution: EditorResolution;
        aspectRatio: EditorAspectRatio;
        timeline: EditorTimelineState;
        savedAt: string;
      };
      if (parsed?.timeline && Array.isArray(parsed.timeline.videoClips)) {
        const hasContent =
          parsed.timeline.videoClips.length > 0 ||
          parsed.timeline.audioClips.length > 0 ||
          parsed.timeline.textOverlays.length > 0;
        setRecoveryDraft(hasContent ? parsed : null);
      }
    } catch {
      setRecoveryDraft(null);
    }
  }, [recoveryKey]);

  // Automatic debounced recovery autosave while editing
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          recoveryKey,
          JSON.stringify({
            title: projectTitle,
            fps,
            resolution,
            aspectRatio,
            timeline,
            savedAt: new Date().toISOString(),
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [dirty, recoveryKey, projectTitle, fps, resolution, aspectRatio, timeline]);

  const totalDuration = useMemo(() => computeTimelineDuration(timeline), [timeline]);

  const showNotice = useCallback((text: string) => {
    setBanner({ kind: 'info', text });
  }, []);

  const showError = useCallback((text: string) => {
    setBanner({ kind: 'error', text });
  }, []);

  // Auto-dismiss info banners
  useEffect(() => {
    if (!banner || banner.kind !== 'info') return;
    const t = window.setTimeout(() => setBanner(null), 4000);
    return () => window.clearTimeout(t);
  }, [banner]);

  const pushHistoryAndSet = useCallback(
    (updater: (prev: EditorTimelineState) => EditorTimelineState) => {
      setTimeline((prev) => {
        const next = updater(prev);
        setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), prev]);
        setRedoStack([]);
        setDirty(true);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), timeline]);
      setTimeline(previous);
      setDirty(true);
      return u.slice(0, -1);
    });
  }, [timeline]);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), timeline]);
      setTimeline(next);
      setDirty(true);
      return r.slice(0, -1);
    });
  }, [timeline]);

  // Initial load of capabilities, projects, and media assets
  const refreshLibrary = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const list = await editorDb.listAssets();
      setAssets(list);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not load media assets.');
    }
  }, [isAdmin, showError]);

  const refreshProjects = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const list = await editorDb.listProjects();
      setProjects(list);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not load editor projects.');
    }
  }, [isAdmin, showError]);

  useEffect(() => {
    if (!token || !isAdmin) return;
    void videoEditorApi.getCapabilities(token).then(setCapabilities).catch(() => {});
    void refreshProjects();
    void refreshLibrary();
  }, [token, isAdmin, refreshProjects, refreshLibrary]);

  // Smooth playback loop driven by requestAnimationFrame
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * previewRate;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        const limit = Math.max(0.5, totalDuration);
        if (next >= limit) {
          setIsPlaying(false);
          return limit;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, previewRate, totalDuration]);

  // Load a saved project into workspace
  const loadProject = (proj: EditorProjectDoc) => {
    try {
      const parsed = JSON.parse(proj.timelineJson) as EditorTimelineState;
      setActiveProject(proj);
      setProjectTitle(proj.title);
      setResolution(proj.resolution);
      setFps(proj.fps);
      setAspectRatio(proj.aspectRatio);
      setTimeline(parsed || createEmptyTimeline());
      setUndoStack([]);
      setRedoStack([]);
      setSelected(null);
      setCurrentTime(0);
      setIsPlaying(false);
      setDirty(false);
      setShowProjectsModal(false);
      showNotice(`Loaded project "${proj.title}".`);
    } catch {
      showError('Project timeline data could not be parsed.');
    }
  };

  const handleSaveProject = useCallback(async () => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      const timelineJson = JSON.stringify(timeline);
      const durationSec = computeTimelineDuration(timeline);
      if (activeProject) {
        await editorDb.updateProject(activeProject.id, {
          title: projectTitle.trim() || 'Untitled Sequence',
          fps,
          resolution,
          aspectRatio,
          timelineJson,
          durationSec,
        });
        setDirty(false);
        showNotice(`Saved "${projectTitle}".`);
      } else {
        const created = await editorDb.createProject({
          title: projectTitle.trim() || 'Untitled Sequence',
          description: '',
          fps,
          resolution,
          aspectRatio,
          timelineJson,
          durationSec,
        });
        setActiveProject(created);
        setDirty(false);
        showNotice(`Created & saved "${created.title}".`);
      }
      setRecoveryDraft(null);
      try {
        window.localStorage.removeItem(recoveryKey);
      } catch {
        // ignore
      }
      await refreshProjects();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  }, [isAdmin, activeProject, projectTitle, fps, resolution, aspectRatio, timeline, recoveryKey, refreshProjects, showNotice, showError]);

  const handleCreateNewProject = async () => {
    const name = newProjectTitle.trim() || 'Untitled Sequence';
    const empty = createEmptyTimeline();
    try {
      const created = await editorDb.createProject({
        title: name,
        description: '',
        fps,
        resolution,
        aspectRatio,
        timelineJson: JSON.stringify(empty),
        durationSec: 0,
      });
      setActiveProject(created);
      setProjectTitle(name);
      setTimeline(empty);
      setUndoStack([]);
      setRedoStack([]);
      setSelected(null);
      setCurrentTime(0);
      setDirty(false);
      setNewProjectTitle('');
      setShowProjectsModal(false);
      await refreshProjects();
      showNotice(`Created new project "${name}".`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to create project.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await editorDb.deleteProject(id);
      if (activeProject?.id === id) setActiveProject(null);
      await refreshProjects();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to delete project.');
    }
  };

  // Add Clips
  const addVideoToTrack = useCallback(
    (asset: EditorAssetDoc, track: 'v1' | 'v2', startOverride?: number) => {
      if (asset.kind === 'audio') return;
      pushHistoryAndSet((prev) => {
        const trackClips = prev.videoClips.filter((c) => c.track === track);
        const endCursor = trackClips.reduce(
          (acc, c) => Math.max(acc, c.startTime + getClipEffectiveDuration(c)),
          0
        );
        const dur = asset.kind === 'image' ? 5 : Math.max(0.5, asset.durationSec || 5);
        const clipKind: 'video' | 'image' = asset.kind === 'image' ? 'image' : 'video';
        const clip: EditorVideoClip = {
          id: newFilmId('vc'),
          assetId: asset.id,
          track,
          kind: clipKind,
          name: asset.name,
          url: asset.url,
          startTime: startOverride !== undefined ? startOverride : Number(endCursor.toFixed(2)),
          sourceDuration: dur,
          trimStart: 0,
          trimEnd: dur,
          speed: 1,
          reversed: false,
          volume: 1,
          muted: false,
          fadeIn: 0,
          fadeOut: 0,
          transitionOut: 'none',
          transitionDuration: 0.5,
          transform: { ...DEFAULT_CLIP_TRANSFORM },
          effects: { ...DEFAULT_COLOR_EFFECTS },
        };
        setSelected({ kind: 'video', id: clip.id });
        return { ...prev, videoClips: [...prev.videoClips, clip] };
      });
    },
    [pushHistoryAndSet]
  );

  const addAudioToTrack = useCallback(
    (asset: EditorAssetDoc, track: 'a1' | 'a2' | 'a3', startOverride?: number) => {
      pushHistoryAndSet((prev) => {
        const trackClips = prev.audioClips.filter((c) => c.track === track);
        const endCursor = trackClips.reduce(
          (acc, c) => Math.max(acc, c.startTime + Math.max(0.1, c.trimEnd - c.trimStart)),
          0
        );
        const dur = Math.max(0.5, asset.durationSec || 5);
        const clip: EditorAudioClip = {
          id: newFilmId('ac'),
          assetId: asset.id,
          track,
          name: asset.name,
          url: asset.url,
          startTime: startOverride !== undefined ? startOverride : Number(endCursor.toFixed(2)),
          sourceDuration: dur,
          trimStart: 0,
          trimEnd: dur,
          volume: track === 'a2' ? 0.55 : 1,
          muted: false,
          fadeIn: 0,
          fadeOut: 0,
        };
        setSelected({ kind: 'audio', id: clip.id });
        return { ...prev, audioClips: [...prev.audioClips, clip] };
      });
    },
    [pushHistoryAndSet]
  );

  const addTextOverlay = useCallback(
    (kind: EditorOverlayKind) => {
      const defaults: Record<EditorOverlayKind, Partial<EditorTextOverlay>> = {
        title: {
          text: 'JACOBI MUSIC TV',
          subtext: 'Original Production',
          position: 'center',
          animation: 'fade',
          fontSize: 56,
          bgBox: false,
          duration: 4,
        },
        lower_third: {
          text: 'Jesper Jacobi',
          subtext: 'Host & Executive Producer',
          position: 'lower_third',
          animation: 'slide_up',
          fontSize: 32,
          bgBox: true,
          bgOpacity: 0.72,
          duration: 5,
        },
        subtitle: {
          text: 'Enter subtitle dialogue here',
          subtext: '',
          position: 'bottom',
          animation: 'none',
          fontSize: 28,
          bgBox: true,
          bgOpacity: 0.75,
          duration: 3.5,
        },
        opening_credits: {
          text: 'A Studio A Film',
          subtext: 'Directed & Edited in JesperJacobi.com',
          position: 'center',
          animation: 'slide_up',
          fontSize: 40,
          bgBox: false,
          duration: 5,
        },
        end_credits: {
          text: 'THANK YOU FOR WATCHING\n\nExecutive Producer: Jesper Jacobi\nPost-Production: Jacobi Music TV Studio',
          subtext: '',
          position: 'center',
          animation: 'credits_scroll',
          fontSize: 30,
          bgBox: false,
          duration: 8,
        },
      };
      const cfg = defaults[kind];
      const ov: EditorTextOverlay = {
        id: newFilmId('tx'),
        kind,
        text: cfg.text || 'Title',
        subtext: cfg.subtext || '',
        startTime: Number(currentTime.toFixed(2)),
        duration: cfg.duration || 4,
        font: 'sans',
        fontSize: cfg.fontSize || 42,
        color: '#FFFFFF',
        bgBox: Boolean(cfg.bgBox),
        bgOpacity: cfg.bgOpacity ?? 0.65,
        position: cfg.position || 'center',
        animation: cfg.animation || 'fade',
      };
      pushHistoryAndSet((prev) => ({
        ...prev,
        textOverlays: [...prev.textOverlays, ov],
      }));
      setSelected({ kind: 'text', id: ov.id });
    },
    [currentTime, pushHistoryAndSet]
  );

  // Split, Merge, Duplicate, Delete
  const handleSplitSelected = useCallback(() => {
    if (!selected) return;
    if (selected.kind === 'video') {
      const clip = timeline.videoClips.find((c) => c.id === selected.id);
      if (!clip) return;
      const effDur = getClipEffectiveDuration(clip);
      const local = currentTime - clip.startTime;
      if (local <= 0.15 || local >= effDur - 0.15) {
        showError('Move the playhead inside the selected clip before splitting.');
        return;
      }
      const splitSource = clip.trimStart + local * clip.speed;
      const secondId = newFilmId('vc');
      pushHistoryAndSet((prev) => {
        const nextClips = prev.videoClips.flatMap((c) => {
          if (c.id !== clip.id) return [c];
          const first: EditorVideoClip = { ...c, trimEnd: Number(splitSource.toFixed(3)), transitionOut: 'none' };
          const second: EditorVideoClip = {
            ...c,
            id: secondId,
            startTime: Number(currentTime.toFixed(2)),
            trimStart: Number(splitSource.toFixed(3)),
          };
          return [first, second];
        });
        return { ...prev, videoClips: nextClips };
      });
      setSelected({ kind: 'video', id: secondId });
    } else if (selected.kind === 'audio') {
      const clip = timeline.audioClips.find((c) => c.id === selected.id);
      if (!clip) return;
      const dur = clip.trimEnd - clip.trimStart;
      const local = currentTime - clip.startTime;
      if (local <= 0.15 || local >= dur - 0.15) {
        showError('Move the playhead inside the selected audio clip before splitting.');
        return;
      }
      const splitSource = clip.trimStart + local;
      const secondId = newFilmId('ac');
      pushHistoryAndSet((prev) => ({
        ...prev,
        audioClips: prev.audioClips.flatMap((c) => {
          if (c.id !== clip.id) return [c];
          return [
            { ...c, trimEnd: Number(splitSource.toFixed(3)) },
            {
              ...c,
              id: secondId,
              startTime: Number(currentTime.toFixed(2)),
              trimStart: Number(splitSource.toFixed(3)),
            },
          ];
        }),
      }));
      setSelected({ kind: 'audio', id: secondId });
    }
  }, [selected, timeline, currentTime, pushHistoryAndSet, showError]);

  const handleMergeSelected = useCallback(() => {
    if (selected?.kind !== 'video') return;
    const clip = timeline.videoClips.find((c) => c.id === selected.id);
    if (!clip) return;
    const next = timeline.videoClips
      .filter((c) => c.track === clip.track && c.id !== clip.id && c.startTime >= clip.startTime)
      .sort((a, b) => a.startTime - b.startTime)[0];
    if (!next) {
      showError('No subsequent clip on the same track to merge with.');
      return;
    }
    if (next.url !== clip.url) {
      showError('Only adjacent segments from the same source media can be merged directly. Otherwise export to flatten.');
      return;
    }
    pushHistoryAndSet((prev) => ({
      ...prev,
      videoClips: prev.videoClips
        .filter((c) => c.id !== next.id)
        .map((c) =>
          c.id === clip.id
            ? { ...c, trimEnd: Math.max(c.trimEnd, next.trimEnd) }
            : c
        ),
    }));
    showNotice('Merged clip segments.');
  }, [selected, timeline, pushHistoryAndSet, showError, showNotice]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selected) return;
    if (selected.kind === 'video') {
      const clip = timeline.videoClips.find((c) => c.id === selected.id);
      if (!clip) return;
      const copy: EditorVideoClip = {
        ...clip,
        id: newFilmId('vc'),
        startTime: Number((clip.startTime + getClipEffectiveDuration(clip)).toFixed(2)),
        transform: { ...clip.transform },
        effects: { ...clip.effects },
      };
      pushHistoryAndSet((prev) => ({ ...prev, videoClips: [...prev.videoClips, copy] }));
      setSelected({ kind: 'video', id: copy.id });
    } else if (selected.kind === 'audio') {
      const clip = timeline.audioClips.find((c) => c.id === selected.id);
      if (!clip) return;
      const copy: EditorAudioClip = {
        ...clip,
        id: newFilmId('ac'),
        startTime: Number((clip.startTime + (clip.trimEnd - clip.trimStart)).toFixed(2)),
      };
      pushHistoryAndSet((prev) => ({ ...prev, audioClips: [...prev.audioClips, copy] }));
      setSelected({ kind: 'audio', id: copy.id });
    } else {
      const ov = timeline.textOverlays.find((t) => t.id === selected.id);
      if (!ov) return;
      const copy: EditorTextOverlay = {
        ...ov,
        id: newFilmId('tx'),
        startTime: Number((ov.startTime + ov.duration).toFixed(2)),
      };
      pushHistoryAndSet((prev) => ({ ...prev, textOverlays: [...prev.textOverlays, copy] }));
      setSelected({ kind: 'text', id: copy.id });
    }
  }, [selected, timeline, pushHistoryAndSet]);

  const handleDeleteSelected = useCallback(() => {
    if (!selected) return;
    pushHistoryAndSet((prev) => {
      if (selected.kind === 'video') {
        return { ...prev, videoClips: prev.videoClips.filter((c) => c.id !== selected.id) };
      }
      if (selected.kind === 'audio') {
        return { ...prev, audioClips: prev.audioClips.filter((c) => c.id !== selected.id) };
      }
      return { ...prev, textOverlays: prev.textOverlays.filter((t) => t.id !== selected.id) };
    });
    setSelected(null);
  }, [selected, pushHistoryAndSet]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveProject();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 's') {
        handleSplitSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selected) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentTime((t) => Math.max(0, t - 1 / fps));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentTime((t) => Math.min(Math.max(1, totalDuration), t + 1 / fps));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fps, totalDuration, selected, handleUndo, handleRedo, handleSaveProject, handleSplitSelected, handleDeleteSelected]);

  // Smooth drag helpers with single undo checkpoint on pointerup
  const ensureDragSnapshot = () => {
    if (!dragSnapshotRef.current) dragSnapshotRef.current = timeline;
  };
  const commitDragSnapshot = () => {
    if (dragSnapshotRef.current) {
      const snap = dragSnapshotRef.current;
      dragSnapshotRef.current = null;
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), snap]);
      setRedoStack([]);
      setDirty(true);
    }
  };

  const selectedVideo = useMemo(
    () =>
      selected?.kind === 'video'
        ? timeline.videoClips.find((c) => c.id === selected.id) || null
        : null,
    [selected, timeline.videoClips]
  );
  const selectedAudio = useMemo(
    () =>
      selected?.kind === 'audio'
        ? timeline.audioClips.find((c) => c.id === selected.id) || null
        : null,
    [selected, timeline.audioClips]
  );
  const selectedText = useMemo(
    () =>
      selected?.kind === 'text'
        ? timeline.textOverlays.find((t) => t.id === selected.id) || null
        : null,
    [selected, timeline.textOverlays]
  );

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#070709] text-[#A1A1A6] flex items-center justify-center text-sm">
        Verifying Video Editor session...
      </div>
    );
  }

  if (!token || !isAdmin) {
    return (
      <AdminGate
        signedInEmail={user?.email || null}
        adminEmail={adminEmail}
        isWrongAccount={Boolean(token && !isAdmin && !authError)}
        initialError={authError}
        onBackToStudio={onBackToStudio}
      />
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#060608] text-[#F5F5F7]">
      {/* Studio Top Bar */}
      <header className="h-12 px-3 bg-[#0C0C0F] border-b border-white/[0.09] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#18181D] hover:bg-[#24242C] border border-white/[0.08] text-[11px] font-medium text-[#E5E5EA] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Control Room</span>
          </button>
          <button
            type="button"
            onClick={onOpenFilmStudio}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#18181D] hover:bg-[#24242C] border border-white/[0.08] text-[11px] font-medium text-[#A1A1AA] hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5" />
            <span>AI Film Studio</span>
          </button>
          <div className="w-px h-4 bg-white/10 mx-1 hidden sm:block" />
          <input
            type="text"
            aria-label="Project title"
            value={projectTitle}
            onChange={(e) => {
              setProjectTitle(e.target.value);
              setDirty(true);
            }}
            className="bg-transparent hover:bg-white/[0.04] focus:bg-[#16161C] border border-transparent focus:border-white/15 rounded px-2 py-1 text-xs font-semibold text-white min-w-[120px] max-w-[240px] focus:outline-none truncate"
          />
          {dirty && (
            <span className="text-[10px] font-medium text-amber-400 shrink-0">Unsaved</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowProjectsModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#18181D] hover:bg-[#24242C] border border-white/[0.09] text-[11px] font-semibold text-[#E5E5EA] cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Projects</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveProject()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#23232C] hover:bg-[#2F2F3B] border border-white/15 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white text-black hover:bg-[#E5E5EA] text-[11px] font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export MP4</span>
          </button>
        </div>
      </header>

      {recoveryDraft && (
        <div className="px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-100 shrink-0">
          <span className="truncate">
            Unsaved draft recovered for <strong>{recoveryDraft.title}</strong> ({new Date(recoveryDraft.savedAt).toLocaleTimeString()}).
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setProjectTitle(recoveryDraft.title);
                setFps(recoveryDraft.fps);
                setResolution(recoveryDraft.resolution);
                setAspectRatio(recoveryDraft.aspectRatio);
                setTimeline(recoveryDraft.timeline);
                setDirty(true);
                setRecoveryDraft(null);
                showNotice('Recovered unsaved timeline draft.');
              }}
              className="px-2.5 py-1 rounded bg-white text-black text-[11px] font-semibold cursor-pointer"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                setRecoveryDraft(null);
                try {
                  window.localStorage.removeItem(recoveryKey);
                } catch {
                  // ignore
                }
              }}
              className="px-2 py-1 rounded bg-black/40 hover:bg-black/60 text-[11px] text-amber-100 cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Inline Status Banner */}
      {banner && (
        <div
          className={`px-4 py-1.5 text-xs flex items-center justify-between gap-2 shrink-0 border-b ${
            banner.kind === 'error'
              ? 'bg-amber-500/15 border-amber-500/30 text-amber-200'
              : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
          }`}
        >
          <span className="truncate">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-0.5 hover:bg-white/10 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main NLE Workspace Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)_292px] overflow-hidden">
        <EditorMediaLibrary
          token={token}
          assets={assets}
          onAssetsChanged={() => void refreshLibrary()}
          onAddVideoToTrack={(a, track) => addVideoToTrack(a, track)}
          onAddAudioToTrack={(a, track) => addAudioToTrack(a, track)}
          onAddTextOverlay={addTextOverlay}
          onError={showError}
          onNotice={showNotice}
        />

        <EditorPreviewMonitor
          timeline={timeline}
          currentTime={currentTime}
          totalDuration={totalDuration}
          fps={fps}
          aspectRatio={aspectRatio}
          isPlaying={isPlaying}
          masterMuted={masterMuted}
          previewRate={previewRate}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={(t) => {
            setIsPlaying(false);
            setCurrentTime(Math.max(0, t));
          }}
          onToggleMute={() => setMasterMuted((m) => !m)}
          onChangeRate={setPreviewRate}
        />

        <EditorInspector
          selected={selected}
          videoClip={selectedVideo}
          audioClip={selectedAudio}
          textOverlay={selectedText}
          resolution={resolution}
          fps={fps}
          aspectRatio={aspectRatio}
          onChangeResolution={(r) => {
            setResolution(r);
            setDirty(true);
          }}
          onChangeFps={(f) => {
            setFps(f);
            setDirty(true);
          }}
          onChangeAspectRatio={(a) => {
            setAspectRatio(a);
            setDirty(true);
          }}
          onUpdateVideo={(id, patch) =>
            pushHistoryAndSet((prev) => ({
              ...prev,
              videoClips: prev.videoClips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
            }))
          }
          onUpdateAudio={(id, patch) =>
            pushHistoryAndSet((prev) => ({
              ...prev,
              audioClips: prev.audioClips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
            }))
          }
          onUpdateText={(id, patch) =>
            pushHistoryAndSet((prev) => ({
              ...prev,
              textOverlays: prev.textOverlays.map((t) => (t.id === id ? { ...t, ...patch } : t)),
            }))
          }
          onSplitSelected={handleSplitSelected}
          onMergeSelected={handleMergeSelected}
          onDuplicateSelected={handleDuplicateSelected}
          onDeleteSelected={handleDeleteSelected}
        />
      </div>

      {/* Multi-Track Editing Timeline */}
      <EditorTimeline
        timeline={timeline}
        currentTime={currentTime}
        totalDuration={totalDuration}
        selected={selected}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onSelect={setSelected}
        onSeek={(t) => {
          setIsPlaying(false);
          setCurrentTime(Math.max(0, t));
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSplit={handleSplitSelected}
        onDelete={handleDeleteSelected}
        onToggleTrackMute={(track) =>
          pushHistoryAndSet((prev) => ({
            ...prev,
            tracks: {
              ...prev.tracks,
              [track]: { ...prev.tracks[track], muted: !prev.tracks[track].muted },
            },
          }))
        }
        onToggleTrackLock={(track) =>
          pushHistoryAndSet((prev) => ({
            ...prev,
            tracks: {
              ...prev.tracks,
              [track]: { ...prev.tracks[track], locked: !prev.tracks[track].locked },
            },
          }))
        }
        onMoveVideoClip={(id, newStart, commit) => {
          if (commit) {
            setTimeline((prev) => ({
              ...prev,
              videoClips: prev.videoClips.map((c) => (c.id === id ? { ...c, startTime: newStart } : c)),
            }));
            commitDragSnapshot();
          } else {
            ensureDragSnapshot();
            setTimeline((prev) => ({
              ...prev,
              videoClips: prev.videoClips.map((c) => (c.id === id ? { ...c, startTime: newStart } : c)),
            }));
          }
        }}
        onTrimVideoClip={(id, edge, deltaSec, commit) => {
          if (commit) {
            commitDragSnapshot();
            return;
          }
          ensureDragSnapshot();
          setTimeline((prev) => ({
            ...prev,
            videoClips: prev.videoClips.map((c) => {
              if (c.id !== id) return c;
              const srcDelta = deltaSec * c.speed;
              if (edge === 'left') {
                const nextIn = Math.max(0, Math.min(c.trimEnd - 0.2, c.trimStart + srcDelta));
                const shift = (nextIn - c.trimStart) / c.speed;
                return {
                  ...c,
                  trimStart: Number(nextIn.toFixed(3)),
                  startTime: Math.max(0, Number((c.startTime + shift).toFixed(2))),
                };
              }
              const maxOut = c.kind === 'image' ? 120 : c.sourceDuration || 120;
              const nextOut = Math.max(c.trimStart + 0.2, Math.min(maxOut, c.trimEnd + srcDelta));
              return { ...c, trimEnd: Number(nextOut.toFixed(3)) };
            }),
          }));
        }}
        onMoveAudioClip={(id, newStart, commit) => {
          if (commit) {
            setTimeline((prev) => ({
              ...prev,
              audioClips: prev.audioClips.map((c) => (c.id === id ? { ...c, startTime: newStart } : c)),
            }));
            commitDragSnapshot();
          } else {
            ensureDragSnapshot();
            setTimeline((prev) => ({
              ...prev,
              audioClips: prev.audioClips.map((c) => (c.id === id ? { ...c, startTime: newStart } : c)),
            }));
          }
        }}
        onTrimAudioClip={(id, edge, deltaSec, commit) => {
          if (commit) {
            commitDragSnapshot();
            return;
          }
          ensureDragSnapshot();
          setTimeline((prev) => ({
            ...prev,
            audioClips: prev.audioClips.map((c) => {
              if (c.id !== id) return c;
              if (edge === 'left') {
                const nextIn = Math.max(0, Math.min(c.trimEnd - 0.2, c.trimStart + deltaSec));
                const shift = nextIn - c.trimStart;
                return {
                  ...c,
                  trimStart: Number(nextIn.toFixed(3)),
                  startTime: Math.max(0, Number((c.startTime + shift).toFixed(2))),
                };
              }
              const maxOut = c.sourceDuration || 3600;
              return {
                ...c,
                trimEnd: Number(Math.max(c.trimStart + 0.2, Math.min(maxOut, c.trimEnd + deltaSec)).toFixed(3)),
              };
            }),
          }));
        }}
        onMoveTextOverlay={(id, newStart, commit) => {
          if (commit) {
            setTimeline((prev) => ({
              ...prev,
              textOverlays: prev.textOverlays.map((t) => (t.id === id ? { ...t, startTime: newStart } : t)),
            }));
            commitDragSnapshot();
          } else {
            ensureDragSnapshot();
            setTimeline((prev) => ({
              ...prev,
              textOverlays: prev.textOverlays.map((t) => (t.id === id ? { ...t, startTime: newStart } : t)),
            }));
          }
        }}
        onTrimTextOverlay={(id, edge, deltaSec, commit) => {
          if (commit) {
            commitDragSnapshot();
            return;
          }
          ensureDragSnapshot();
          setTimeline((prev) => ({
            ...prev,
            textOverlays: prev.textOverlays.map((t) => {
              if (t.id !== id) return t;
              if (edge === 'left') {
                const nextDur = Math.max(0.5, t.duration - deltaSec);
                const actualShift = t.duration - nextDur;
                return {
                  ...t,
                  startTime: Math.max(0, Number((t.startTime + actualShift).toFixed(2))),
                  duration: Number(nextDur.toFixed(2)),
                };
              }
              return { ...t, duration: Number(Math.max(0.5, t.duration + deltaSec).toFixed(2)) };
            }),
          }));
        }}
        onDropAssetOnTrack={(asset, track, startTime) => {
          if (track === 'v1' || track === 'v2') {
            if (asset.kind !== 'audio') addVideoToTrack(asset, track, startTime);
          } else if (track === 'a1' || track === 'a2' || track === 'a3') {
            addAudioToTrack(asset, track, startTime);
          }
        }}
      />

      {/* Projects Manager Modal */}
      {showProjectsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#101014] border border-white/15 rounded-xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <p className="text-sm font-semibold text-white">Editing Projects</p>
              <button
                type="button"
                onClick={() => setShowProjectsModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-white/[0.08] flex gap-2">
              <input
                type="text"
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleCreateNewProject();
                }}
                placeholder="New project title..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#17171D] border border-white/10 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void handleCreateNewProject()}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-white text-black text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>
            <div className="p-3 overflow-y-auto space-y-1.5">
              {projects.length === 0 ? (
                <p className="text-center text-xs text-[#8E8E93] py-8">
                  No saved editing projects yet. Save your timeline or create a new project above.
                </p>
              ) : (
                projects.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border ${
                      activeProject?.id === p.id
                        ? 'bg-white/[0.08] border-white/25'
                        : 'bg-[#16161C] border-white/[0.07]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadProject(p)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-white truncate">{p.title}</p>
                      <p className="text-[10px] text-[#8E8E93] font-mono">
                        {p.resolution} · {p.fps} FPS · {p.durationSec.toFixed(1)}s
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProject(p.id)}
                      className="p-1.5 rounded hover:bg-amber-500/20 text-[#6E6E77] hover:text-amber-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Export MP4 Modal */}
      <EditorExportModal
        open={showExportModal}
        token={token}
        projectId={activeProject?.id || null}
        projectTitle={projectTitle}
        timeline={timeline}
        defaultResolution={resolution}
        defaultFps={fps}
        capabilities={capabilities}
        onClose={() => setShowExportModal(false)}
        onExportComplete={() => {
          showNotice('MP4 export completed and ready for download.');
          void refreshLibrary();
        }}
      />
    </div>
  );
};
