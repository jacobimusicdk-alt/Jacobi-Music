import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Clapperboard,
  Film,
  FolderKanban,
  GitCommitHorizontal,
  MapPin,
  Mic,
  RefreshCw,
  Scissors,
  Sparkles,
  UserSquare2,
  Video,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AdminGate } from '../admin/AdminGate';
import { filmDb, listFilmProjects, testFilmFirestoreConnection } from '../../lib/filmStudioDb';
import { filmStudioApi } from '../../lib/filmStudioApi';
import type {
  FilmAudioAsset,
  FilmCharacter,
  FilmContinuityLog,
  FilmDirectorPlan,
  FilmFlowClip,
  FilmLocation,
  FilmProject,
  FilmScene,
  FilmScreenplay,
  FilmShot,
  FilmStudioCapabilities,
  FilmTimeline,
  FilmVideoJob,
} from '../../types/filmStudio';
import { FilmProjectsPanel } from './FilmProjectsPanel';
import { ScreenplayPanel } from './ScreenplayPanel';
import { CharactersPanel } from './CharactersPanel';
import { ScenesPanel } from './ScenesPanel';
import { ContinuityPanel } from './ContinuityPanel';
import { VideoQueuePanel } from './VideoQueuePanel';
import { TimelineEditorPanel } from './TimelineEditorPanel';
import { AiDirectorPanel, SoundStudioPanel } from './SoundDirectorPanels';
import { GoogleFlowPanel } from './GoogleFlowPanel';
import { LocationsShotsPanel } from './LocationsShotsPanel';

type StudioModuleId =
  | 'projects'
  | 'screenplay'
  | 'characters'
  | 'locations'
  | 'scenes'
  | 'continuity'
  | 'flow'
  | 'video'
  | 'timeline'
  | 'sound'
  | 'director';

const MODULES: Array<{ id: StudioModuleId; label: string; icon: typeof Film; requiresProject: boolean }> = [
  { id: 'projects', label: 'Projects', icon: FolderKanban, requiresProject: false },
  { id: 'screenplay', label: 'Screenplay', icon: BookOpen, requiresProject: true },
  { id: 'characters', label: 'Characters', icon: UserSquare2, requiresProject: true },
  { id: 'locations', label: 'Locations & Shots', icon: MapPin, requiresProject: true },
  { id: 'scenes', label: 'Scene Builder', icon: Camera, requiresProject: true },
  { id: 'continuity', label: 'Continuity', icon: GitCommitHorizontal, requiresProject: true },
  { id: 'director', label: 'AI Director', icon: Clapperboard, requiresProject: true },
  { id: 'flow', label: 'Google Flow', icon: Sparkles, requiresProject: true },
  { id: 'video', label: 'Video Queue', icon: Video, requiresProject: true },
  { id: 'sound', label: 'Sound Studio', icon: Mic, requiresProject: true },
  { id: 'timeline', label: 'Timeline Editor', icon: Scissors, requiresProject: true },
];

interface FilmStudioPageProps {
  onBackToStudio: () => void;
  onOpenAdmin: () => void;
}

export function FilmStudioPage({ onBackToStudio, onOpenAdmin }: FilmStudioPageProps) {
  const { ready, user, token, isAdmin, adminEmail, authError } = useAuth();
  const [moduleId, setModuleId] = useState<StudioModuleId>('projects');
  const [projects, setProjects] = useState<FilmProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [capabilities, setCapabilities] = useState<FilmStudioCapabilities | null>(null);

  const [screenplays, setScreenplays] = useState<FilmScreenplay[]>([]);
  const [characters, setCharacters] = useState<FilmCharacter[]>([]);
  const [scenes, setScenes] = useState<FilmScene[]>([]);
  const [continuityLogs, setContinuityLogs] = useState<FilmContinuityLog[]>([]);
  const [videoJobs, setVideoJobs] = useState<FilmVideoJob[]>([]);
  const [timelines, setTimelines] = useState<FilmTimeline[]>([]);
  const [audioAssets, setAudioAssets] = useState<FilmAudioAsset[]>([]);
  const [directorPlans, setDirectorPlans] = useState<FilmDirectorPlan[]>([]);
  const [flowClips, setFlowClips] = useState<FilmFlowClip[]>([]);
  const [locations, setLocations] = useState<FilmLocation[]>([]);
  const [shots, setShots] = useState<FilmShot[]>([]);

  const [focusSceneId, setFocusSceneId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;

  useEffect(() => {
    void testFilmFirestoreConnection();
  }, []);

  const refreshProjectsAndCaps = useCallback(async () => {
    if (!token || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [projList, caps] = await Promise.all([
        listFilmProjects(),
        filmStudioApi.getCapabilities(token),
      ]);
      setProjects(projList);
      setCapabilities(caps);
      setActiveProjectId((curr) =>
        curr && projList.some((p) => p.id === curr) ? curr : projList[0]?.id || ''
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Film Production Studio.');
    } finally {
      setLoading(false);
    }
  }, [token, isAdmin]);

  const refreshActiveProjectData = useCallback(async () => {
    if (!activeProject?.id || !isAdmin) {
      setScreenplays([]);
      setCharacters([]);
      setScenes([]);
      setContinuityLogs([]);
      setVideoJobs([]);
      setTimelines([]);
      setAudioAssets([]);
      setDirectorPlans([]);
      setFlowClips([]);
      setLocations([]);
      setShots([]);
      return;
    }
    try {
      const pid = activeProject.id;
      const [scr, chr, scn, cnt, vj, tml, aud, dir, flw, loc, sht] = await Promise.all([
        filmDb.listScreenplays(pid),
        filmDb.listCharacters(pid),
        filmDb.listScenes(pid),
        filmDb.listContinuityLogs(pid),
        filmDb.listVideoJobs(pid),
        filmDb.listTimelines(pid),
        filmDb.listAudioAssets(pid),
        filmDb.listDirectorPlans(pid),
        filmDb.listFlowClips(pid),
        filmDb.listLocations(pid),
        filmDb.listShots(pid),
      ]);
      setScreenplays(scr);
      setCharacters(chr);
      setScenes(scn);
      setContinuityLogs(cnt);
      setVideoJobs(vj);
      setTimelines(tml);
      setAudioAssets(aud);
      setDirectorPlans(dir);
      setFlowClips(flw);
      setLocations(loc);
      setShots(sht);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project workspace data.');
    }
  }, [activeProject?.id, isAdmin]);

  useEffect(() => {
    void refreshProjectsAndCaps();
  }, [refreshProjectsAndCaps]);

  useEffect(() => {
    void refreshActiveProjectData();
  }, [refreshActiveProjectData]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#070709] text-[#A1A1A6] flex items-center justify-center text-sm">
        Verifying Film Studio session...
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
    <div className="min-h-screen bg-[#070709] text-[#F5F5F7]">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#070709]/92 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#18181D] hover:bg-[#23232A] border border-white/10 text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Control Room</span>
            </button>
            <div className="min-w-0">
              <p className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate flex items-center gap-2">
                <Film className="w-4 h-4 text-[#0EA5E9] shrink-0" />
                AI Film Production Studio
              </p>
              <p className="text-[11px] text-[#8E8E93] truncate">
                Integrated into JesperJacobi.com · Firebase Auth + Firestore + FFmpeg
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {projects.length > 0 && (
              <select
                aria-label="Active Film Project"
                value={activeProject?.id || ''}
                onChange={(e) => setActiveProjectId(e.target.value)}
                className="hidden sm:block max-w-[220px] px-3 py-1.5 rounded-lg bg-[#141418] border border-white/10 text-xs font-semibold text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.version})
                  </option>
                ))}
              </select>
            )}
            <a
              href="/video-editor"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-black hover:bg-[#E5E5EA] cursor-pointer whitespace-nowrap"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Video Editor</span>
            </a>
            <button
              type="button"
              onClick={() => {
                void refreshProjectsAndCaps();
                void refreshActiveProjectData();
              }}
              className="p-2 rounded-lg bg-[#18181D] hover:bg-[#23232A] border border-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
              aria-label="Refresh studio"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-20 space-y-5">
        {/* Module Navigation Rail */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <nav aria-label="Film Studio modules" className="flex flex-wrap gap-1.5">
            {MODULES.map((m) => {
              const Icon = m.icon;
              const disabled = m.requiresProject && !activeProject;
              const active = moduleId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setModuleId(m.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[#0EA5E9] text-[#03131F]'
                      : 'bg-[#121216] border border-white/8 text-[#A1A1A6] hover:text-white hover:border-white/20'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </nav>

          {capabilities && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#8E8E93]">
              <span className={capabilities.geminiConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                Gemini: {capabilities.geminiConfigured ? 'Ready' : 'No Key'}
              </span>
              <span className={capabilities.ffmpegAvailable ? 'text-emerald-300' : 'text-amber-300'}>
                FFmpeg: {capabilities.ffmpegAvailable ? 'Ready' : 'Missing'}
              </span>
            </div>
          )}
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">
            {error}
          </div>
        )}

        {moduleId === 'projects' && (
          <FilmProjectsPanel
            projects={projects}
            activeProject={activeProject}
            onSelectProject={(proj) => setActiveProjectId(proj.id)}
            onRefresh={refreshProjectsAndCaps}
          />
        )}

        {moduleId === 'screenplay' && activeProject && (
          <ScreenplayPanel
            project={activeProject}
            screenplays={screenplays}
            characters={characters}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}

        {moduleId === 'characters' && activeProject && (
          <CharactersPanel
            project={activeProject}
            characters={characters}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}

        {moduleId === 'locations' && activeProject && (
          <LocationsShotsPanel
            project={activeProject}
            scenes={scenes}
            characters={characters}
            locations={locations}
            shots={shots}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}

        {moduleId === 'flow' && activeProject && (
          <GoogleFlowPanel
            project={activeProject}
            scenes={scenes}
            characters={characters}
            flowClips={flowClips}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}

        {moduleId === 'scenes' && activeProject && (
          <ScenesPanel
            project={activeProject}
            scenes={scenes}
            characters={characters}
            onRefresh={refreshActiveProjectData}
            onSendToContinuity={(sc) => {
              setFocusSceneId(sc.id);
              setModuleId('continuity');
            }}
            onSendToVideoQueue={(sc) => {
              setFocusSceneId(sc.id);
              setModuleId('video');
            }}
          />
        )}

        {moduleId === 'continuity' && activeProject && (
          <ContinuityPanel
            project={activeProject}
            scenes={scenes}
            characters={characters}
            logs={continuityLogs}
            initialSceneId={focusSceneId}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}

        {moduleId === 'director' && activeProject && (
          <AiDirectorPanel
            project={activeProject}
            screenplays={screenplays}
            characters={characters}
            plans={directorPlans}
            capabilities={capabilities}
            token={token}
            onRefresh={refreshActiveProjectData}
            onJumpToQueue={() => setModuleId('video')}
          />
        )}

        {moduleId === 'video' && activeProject && (
          <VideoQueuePanel
            project={activeProject}
            scenes={scenes}
            jobs={videoJobs}
            capabilities={capabilities}
            initialSceneId={focusSceneId}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}

        {moduleId === 'sound' && activeProject && (
          <SoundStudioPanel
            project={activeProject}
            assets={audioAssets}
            capabilities={capabilities}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}

        {moduleId === 'timeline' && activeProject && (
          <TimelineEditorPanel
            project={activeProject}
            timelines={timelines}
            jobs={videoJobs}
            audioAssets={audioAssets}
            capabilities={capabilities}
            token={token}
            onRefresh={refreshActiveProjectData}
          />
        )}
      </main>
    </div>
  );
}
