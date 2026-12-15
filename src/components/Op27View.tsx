import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, 
  Copy, 
  Check, 
  Video, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  XCircle, 
  Sparkles,
  ExternalLink,
  GraduationCap,
  Layers,
  Filter,
  RefreshCw,
  User,
  Undo2,
  MonitorPlay,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { getTargetStage26, isMarag3atReLesson } from '../lib/stageHelpers';
import op27Data from '../data/op27_tasks.json';

export { getTargetStage26 };

interface TaskItem {
  id: string;
  code: string;
  fullName: string;
  name: string;
  filingName: string;
  teacher: string;
  teacherCode: string;
  subject: string;
  stage: string;
  stageCode: string;
  course: string;
  startDate: string;
  dueDate: string;
  priority: string;
  status: string;
  bunnyVideoId: string;
  bunnyLibraryId: string;
  bunnyEmbedCode: string;
  stepsCount: number;
  completedSteps: number;
  createdAt: string;
}

export interface Op27ViewProps {
  onNavigateToStage?: (gid: string, label: string, uniqueKey?: string) => void;
  onExecuteMergeToStage?: (mergedItem: any, targetStageGid: string, combinedNames: string) => void;
  onExecuteSingleTransfer?: (taskItem: any, isAdd: boolean) => void;
  onSendToMarag3at?: (taskItem: any, isAdd: boolean) => void;
  marag3atKeys?: Set<string>;
  addedLessonKeys?: Set<string>;
  singleAddedKeys?: Set<string>;
  youtubeItems?: { [gid: string]: any[] };
  isMarag3atMode?: boolean;
}

export const matchesStageFilter = (t: Pick<TaskItem, 'stage' | 'stageCode' | 'filingName'>, stageFilter: string): boolean => {
  if (stageFilter === 'All') return true;
  const fields = [
    String(t.stage || '').trim(),
    String(t.stageCode || '').trim(),
    String(t.filingName || '').trim(),
  ];
  if (stageFilter === 'GROUP:JUNIOR') {
    return fields.some(f => /junior|^j[456]\b|-j[456]-/i.test(f));
  }
  if (stageFilter === 'GROUP:MIDDLE') {
    return fields.some(f => /middle|^m[123]\b|-m[123]-/i.test(f));
  }
  if (stageFilter === 'GROUP:SENIOR') {
    return fields.some(f => /senior|^s[123]\b|-s[123]-/i.test(f));
  }
  return t.stage === stageFilter;
};

const BunnyLinkPill: React.FC<{ task: TaskItem }> = ({ task }) => {
  const url = task.bunnyVideoId && task.bunnyLibraryId
    ? `https://video.bunnycdn.com/play/${task.bunnyLibraryId}/${task.bunnyVideoId}`
    : '';

  const rawDate = task.dueDate || task.startDate;
  const dateDisplay = rawDate
    ? (rawDate.includes('T') ? rawDate.split('T')[0] : rawDate)
    : '---';

  const [duration, setDuration] = useState<string>(() => {
    if (!url) return '0:00:00';
    try {
      const cachedUrl = localStorage.getItem(`dur_${url}`);
      if (cachedUrl && cachedUrl !== '0:00:00' && cachedUrl !== '00:00') return cachedUrl;
      if (task.bunnyVideoId) {
        const cachedId = localStorage.getItem(`dur_${task.bunnyVideoId}`);
        if (cachedId && cachedId !== '0:00:00' && cachedId !== '00:00') return cachedId;
      }
    } catch {}
    return '';
  });

  useEffect(() => {
    if (!url) return;
    let isMounted = true;
    const fetchDur = () => {
      fetch(`/api/duration?url=${encodeURIComponent(url)}`)
        .then(res => res.json())
        .then(data => {
          if (isMounted && data.duration && data.duration !== '0:00:00') {
            setDuration(data.duration);
            try { 
              localStorage.setItem(`dur_${url}`, data.duration);
              if (task.bunnyVideoId) localStorage.setItem(`dur_${task.bunnyVideoId}`, data.duration);
              window.dispatchEvent(new Event('op27_duration_loaded'));
            } catch {}
          } else if (isMounted && (data.status === 'queued' || !data.duration)) {
            setTimeout(fetchDur, 600);
          }
        })
        .catch(() => {});
    };
    fetchDur();

    return () => {
      isMounted = false;
    };
  }, [url, task.bunnyVideoId]);

  // 1. Has Bunny Video Link -> Always Green Capsule (الأخضر)
  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="px-4 py-2 rounded-2xl bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-500/40 hover:border-emerald-500/70 transition-all inline-flex flex-col items-center gap-0.5 shadow-md shadow-emerald-500/10 hover:scale-105 active:scale-95 cursor-pointer min-w-[110px] group/pill"
        title="تم التصوير ورفع الفيديو ✓ (اضغط للمشاهدة على Bunny)"
      >
        <span className="text-[11px] font-black text-emerald-300 font-mono leading-none flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse"></span>
          {dateDisplay}
        </span>
        <span className="text-[10px] font-black text-emerald-400 flex items-center gap-1 mt-1 leading-none font-mono whitespace-nowrap group-hover/pill:text-emerald-300">
          ⏱️ {duration || '...'}
        </span>
      </a>
    );
  }

  // 2. No Link (Pending / Not Filmed Yet) -> Yellow / Amber Capsule (الأصفر)
  return (
    <div
      className="px-4 py-2 rounded-2xl bg-amber-950/25 border border-amber-500/30 inline-flex flex-col items-center gap-0.5 min-w-[110px] shadow-sm"
      title="قيد التصوير / لم يرفع بعد"
    >
      <span className="text-[11px] font-black text-amber-300/90 font-mono leading-none flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
        {dateDisplay}
      </span>
      <span className="text-[10px] font-bold text-amber-400/90 mt-1 leading-none font-mono whitespace-nowrap">
        ⏱️ 0:00:00
      </span>
    </div>
  );
};

export const Op27View: React.FC<Op27ViewProps> = ({ 
  onNavigateToStage, 
  onExecuteMergeToStage,
  onExecuteSingleTransfer,
  onSendToMarag3at,
  marag3atKeys,
  addedLessonKeys,
  singleAddedKeys,
  youtubeItems,
  isMarag3atMode = false
}) => {
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const saved = localStorage.getItem('op27_tasks_live');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return op27Data as TaskItem[];
  });

  const transferredKeys = useMemo(() => {
    const set = new Set<string>();
    if (youtubeItems) {
      Object.values(youtubeItems).forEach(list => {
        if (Array.isArray(list)) {
          list.forEach((it: any) => {
            if (it.uniqueKey) {
              set.add(it.uniqueKey);
              if (it.uniqueKey.startsWith('yt-op27-')) {
                set.add(it.uniqueKey.replace('yt-op27-', ''));
              }
            }
            if (it.id) set.add(it.id);
            if (it.name) {
              set.add(it.name);
              String(it.name).split(/\r?\n/).forEach(line => {
                const cleaned = line.trim().replace(/^\[يوتيوب\]\s*/i, '').trim();
                if (cleaned) {
                  set.add(cleaned);
                  set.add(cleaned.toLowerCase());
                }
              });
            }
            if (it.filingName) {
              String(it.filingName).split(/\r?\n/).forEach(line => {
                const cleaned = line.trim();
                if (cleaned) {
                  set.add(cleaned);
                  set.add(cleaned.toLowerCase());
                }
              });
            }
          });
        }
      });
    }
    return set;
  }, [youtubeItems]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem('op27_last_synced') || '';
  });
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // 1. Fetch latest cloud-synced tasks on mount
  useEffect(() => {
    const FIFTEEN_MINS = 15 * 60 * 1000;

    const fetchCloudTasks = async () => {
      try {
        // Fast endpoint using service role to bypass RLS
        const res = await fetch('/api/sync-op27?action=latest');
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && Array.isArray(data.tasks) && data.tasks.length > 0) {
            setTasks(prev => {
              const next = data.tasks.length >= prev.length ? data.tasks : prev;
              try {
                if (next === data.tasks) {
                  localStorage.setItem('op27_tasks_live', JSON.stringify(next));
                }
                window.dispatchEvent(new CustomEvent('op27_tasks_updated', { detail: next }));
              } catch {}
              return next;
            });
            if (data.syncedAt) {
              const dateObj = new Date(data.syncedAt);
              const timeStr = dateObj.toLocaleDateString('ar-EG', { month: 'numeric', day: 'numeric' }) + ' ' + dateObj.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
              setLastSyncTime(timeStr);
              try { localStorage.setItem('op27_last_synced', timeStr); } catch {}
            }
            return;
          }
        }
      } catch (e) {
        console.warn('Failed to load latest cached op27 tasks:', e);
      }
    };
    fetchCloudTasks();

    // Check if last sync was >= 15 minutes ago, if so sync immediately in background
    const lastSyncMs = parseInt(localStorage.getItem('op27_last_sync_timestamp') || '0', 10);
    if (!lastSyncMs || Date.now() - lastSyncMs >= FIFTEEN_MINS) {
      handleSyncPlatform(true);
    }

    // 3. Periodic background auto-refresh every 15 minutes (900,000 ms)
    const autoSyncInterval = setInterval(() => {
      handleSyncPlatform(true); // silent background sync
    }, FIFTEEN_MINS);

    // 4. Auto-check when switching back to tab/window: if 15 minutes elapsed, refresh!
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        const lastMs = parseInt(localStorage.getItem('op27_last_sync_timestamp') || '0', 10);
        if (!lastMs || Date.now() - lastMs >= FIFTEEN_MINS) {
          handleSyncPlatform(true);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(autoSyncInterval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, []);

  // Persistent Filters & UI State
  const [searchQuery, setSearchQuery] = useState(() => {
    try { return localStorage.getItem('op27_filter_search') || ''; } catch { return ''; }
  });
  const [stageFilter, setStageFilter] = useState(() => {
    try { return localStorage.getItem('op27_filter_stage') || 'All'; } catch { return 'All'; }
  });
  const [teacherFilter, setTeacherFilter] = useState(() => {
    try { return localStorage.getItem('op27_filter_teacher') || 'All'; } catch { return 'All'; }
  });
  const [subjectFilter, setSubjectFilter] = useState(() => {
    try { return localStorage.getItem('op27_filter_subject') || 'All'; } catch { return 'All'; }
  });
  const [statusFilter, setStatusFilter] = useState(() => {
    try { return localStorage.getItem('op27_filter_status') || 'All'; } catch { return 'All'; }
  });
  const [bunnyFilter, setBunnyFilter] = useState<'All' | 'HasLink' | 'NoLink'>(() => {
    try {
      const saved = localStorage.getItem('op27_filter_bunny');
      if (saved === 'HasLink' || saved === 'NoLink' || saved === 'All') return saved;
    } catch {}
    return 'All';
  });
  const [showBunnyDropdown, setShowBunnyDropdown] = useState(false);
  const bunnyDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (bunnyDropdownRef.current && !bunnyDropdownRef.current.contains(e.target as Node)) {
        setShowBunnyDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [bypassTeacherSelection, setBypassTeacherSelection] = useState(() => {
    try { return localStorage.getItem('op27_filter_bypass') === 'true'; } catch { return false; }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [duplicateSingleModalTask, setDuplicateSingleModalTask] = useState<TaskItem | null>(null);
  const selectedTasksStorageKey = isMarag3atMode ? 'mrg_op27_selected_tasks' : 'op27_selected_tasks';
  const [selectedTasks, setSelectedTasks] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(selectedTasksStorageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync filter changes to localStorage
  useEffect(() => {
    try { localStorage.setItem('op27_filter_search', searchQuery); } catch {}
  }, [searchQuery]);

  useEffect(() => {
    try { localStorage.setItem('op27_filter_stage', stageFilter); } catch {}
  }, [stageFilter]);

  useEffect(() => {
    try { localStorage.setItem('op27_filter_teacher', teacherFilter); } catch {}
  }, [teacherFilter]);

  useEffect(() => {
    try { localStorage.setItem('op27_filter_subject', subjectFilter); } catch {}
  }, [subjectFilter]);

  useEffect(() => {
    try { localStorage.setItem('op27_filter_status', statusFilter); } catch {}
  }, [statusFilter]);

  useEffect(() => {
    try { localStorage.setItem('op27_filter_bunny', bunnyFilter); } catch {}
  }, [bunnyFilter]);

  useEffect(() => {
    try { localStorage.setItem('op27_filter_bypass', String(bypassTeacherSelection)); } catch {}
  }, [bypassTeacherSelection]);

  useEffect(() => {
    try { localStorage.setItem(selectedTasksStorageKey, JSON.stringify(selectedTasks)); } catch {}
  }, [selectedTasks, selectedTasksStorageKey]);
  const [showStats, setShowStats] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('op27_show_stats');
      if (saved !== null) return saved === 'true';
    } catch {}
    return false; // Default collapsed
  });

  const toggleStats = () => {
    setShowStats(prev => {
      const next = !prev;
      try { localStorage.setItem('op27_show_stats', String(next)); } catch {}
      return next;
    });
  };

  const handleSyncPlatform = async (isSilent = false) => {
    if (!isSilent) {
      setIsSyncing(true);
      setSyncFeedback(null);
    }
    try {
      const res = await fetch('/api/sync-op27', { method: 'POST' });
      const text = await res.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        if (!isSilent) throw new Error('تعذر قراءة استجابة السيرفر. تأكد من تشغيل سيرفر الـ Proxy المحلي (node dev-proxy.js) أو النشر على Vercel.');
        return;
      }

      if (data.success && Array.isArray(data.tasks)) {
        setTasks(prev => (data.tasks.length >= prev.length ? data.tasks : prev));
        const now = new Date();
        const nowStr = now.toLocaleDateString('ar-EG', { month: 'numeric', day: 'numeric' }) + ' ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        setLastSyncTime(nowStr);
        try {
          localStorage.setItem('op27_tasks_live', JSON.stringify(data.tasks));
          localStorage.setItem('op27_last_synced', nowStr);
          localStorage.setItem('op27_last_sync_timestamp', String(Date.now()));
          window.dispatchEvent(new CustomEvent('op27_tasks_updated', { detail: data.tasks }));
        } catch {}

        if (!isSilent) {
          setSyncFeedback(`✅ تم تحديث وتثبيت البيانات بنجاح من المنصة (${data.count} مهمة) 🚀`);
          setTimeout(() => setSyncFeedback(null), 5000);
        }
      } else if (!isSilent) {
        throw new Error(data.error || 'فشل تحديث البيانات من المنصة');
      }
    } catch (err: any) {
      if (!isSilent) {
        console.error('Sync error:', err);
        setSyncFeedback(`⚠️ ${err.message || 'تعذر الاتصال بالمنصة'}`);
        setTimeout(() => setSyncFeedback(null), 8000);
      }
    } finally {
      if (!isSilent) setIsSyncing(false);
    }
  };

  // In Marag3at mode (/marag3at), only pick OP 26/27 tasks whose filing/full name starts with "RE"
  const modeTasks = useMemo(() => {
    if (!isMarag3atMode) return tasks;
    return tasks.filter(t => {
      const rawName = String(t.filingName || t.fullName || t.name || '').trim().toUpperCase();
      return rawName.startsWith('RE');
    });
  }, [tasks, isMarag3atMode]);

  // Extract unique stages, teachers, subjects for filters
  const stagesList = useMemo(() => {
    const set = new Set<string>();
    modeTasks.forEach(t => { if (t.stage) set.add(t.stage); });
    return Array.from(set).sort();
  }, [modeTasks]);

  const teachersWithCounts = useMemo(() => {
    const countsMap = new Map<string, { count: number; code?: string; subject?: string }>();
    modeTasks.forEach(t => {
      if (!matchesStageFilter(t, stageFilter)) return;
      if (t.teacher && t.teacher !== '---') {
        const existing = countsMap.get(t.teacher) || { count: 0, code: t.teacherCode, subject: t.subject };
        existing.count += 1;
        countsMap.set(t.teacher, existing);
      }
    });
    return Array.from(countsMap.entries())
      .map(([teacher, info]) => ({ teacher, count: info.count, code: info.code, subject: info.subject }))
      .sort((a, b) => a.teacher.localeCompare(b.teacher, 'ar'));
  }, [modeTasks, stageFilter]);

  const teachersList = useMemo(() => {
    return teachersWithCounts.map(t => t.teacher);
  }, [teachersWithCounts]);

  const subjectsList = useMemo(() => {
    const set = new Set<string>();
    modeTasks.forEach(t => { if (t.subject) set.add(t.subject); });
    return Array.from(set).sort();
  }, [modeTasks]);

  // Tasks matching current context filters (teacher, stage, subject, search, status) BEFORE bunny filter:
  const baseContextTasks = useMemo(() => {
    return modeTasks.filter(t => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match = 
          (t.name && t.name.toLowerCase().includes(q)) ||
          (t.fullName && t.fullName.toLowerCase().includes(q)) ||
          (t.code && t.code.toLowerCase().includes(q)) ||
          (t.teacher && t.teacher.toLowerCase().includes(q)) ||
          (t.course && t.course.toLowerCase().includes(q)) ||
          (t.stage && t.stage.toLowerCase().includes(q));
        if (!match) return false;
      }

      // Stage
      if (!matchesStageFilter(t, stageFilter)) return false;

      // Teacher
      if (teacherFilter !== 'All' && t.teacher !== teacherFilter) return false;

      // Subject
      if (subjectFilter !== 'All' && t.subject !== subjectFilter) return false;

      // Status
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;

      return true;
    });
  }, [modeTasks, searchQuery, stageFilter, teacherFilter, subjectFilter, statusFilter]);

  // Bunny Link counts based on active context (selected teacher / stage / search / etc.):
  const bunnyCounts = useMemo(() => {
    let hasLink = 0;
    let noLink = 0;
    baseContextTasks.forEach(t => {
      if (t.bunnyVideoId && t.bunnyLibraryId) hasLink++;
      else noLink++;
    });
    return { 
      total: baseContextTasks.length,
      hasLink, 
      noLink 
    };
  }, [baseContextTasks]);

  // Status counts
  const counts = useMemo(() => {
    let all = modeTasks.length;
    let pending = 0;
    let inProgress = 0;
    let completed = 0;
    let cancelled = 0;

    modeTasks.forEach(t => {
      if (t.status === 'Completed') completed++;
      else if (t.status === 'In Progress') inProgress++;
      else if (t.status === 'Cancelled') cancelled++;
      else pending++;
    });

    return { all, pending, inProgress, completed, cancelled };
  }, [modeTasks]);

  // Filtered tasks (after applying bunny filter):
  const filteredTasks = useMemo(() => {
    if (bunnyFilter === 'All') return baseContextTasks;
    return baseContextTasks.filter(t => {
      const hasLink = Boolean(t.bunnyVideoId && t.bunnyLibraryId);
      if (bunnyFilter === 'HasLink') return hasLink;
      if (bunnyFilter === 'NoLink') return !hasLink;
      return true;
    });
  }, [baseContextTasks, bunnyFilter]);

  // Preserve exact user click order (1st clicked -> 2nd clicked -> ...) + manual reorder support
  const selectedTaskObjects = useMemo(() => {
    const byId = new Map<string, TaskItem>();
    modeTasks.forEach(t => byId.set(t.id, t));
    return selectedTasks
      .map(id => byId.get(id))
      .filter((t): t is TaskItem => Boolean(t));
  }, [modeTasks, selectedTasks]);

  const moveSelectedTask = (idx: number, delta: -1 | 1) => {
    setSelectedTasks(prev => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const [durationTick, setDurationTick] = useState(0);
  useEffect(() => {
    const onDurLoaded = () => setDurationTick(t => t + 1);
    window.addEventListener('op27_duration_loaded', onDurLoaded);
    return () => window.removeEventListener('op27_duration_loaded', onDurLoaded);
  }, []);

  const getTaskDurationStr = (task: TaskItem): string => {
    let durStr = '';
    if (task.bunnyVideoId) {
      const url = task.bunnyLibraryId
        ? `https://video.bunnycdn.com/play/${task.bunnyLibraryId}/${task.bunnyVideoId}`
        : '';
      try {
        durStr =
          (url ? localStorage.getItem(`dur_${url}`) : '') ||
          localStorage.getItem(`dur_${task.bunnyVideoId}`) ||
          '';
      } catch {}
    }
    if (!durStr && (task as any).duration) {
      durStr = String((task as any).duration);
    }
    return durStr && durStr !== '0:00:00' && durStr !== '00:00' ? durStr : '';
  };

  // Formatted total duration sum (live-updates as BunnyLinkPill finishes loading durations)
  const formattedTotalTime = useMemo(() => {
    let totalSeconds = 0;
    selectedTaskObjects.forEach(task => {
      const durStr = getTaskDurationStr(task);
      if (durStr) {
        const clean = durStr.replace(/[^\d:]/g, '');
        if (clean.includes(':')) {
          const parts = clean.split(':').map(n => parseInt(n, 10)).filter(n => !isNaN(n));
          if (parts.length === 3) totalSeconds += parts[0] * 3600 + parts[1] * 60 + parts[2];
          else if (parts.length === 2) totalSeconds += parts[0] * 60 + parts[1];
        }
      }
    });

    if (totalSeconds === 0) return '0:00:00';
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h > 0 ? `${h}:` : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }, [selectedTaskObjects, durationTick]);

  const selectedTeacher = selectedTaskObjects[0]?.teacher?.trim() || '';
  const selectedStageGid = selectedTaskObjects[0] ? getTargetStage26(selectedTaskObjects[0]).gid : '';

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleSelectTask = (id: string) => {
    const task = modeTasks.find(t => t.id === id);
    if (!task) return;

    setSelectedTasks(prev => {
      if (prev.includes(id)) {
        return prev.filter(tId => tId !== id);
      }

      // If there are already selected tasks, enforce SAME teacher & SAME stage
      if (prev.length > 0) {
        const firstSelected = modeTasks.find(t => t.id === prev[0]);
        if (firstSelected) {
          const firstTeacher = (firstSelected.teacher || '').trim().toLowerCase();
          const taskTeacher = (task.teacher || '').trim().toLowerCase();
          if (firstTeacher && taskTeacher && firstTeacher !== taskTeacher) {
            toast.error(`⚠️ لا يمكن دمج دروس لمدرسين مختلفين! تم تحديد دروس للمدرس "${firstSelected.teacher}". يرجى اختيار دروس نفس المدرس فقط ("كل مدرس لوحده").`);
            return prev;
          }

          const firstStage = getTargetStage26(firstSelected).gid;
          const taskStage = getTargetStage26(task).gid;
          if (firstStage && taskStage && firstStage !== taskStage) {
            toast.error(`⚠️ لا يمكن دمج دروس لمراحل دراسية مختلفة! يرجى اختيار دروس نفس المرحلة فقط.`);
            return prev;
          }
        }
      }

      return [...prev, id];
    });
  };

  const handleExecuteMerge = async () => {
    if (selectedTaskObjects.length === 0) return;

    // Strict safety check: Ensure all selected tasks belong to the EXACT same teacher & stage
    const uniqueTeachers = Array.from(new Set(selectedTaskObjects.map(t => (t.teacher || '').trim().toLowerCase()).filter(Boolean)));
    if (uniqueTeachers.length > 1) {
      toast.error('❌ خطأ: تم اختيار دروس لمدرسين مختلفين! يرجى دمج دروس كل مدرس على حدة.');
      return;
    }
    const uniqueStages = Array.from(new Set(selectedTaskObjects.map(t => getTargetStage26(t).gid)));
    if (uniqueStages.length > 1) {
      toast.error('❌ خطأ: تم اختيار دروس لمراحل دراسية مختلفة! يرجى دمج دروس مرحلة واحدة فقط.');
      return;
    }

    const sample = selectedTaskObjects[0];
    const targetStage = getTargetStage26(sample);

    const combinedCodes = selectedTaskObjects.map(t => t.fullName || t.name).join('\n');
    const combinedNames = selectedTaskObjects.map(t => t.name || t.fullName).join(' + ');
    const uniqueKey = 'merge-op27-' + Date.now();

    const mergedItem = {
      uniqueKey: uniqueKey,
      id: uniqueKey,
      name: combinedCodes,
      filingName: combinedNames,
      val: targetStage.label,
      idVal: sample.teacher || '---',
      date: sample.dueDate || sample.startDate || new Date().toISOString().split('T')[0],
      subject: sample.subject || 'عام',
      extra: '',
      branch: '',
      opSheet: 'OP 26/27',
      check1: false,
      check2: false,
      isYoutubeTransfer: true,
      time: formattedTotalTime !== '--:--' && formattedTotalTime !== '0:00:00' ? formattedTotalTime : '',
      week: 'أسبوع 1',
      isTagme3a: false,
      delivered: false,
      thumbnailLink: '',
      youtubeLink: '',
      uploaded: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (onExecuteMergeToStage) {
      onExecuteMergeToStage(mergedItem, targetStage.gid, combinedNames);
    }

    const willRedirectToMarag3at =
      !isMarag3atMode &&
      (isMarag3atReLesson(mergedItem) || selectedTaskObjects.some(t => isMarag3atReLesson(t)));

    if (onNavigateToStage && !willRedirectToMarag3at) {
      onNavigateToStage(targetStage.gid, targetStage.label, uniqueKey);
    }

    setSelectedTasks([]);
  };

  const handleSingleTransfer = (task: TaskItem) => {
    const targetStage = getTargetStage26(task);
    const uniqueKey = 'op27-transfer-' + task.id + '-' + Date.now();

    // Get duration from cache if available
    let itemDuration = '';
    try {
      if (task.bunnyVideoId && task.bunnyLibraryId) {
        const url = `https://video.bunnycdn.com/play/${task.bunnyLibraryId}/${task.bunnyVideoId}`;
        itemDuration = localStorage.getItem(`dur_${url}`) || localStorage.getItem(`dur_${task.bunnyVideoId}`) || '';
      }
    } catch {}

    if (itemDuration === '0:00:00' || itemDuration === '00:00') itemDuration = '';

    const transferredItem = {
      uniqueKey: uniqueKey,
      id: uniqueKey,
      name: task.fullName || task.name,
      filingName: task.name || task.fullName,
      val: targetStage.label,
      idVal: task.teacher || '---',
      date: task.dueDate || task.startDate || new Date().toISOString().split('T')[0],
      subject: task.subject || 'عام',
      extra: '',
      branch: '',
      opSheet: 'OP 26/27',
      check1: false,
      check2: false,
      isYoutubeTransfer: true,
      time: itemDuration,
      week: 'أسبوع 1',
      isTagme3a: false,
      delivered: false,
      thumbnailLink: '',
      youtubeLink: '',
      uploaded: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (onExecuteMergeToStage) {
      onExecuteMergeToStage(transferredItem, targetStage.gid, task.name || task.fullName);
    }

    if (onNavigateToStage) {
      onNavigateToStage(targetStage.gid, targetStage.label, uniqueKey);
    }
  };

  // Helper for stage short label
  const getStageShort = (stage: string) => {
    if (!stage) return '---';
    const s = stage.toUpperCase();
    if (s.includes('SENIOR 3') || s.includes('SECONDARY 3') || s === 'S3') return 'S3';
    if (s.includes('SENIOR 2') || s.includes('SECONDARY 2') || s === 'S2') return 'S2';
    if (s.includes('SENIOR 1') || s.includes('SECONDARY 1') || s === 'S1') return 'S1';
    if (s.includes('MIDDLE 3') || s.includes('PREPARATORY 3') || s === 'M3') return 'M3';
    if (s.includes('MIDDLE 2') || s.includes('PREPARATORY 2') || s === 'M2') return 'M2';
    if (s.includes('MIDDLE 1') || s.includes('PREPARATORY 1') || s === 'M1') return 'M1';
    if (s.includes('JUNIOR 6') || s.includes('PRIMARY 6') || s === 'J6') return 'J6';
    if (s.includes('JUNIOR 5') || s.includes('PRIMARY 5') || s === 'J5') return 'J5';
    if (s.includes('JUNIOR 4') || s.includes('PRIMARY 4') || s === 'J4') return 'J4';
    return stage.slice(0, 3).toUpperCase();
  };

  const isInitialTeacherGrid = teacherFilter === 'All' && !searchQuery.trim() && !bypassTeacherSelection;

  return (
    <div className="space-y-6 animate-fadeIn" dir="rtl">
      {/* Header Info Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900/30 via-indigo-900/20 to-purple-900/30 border border-blue-500/20 p-6 md:p-8 backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-bold font-mono">
              <Sparkles size={14} className="animate-pulse" />
              <span>OP 26/27 Tasks Platform (Elkheta)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight arabic-text">
              قاعدة مهام ودروس العمليات (OP 26/27) ⚡
            </h1>
            <p className="text-sm text-muted arabic-text">
              تم سحب وعرض جميع مهام الدروس من منصة التحديثات بشكل كامل مع الحالات والربط المباشر.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Sync Button & Timestamp */}
            <div className="flex flex-col items-center gap-1.5">
              <button
                id="tour-sync-btn"
                onClick={handleSyncPlatform}
                disabled={isSyncing}
                className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold text-xs shadow-xl shadow-blue-500/25 transition-all hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-white/15"
                title="سحب وتحديث جميع المهام والدروس الجديدة من منصة tasks.elkheta.org"
              >
                <RefreshCw size={15} className={isSyncing ? "animate-spin text-white" : "text-white"} />
                <span className="font-extrabold">{isSyncing ? "جاري التحديث..." : "🔄 تحديث من المنصة"}</span>
              </button>
              {lastSyncTime && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-blue-300 font-mono font-bold bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 rounded-full shadow-sm">
                    ⏱️ آخر تحديث: {lastSyncTime}
                  </span>
                  <span className="text-[9px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm" title="يتم جلب وحفظ أحدث المهام ومزامنتها تلقائياً كل 15 دقيقة">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    تحديث تلقائي كل 15 دقيقة 🟢
                  </span>
                </div>
              )}
            </div>

            <div className="bg-black/30 border border-white/10 rounded-2xl px-5 py-3 text-center min-w-[100px]">
              <div className="text-2xl font-black text-blue-400 font-mono">{modeTasks.length}</div>
              <div className="text-[11px] text-muted font-bold">{isMarag3atMode ? 'مهام المراجعات (RE)' : 'إجمالي المهام'}</div>
            </div>

            {/* Collapse / Expand Toggle Button */}
            <button
              id="tour-stats-btn"
              onClick={toggleStats}
              className="flex items-center gap-2 px-4 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-blue-500/40 text-muted hover:text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
              title={showStats ? "طي بطاقات الإحصائيات" : "إظهار بطاقات الإحصائيات"}
            >
              <Layers size={15} className="text-blue-400" />
              <span>{showStats ? "طي الإحصائيات" : "إظهار الإحصائيات"}</span>
              {showStats ? <ChevronUp size={15} className="text-blue-400" /> : <ChevronDown size={15} className="text-blue-400" />}
            </button>
          </div>
        </div>

        {/* Sync feedback notification */}
        {syncFeedback && (
          <div className="mt-4 p-3 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-bold animate-fadeIn flex items-center justify-between">
            <span>{syncFeedback}</span>
            {lastSyncTime && <span className="font-mono text-muted text-[11px]">آخر تحديث: {lastSyncTime}</span>}
          </div>
        )}

        {/* Collapsible Stats Row */}
        <AnimatePresence>
          {showStats && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                <button
                  onClick={() => setStatusFilter('All')}
                  className={`p-3 rounded-2xl border transition-all text-right cursor-pointer ${
                    statusFilter === 'All'
                      ? 'bg-blue-500/20 border-blue-500/50 shadow-lg shadow-blue-500/10 scale-[1.02]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold text-muted flex items-center justify-between">
                    <span>الكل</span>
                    <Layers size={14} />
                  </div>
                  <div className="text-lg font-black text-white font-mono mt-1">{counts.all}</div>
                </button>

                <button
                  onClick={() => setStatusFilter('In Progress')}
                  className={`p-3 rounded-2xl border transition-all text-right cursor-pointer ${
                    statusFilter === 'In Progress'
                      ? 'bg-amber-500/20 border-amber-500/50 shadow-lg shadow-amber-500/10 scale-[1.02]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold text-amber-400 flex items-center justify-between">
                    <span>قيد العمل ⏳</span>
                    <Clock size={14} />
                  </div>
                  <div className="text-lg font-black text-amber-300 font-mono mt-1">{counts.inProgress}</div>
                </button>

                <button
                  onClick={() => setStatusFilter('Completed')}
                  className={`p-3 rounded-2xl border transition-all text-right cursor-pointer ${
                    statusFilter === 'Completed'
                      ? 'bg-emerald-500/20 border-emerald-500/50 shadow-lg shadow-emerald-500/10 scale-[1.02]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold text-emerald-400 flex items-center justify-between">
                    <span>مكتملة ✅</span>
                    <CheckCircle2 size={14} />
                  </div>
                  <div className="text-lg font-black text-emerald-300 font-mono mt-1">{counts.completed}</div>
                </button>

                <button
                  onClick={() => setStatusFilter('Pending')}
                  className={`p-3 rounded-2xl border transition-all text-right cursor-pointer ${
                    statusFilter === 'Pending'
                      ? 'bg-purple-500/20 border-purple-500/50 shadow-lg shadow-purple-500/10 scale-[1.02]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold text-purple-400 flex items-center justify-between">
                    <span>قيد الانتظار 🕒</span>
                    <AlertCircle size={14} />
                  </div>
                  <div className="text-lg font-black text-purple-300 font-mono mt-1">{counts.pending}</div>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Filter Controls Bar */}
      <div className="bg-[#0b1019]/80 border border-white/10 rounded-2xl p-4 backdrop-blur-xl flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="flex-1 min-w-[220px] relative">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted" size={16} />
          <input
            id="tour-search-input"
            type="text"
            placeholder="بحث باسم الدرس، المدرس، الكود، المرحلة..."
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim()) setBypassTeacherSelection(true);
            }}
            className="w-full bg-white/5 border border-white/10 rounded-xl pr-10 pl-4 py-2 text-xs font-bold text-white placeholder:text-muted/60 outline-none focus:border-blue-500 transition-all"
          />
        </div>

        {/* Stage Filter */}
        <div className="flex items-center gap-1.5">
          <GraduationCap size={14} className="text-muted shrink-0" />
          <select
            value={stageFilter}
            onChange={e => {
              setStageFilter(e.target.value);
              if (e.target.value !== 'All') setBypassTeacherSelection(true);
            }}
            className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="All" className="bg-[#0b1019] text-white">كل المراحل</option>
            <option value="GROUP:JUNIOR" className="bg-[#0b1019] text-blue-300 font-bold">كل Junior (الابتدائي)</option>
            <option value="GROUP:MIDDLE" className="bg-[#0b1019] text-blue-300 font-bold">كل Middle (الإعدادي)</option>
            <option value="GROUP:SENIOR" className="bg-[#0b1019] text-blue-300 font-bold">كل Senior (الثانوي)</option>
            {stagesList.map(st => (
              <option key={st} value={st} className="bg-[#0b1019] text-white">{st}</option>
            ))}
          </select>
        </div>

        {/* Teacher Filter */}
        <div className="flex items-center gap-1.5">
          <Filter size={14} className="text-muted shrink-0" />
          <select
            value={teacherFilter}
            onChange={e => {
              setTeacherFilter(e.target.value);
              if (e.target.value !== 'All') setBypassTeacherSelection(false);
            }}
            className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-blue-500 cursor-pointer max-w-[150px] truncate"
          >
            <option value="All" className="bg-[#0b1019] text-white">كل المدرسين</option>
            {teachersList.map(t => (
              <option key={t} value={t} className="bg-[#0b1019] text-white">{t}</option>
            ))}
          </select>
        </div>

        {/* Subject Filter */}
        <select
          value={subjectFilter}
          onChange={e => {
            setSubjectFilter(e.target.value);
            if (e.target.value !== 'All') setBypassTeacherSelection(true);
          }}
          className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-blue-500 cursor-pointer"
        >
          <option value="All" className="bg-[#0b1019] text-white">كل المواد</option>
          {subjectsList.map(sub => (
            <option key={sub} value={sub} className="bg-[#0b1019] text-white">{sub}</option>
          ))}
        </select>

        {/* Bunny Link Filter Pills */}
        <div id="tour-bunny-filters" className="flex items-center gap-1 bg-white/5 border border-white/10 p-1 rounded-xl">
          <button
            onClick={() => setBunnyFilter('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              bunnyFilter === 'All'
                ? 'bg-blue-600 text-white shadow-sm font-black scale-105'
                : 'text-muted hover:text-white'
            }`}
            title="عرض جميع الدروس"
          >
            الكل ({bunnyCounts.total})
          </button>
          <button
            onClick={() => setBunnyFilter('HasLink')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              bunnyFilter === 'HasLink'
                ? 'bg-emerald-600 text-white shadow-sm font-black scale-105'
                : 'text-emerald-400/80 hover:text-emerald-300 hover:bg-emerald-500/10'
            }`}
            title="فلترة الدروس التي تم رفعها ولها لينك Bunny"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] animate-pulse"></span>
            <span>له لينك 🟢 ({bunnyCounts.hasLink})</span>
          </button>
          <button
            onClick={() => setBunnyFilter('NoLink')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              bunnyFilter === 'NoLink'
                ? 'bg-amber-600 text-white shadow-sm font-black scale-105'
                : 'text-amber-400/80 hover:text-amber-300 hover:bg-amber-500/10'
            }`}
            title="فلترة الدروس التي لم تُرفع بعد / قيد التصوير"
          >
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            <span>بدون لينك 🟡 ({bunnyCounts.noLink})</span>
          </button>
        </div>

        {(searchQuery || stageFilter !== 'All' || teacherFilter !== 'All' || subjectFilter !== 'All' || statusFilter !== 'All' || bunnyFilter !== 'All') && (
          <button
            onClick={() => {
              setSearchQuery('');
              setStageFilter('All');
              setTeacherFilter('All');
              setSubjectFilter('All');
              setStatusFilter('All');
              setBunnyFilter('All');
              setBypassTeacherSelection(false);
            }}
            className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            title="إعادة ضبط ومسح جميع الفلاتر"
          >
            <Undo2 size={13} />
            <span>إعادة ضبط الفلاتر</span>
          </button>
        )}

        <div className="text-xs text-muted font-mono font-bold mr-auto">
          النتائج: <span className="text-blue-400">{filteredTasks.length}</span>
        </div>
      </div>

      {/* Selected Teacher Return Banner */}
      {teacherFilter !== 'All' && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-gradient-to-r from-blue-900/40 via-indigo-900/30 to-blue-900/40 border border-blue-500/30 rounded-2xl p-4 shadow-lg"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-500/40 text-blue-400 flex items-center justify-center font-bold">
              <User size={22} />
            </div>
            <div>
              <div className="text-xs text-muted font-bold">المدرس المحدد:</div>
              <div className="text-lg font-black text-white arabic-text">{teacherFilter}</div>
            </div>
          </div>

          <button
            onClick={() => {
              setTeacherFilter('All');
              setBypassTeacherSelection(false);
            }}
            className="flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/15 hover:border-white/30 rounded-xl text-xs font-bold text-white transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-md"
          >
            <Undo2 size={16} className="text-blue-400" />
            <span>رجوع لاختيار المدرس</span>
          </button>
        </motion.div>
      )}

      {/* Main Content: Teacher Selection Cards Grid vs Operations-Style Tasks Table */}
      {isInitialTeacherGrid ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-[#0b1019]/90 border border-white/10 rounded-3xl p-6 md:p-10 backdrop-blur-xl shadow-2xl space-y-8"
        >
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h3 className="text-2xl md:text-3xl font-black text-white arabic-text tracking-tight">
              اختر المدرس
            </h3>
            <p className="text-sm text-muted arabic-text">
              يرجى اختيار المدرس لعرض العمليات والدروس الخاصة به
            </p>
            <button
              onClick={() => setBypassTeacherSelection(true)}
              className="mt-3 inline-flex items-center gap-2 px-5 py-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 hover:text-blue-300 font-bold rounded-xl text-xs transition-all cursor-pointer shadow-sm hover:scale-105"
            >
              <Layers size={14} />
              <span>{isMarag3atMode ? `عرض جميع مهام المراجعات (RE) مباشرة (${modeTasks.length} مهمة)` : `عرض جميع العمليات والمهام مباشرة (${modeTasks.length} مهمة)`}</span>
            </button>
          </div>

          {/* Teacher Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {teachersWithCounts.map((item, idx) => (
              <motion.button
                key={item.teacher}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.015, 0.35) }}
                onClick={() => {
                  setTeacherFilter(item.teacher);
                  setBypassTeacherSelection(false);
                }}
                className="bg-white/5 border border-white/10 hover:bg-gradient-to-b hover:from-blue-500/15 hover:to-indigo-500/10 hover:border-blue-500/50 hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300 rounded-2xl p-6 text-center group cursor-pointer relative overflow-hidden flex flex-col items-center justify-between min-h-[160px]"
              >
                <div className="w-14 h-14 mx-auto bg-white/5 rounded-full flex items-center justify-center mb-3 group-hover:bg-blue-500/20 group-hover:scale-110 transition-all text-muted group-hover:text-blue-400 border border-white/5 group-hover:border-blue-500/30">
                  <User size={24} />
                </div>
                
                <div className="w-full">
                  <span className="font-extrabold text-white text-sm block truncate arabic-text group-hover:text-blue-300" title={item.teacher}>
                    {item.teacher}
                  </span>
                </div>

                <div className="flex items-center justify-center gap-2 mt-3 pt-3 border-t border-white/5 w-full">
                  {item.subject && (
                    <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded-md border border-white/10 text-muted font-mono">
                      {item.subject}
                    </span>
                  )}
                  <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-mono font-bold group-hover:text-blue-400 transition-colors">
                    {item.count} RECORDS
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        </motion.div>
      ) : (
        /* Operations-Style Table Container matching User's UI with precise LTR column arrangement */
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#0b1019]/90 border border-white/10 rounded-3xl overflow-hidden shadow-2xl backdrop-blur-xl relative"
        >
          <div className="overflow-x-auto min-h-[450px]">
            <table className="w-full border-collapse table-fixed" dir="ltr">
              <thead>
                <tr className="bg-white/[0.02] border-b border-white/[0.06] text-[10px] font-black text-muted tracking-wider uppercase">
                  <th className="w-[32%] px-8 py-5 text-left">
                    <span className="inline-block px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-white font-mono text-[10px]">
                      OPERATION DETAILS
                    </span>
                  </th>
                  <th className="w-[20%] px-3 py-5 text-center">
                    <span className="inline-block px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-white font-mono text-[10px]">
                      TEACHER / SUBJECT
                    </span>
                  </th>
                  <th className="w-[8%] px-3 py-5 text-center">
                    <span className="inline-block px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-white font-mono text-[10px]">
                      TERM
                    </span>
                  </th>
                  <th className="w-[12%] px-3 py-5 text-center">
                    <span className="inline-block px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-white font-mono text-[10px]">
                      SMARTBOARD
                    </span>
                  </th>
                  <th className="w-[14%] px-3 py-5 text-center relative">
                    <div id="tour-bunny-col-header" ref={bunnyDropdownRef} className="inline-block relative">
                      <button
                        onClick={() => setShowBunnyDropdown(prev => !prev)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-[10px] font-bold transition-all cursor-pointer shadow-sm ${
                          bunnyFilter === 'HasLink'
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-emerald-500/10'
                            : bunnyFilter === 'NoLink'
                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-amber-500/10'
                            : 'bg-white/5 border-white/10 text-white hover:bg-white/10 hover:border-blue-500/50'
                        }`}
                        title="فلترة حالة روابط Bunny"
                      >
                        <span>LINK BUNNY</span>
                        {bunnyFilter === 'HasLink' && <span className="w-2 h-2 rounded-full bg-emerald-400"></span>}
                        {bunnyFilter === 'NoLink' && <span className="w-2 h-2 rounded-full bg-amber-400"></span>}
                        <ChevronDown size={12} className={`transition-transform duration-200 ${showBunnyDropdown ? 'rotate-180 text-blue-400' : 'text-muted'}`} />
                      </button>

                      {showBunnyDropdown && (
                        <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-[#0e1420] border border-white/15 rounded-2xl shadow-2xl p-1.5 z-50 min-w-[175px] flex flex-col gap-1 backdrop-blur-xl animate-fadeIn" dir="rtl">
                          <button
                            onClick={() => { setBunnyFilter('All'); setShowBunnyDropdown(false); }}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              bunnyFilter === 'All'
                                ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
                                : 'text-muted hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <span>عرض الكل</span>
                            <span className="font-mono text-[11px] opacity-75">({bunnyCounts.total})</span>
                          </button>
                          <button
                            onClick={() => { setBunnyFilter('HasLink'); setShowBunnyDropdown(false); }}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              bunnyFilter === 'HasLink'
                                ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                                : 'text-emerald-400/80 hover:bg-emerald-500/10 hover:text-emerald-300'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]"></span>
                              <span>له لينك 🟢</span>
                            </div>
                            <span className="font-mono text-[11px] opacity-75">({bunnyCounts.hasLink})</span>
                          </button>
                          <button
                            onClick={() => { setBunnyFilter('NoLink'); setShowBunnyDropdown(false); }}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              bunnyFilter === 'NoLink'
                                ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                                : 'text-amber-400/80 hover:bg-amber-500/10 hover:text-amber-300'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                              <span>بدون لينك 🟡</span>
                            </div>
                            <span className="font-mono text-[11px] opacity-75">({bunnyCounts.noLink})</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </th>
                  <th className="w-[10%] px-3 py-5 text-center text-purple-400 font-black arabic-text">
                    {isMarag3atMode ? 'نشر اليوتيوب لوحدها' : 'نشر يوتيوب'}
                  </th>
                  <th id="tour-merge-col" className="w-[8%] px-3 py-5 text-center text-purple-400 font-black arabic-text">
                    <div className="flex items-center justify-center gap-1.5">
                      <span>{isMarag3atMode ? 'مراجعة تتجمع 📚' : 'تجميعة 🔗'}</span>
                      {selectedTasks.length > 0 && (
                        <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-black flex items-center justify-center shadow-lg shadow-purple-600/50 animate-bounce">
                          {selectedTasks.length}
                        </span>
                      )}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.03] text-xs font-bold">
                {filteredTasks.slice(0, 100).map((task, index) => {
                  const isCopied = copiedId === task.id;
                  const isSelected = selectedTasks.includes(task.id);
                  const stageShort = getStageShort(task.stage);
                  const normFull = String(task.fullName || '').trim().toLowerCase();
                  const normFiling = String(task.filingName || '').trim().toLowerCase();
                  const isTransferred = transferredKeys.has('yt-op27-' + task.id) || 
                    transferredKeys.has(task.id) || 
                    (task.fullName ? transferredKeys.has(task.fullName) : false) ||
                    (normFull ? transferredKeys.has(normFull) : false) ||
                    (task.filingName ? transferredKeys.has(task.filingName) : false) ||
                    (normFiling ? transferredKeys.has(normFiling) : false) ||
                    transferredKeys.has(`[يوتيوب] ${task.name || task.fullName}`) || 
                    transferredKeys.has(`[يوتيوب] ${task.fullName || task.name}`);
                  const isInMarag3atRow = Boolean(
                    marag3atKeys?.has('tgm-yt-op27-' + task.id) ||
                    marag3atKeys?.has('yt-op27-' + task.id)
                  );
                  const isInAddedSet = Boolean(
                    addedLessonKeys && (
                      addedLessonKeys.has(String(task.id).toLowerCase()) ||
                      addedLessonKeys.has(('yt-op27-' + task.id).toLowerCase()) ||
                      addedLessonKeys.has(('tgm-yt-op27-' + task.id).toLowerCase()) ||
                      (normFull && addedLessonKeys.has(normFull)) ||
                      (normFiling && addedLessonKeys.has(normFiling))
                    )
                  );
                  const isAlreadyAdded = isTransferred || isInMarag3atRow || isInAddedSet;
                  const isAddedAsSingle = Boolean(
                    singleAddedKeys && (
                      singleAddedKeys.has(String(task.id).toLowerCase()) ||
                      singleAddedKeys.has(('yt-op27-' + task.id).toLowerCase()) ||
                      (normFull && singleAddedKeys.has(normFull)) ||
                      (normFiling && singleAddedKeys.has(normFiling))
                    )
                  );

                  return (
                    <motion.tr
                      key={task.id || index}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index * 0.005, 0.3) }}
                      className={`transition-all duration-300 border-b border-white/[0.03] ${
                        isSelected
                          ? 'bg-purple-500/[0.08] shadow-[inset_0_0_20px_rgba(168,85,247,0.18)] ring-1 ring-purple-500/40'
                          : isAlreadyAdded
                            ? 'bg-emerald-500/[0.08] hover:bg-emerald-500/[0.14] border-l-2 border-l-emerald-400/70'
                            : 'hover:bg-white/[0.02]'
                      }`}
                    >
                      {/* Operation Details Column */}
                      <td className="px-8 py-5 text-left">
                        <div className="flex flex-col text-left">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-white arabic-text truncate" title={task.name || task.fullName}>
                              {task.name || task.fullName}
                            </span>
                            {isAlreadyAdded && (
                              <span
                                className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black arabic-text shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.2)]"
                                title={isMarag3atMode ? 'تمت إضافة هذه المراجعة مسبقاً' : 'تمت إضافة هذا الدرس مسبقاً'}
                              >
                                ✓ مضافة
                              </span>
                            )}
                          </div>
                          <div 
                            onClick={() => handleCopy(task.fullName, task.id)}
                            className="inline-flex items-center gap-1.5 mt-1 cursor-pointer group/code max-w-full"
                            title="اضغط لنسخ كود التاسك الكامل"
                          >
                            <span className="text-[10px] text-muted/70 group-hover/code:text-blue-300 font-mono truncate tracking-wider uppercase transition-colors" dir="ltr">
                              {task.fullName}
                            </span>
                            <div className="p-1 rounded-md bg-white/5 group-hover/code:bg-blue-500/20 border border-white/10 group-hover/code:border-blue-500/30 text-muted group-hover/code:text-blue-300 transition-all shrink-0 flex items-center justify-center">
                              {isCopied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                            </div>
                            {isCopied && (
                              <span className="text-[10px] text-emerald-400 font-bold font-mono animate-fadeIn shrink-0">
                                تم النسخ ✓
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Teacher / Subject Chip Column */}
                      <td className="px-3 py-5 text-center">
                        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 max-w-[200px] truncate shadow-sm">
                          <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0 shadow-sm" />
                          <span className="text-[11px] font-extrabold text-white truncate arabic-text">
                            {task.teacher}
                          </span>
                        </div>
                      </td>

                      {/* Term / Stage Pill Column */}
                      <td className="px-3 py-5 text-center">
                        <div className="flex flex-col gap-1 items-center justify-center">
                          <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-muted font-bold">
                            T1
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-[10px] font-mono text-blue-300 font-bold">
                            {stageShort}
                          </span>
                        </div>
                      </td>

                      {/* Smartboard / Subject Column */}
                      <td className="px-3 py-5 text-center">
                        <span className="inline-block px-3.5 py-1.5 rounded-full bg-blue-900/20 border border-blue-500/30 text-blue-300 text-[11px] font-extrabold tracking-wider">
                          {task.subject ? task.subject.toUpperCase() : 'SMARTBOARD'}
                        </span>
                      </td>

                      {/* Link Bunny / Date Column */}
                      <td className="px-3 py-5 text-center">
                        <BunnyLinkPill task={task} />
                      </td>

                      {/* Publish Youtube Column */}
                      <td className="px-3 py-5 text-center">
                        <div className="flex flex-col items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              if (isMarag3atMode && isAddedAsSingle) {
                                setDuplicateSingleModalTask(task);
                                return;
                              }
                              if (onExecuteSingleTransfer) {
                                onExecuteSingleTransfer(task, isMarag3atMode ? true : !isTransferred);
                              } else {
                                handleSingleTransfer(task);
                              }
                            }}
                            className={`w-11 h-11 rounded-2xl border flex items-center justify-center mx-auto transition-all hover:scale-110 active:scale-95 cursor-pointer shadow-md group/yt ${
                              (isMarag3atMode ? isAlreadyAdded : isTransferred)
                                ? 'bg-purple-600/30 border-purple-400 text-purple-300 shadow-[0_0_20px_rgba(168,85,247,0.5)] ring-2 ring-purple-400/60'
                                : 'bg-white/5 border-white/10 hover:bg-purple-600/20 hover:border-purple-500/40 text-muted hover:text-purple-300'
                            }`}
                            title={
                              isMarag3atMode
                                ? isAddedAsSingle
                                  ? 'مضافة بالفعل كنسخة أحادية — اضغط لتأكيد إضافة نسخة تانية'
                                  : isAlreadyAdded
                                    ? 'مضافة مسبقاً ضمن تجميعة — اضغط لإضافة نسخة أحادية في شيت المرحلة والمراجعات'
                                    : 'تحويل ونشر الدرس لشيت المرحلة والمراجعات'
                                : isTransferred
                                  ? 'تم وضعه فى شيت المرحلة بنجاح (اضغط للإلغاء والحذف من الشيت)'
                                  : 'تحويل ونشر الدرس لشيت المرحلة'
                            }
                          >
                            <MonitorPlay size={20} className={(isMarag3atMode ? isAlreadyAdded : isTransferred) ? "text-purple-300 animate-pulse" : "group-hover/yt:text-purple-400 transition-transform"} />
                          </button>
                          {isMarag3atMode && isAlreadyAdded && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isAddedAsSingle) {
                                  setDuplicateSingleModalTask(task);
                                  return;
                                }
                                if (onExecuteSingleTransfer) {
                                  onExecuteSingleTransfer(task, true);
                                } else {
                                  handleSingleTransfer(task);
                                }
                              }}
                              className="px-2 py-0.5 rounded-lg text-[10px] font-black arabic-text border bg-emerald-500/15 border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/25 hover:border-emerald-300/70 transition-all cursor-pointer whitespace-nowrap hover:scale-105 active:scale-95 shadow-[0_0_8px_rgba(16,185,129,0.2)]"
                              title="اضغط لإضافة نسخة جديدة من هذه المراجعة في شيت السنة والمراجعات"
                            >
                              + نسخة تانية
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Tagme3a Checkbox Column */}
                      <td className="px-3 py-5 text-center">
                        {(() => {
                          const isDifferentTeacher = Boolean(
                            selectedTeacher && 
                            task.teacher && 
                            task.teacher.trim().toLowerCase() !== selectedTeacher.toLowerCase()
                          );
                          const isDifferentStage = Boolean(
                            selectedStageGid && 
                            getTargetStage26(task).gid !== selectedStageGid
                          );
                          const isSelectionLocked = isDifferentTeacher || isDifferentStage;

                          const selectedOrderNum = selectedTasks.indexOf(task.id) + 1;

                          return (
                            <div className="inline-flex items-center justify-center gap-1.5">
                              {selectedOrderNum > 0 && (
                                <span
                                  className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-black font-mono flex items-center justify-center shadow-md shadow-purple-600/40 shrink-0"
                                  title={`الترتيب في التجميعة: #${selectedOrderNum}`}
                                >
                                  {selectedOrderNum}
                                </span>
                              )}
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectTask(task.id)}
                                className={`w-5 h-5 accent-purple-600 rounded transition-all ${
                                  isSelectionLocked
                                    ? 'opacity-25 cursor-not-allowed filter grayscale'
                                    : 'cursor-pointer hover:scale-110'
                                }`}
                                title={
                                  isDifferentTeacher
                                    ? `مدرس مختلف (${task.teacher}) - تم تحديد دروس للمدرس (${selectedTeacher})`
                                    : isDifferentStage
                                      ? 'مرحلة دراسية مختلفة - لا يمكن الدمج إلا لنفس المرحلة'
                                      : isMarag3atMode
                                        ? 'تحديد لإرسالها للمراجعات'
                                        : 'تحديد لإضافتها للتجميعة'
                                }
                              />
                            </div>
                          );
                        })()}
                      </td>
                    </motion.tr>
                  );
                })}

                {filteredTasks.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-20 text-center text-muted">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <Search size={32} className="opacity-30" />
                        <div className="text-sm font-bold">لا توجد دروس أو عمليات مطابقة لخيارات البحث</div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Footer count indicator */}
          {filteredTasks.length > 100 && (
            <div className="px-6 py-4 bg-white/[0.02] border-t border-white/[0.05] text-center text-xs text-muted font-bold" dir="rtl">
              يتم عرض أول 100 نتيجة من إجمالي <span className="text-blue-400 font-mono">{filteredTasks.length}</span> مهمة. استخدم البحث بالأعلى للوصول لأي درس محدد.
            </div>
          )}
        </motion.div>
      )}

      {/* Duplicate Single Copy Confirmation Modal (Marag3at Mode) */}
      <AnimatePresence>
        {duplicateSingleModalTask && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setDuplicateSingleModalTask(null)}
            dir="rtl"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[#0e1525] border-2 border-amber-400/50 shadow-[0_0_50px_rgba(245,158,11,0.3)] p-6 space-y-5 text-right"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <AlertCircle size={22} />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-base font-black text-amber-200 arabic-text">
                    ⚠️ الحصة دي مضافة بالفعل (نسخة أحادية)!
                  </h3>
                  <p className="text-xs text-slate-300 arabic-text leading-relaxed">
                    الحصة <span className="font-black text-white">"{duplicateSingleModalTask.name || duplicateSingleModalTask.fullName}"</span> موجودة بالفعل كـ (نشر يوتيوب لوحدها) في قسم المراجعات. هل متأكد إنك عايز تضيف نسخة تانية متكررة؟
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setDuplicateSingleModalTask(null)}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-black arabic-text transition-all cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetTask = duplicateSingleModalTask;
                    setDuplicateSingleModalTask(null);
                    if (onExecuteSingleTransfer) {
                      onExecuteSingleTransfer(targetTask, true);
                    } else {
                      handleSingleTransfer(targetTask);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black arabic-text shadow-lg shadow-amber-500/30 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
                >
                  أيوة، ضيف نسخة تانية
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Bottom Bar for Selected Merge Tasks (Matching Screenshot) */}
      <AnimatePresence>
        {selectedTasks.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0d121c]/95 border-2 border-purple-500/50 backdrop-blur-2xl px-6 py-4 rounded-3xl shadow-[0_0_50px_rgba(147,51,234,0.6)] flex flex-col gap-3 text-white max-w-4xl w-[95%]"
            dir="rtl"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400 font-bold text-lg animate-pulse shrink-0">
                  {selectedTasks.length}
                </div>
                <div className="flex flex-col text-right min-w-0">
                  <span className="text-sm md:text-base font-bold text-white arabic-text flex items-center gap-2 flex-wrap">
                    <span>{isMarag3atMode ? 'تم تحديد عدة دروس لإرسالها للمراجعات 📚' : 'تم تحديد عدة دروس لتجميعها معاً في يوتيوب 🔗'}</span>
                    {selectedTeacher && (
                      <span className="text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2.5 py-0.5 rounded-lg">
                        المدرس: {selectedTeacher}
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-300 font-black arabic-text font-mono">
                      ⏱️ إجمالي الوقت: {formattedTotalTime}
                    </span>
                    <span className="text-[11px] text-purple-300/80 arabic-text">
                      الترتيب حسب اختيارك (يمكنك التعديل بالأسهم)
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={handleExecuteMerge}
                  className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold arabic-text rounded-2xl shadow-lg shadow-purple-600/40 transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-2 text-xs"
                >
                  <span>{isMarag3atMode ? 'إرسال للمراجعات 🚀' : 'تجميع وتحويل للمرحلة 🚀'}</span>
                </button>
                <button
                  onClick={() => setSelectedTasks([])}
                  className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-muted hover:text-white font-bold arabic-text rounded-2xl transition-all cursor-pointer text-xs"
                >
                  إلغاء
                </button>
              </div>
            </div>

            {/* Ordered Lesson Chips with Reorder Controls */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-white/10 max-h-28 overflow-y-auto">
              {selectedTaskObjects.map((item, idx) => (
                <div
                  key={item.id}
                  className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-xl bg-purple-500/15 border border-purple-400/35 text-xs max-w-full"
                >
                  <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-black font-mono flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-[11px] font-bold text-purple-100 arabic-text truncate max-w-[200px]" title={item.name || item.fullName}>
                    {item.name || item.fullName}
                  </span>
                  <div className="inline-flex items-center gap-0.5 mr-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSelectedTask(idx, -1)}
                      className="w-5 h-5 rounded-md bg-white/10 hover:bg-purple-500/40 disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center text-white text-[10px] transition-colors cursor-pointer"
                      title="تقديم خطوة للأول"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === selectedTaskObjects.length - 1}
                      onClick={() => moveSelectedTask(idx, 1)}
                      className="w-5 h-5 rounded-md bg-white/10 hover:bg-purple-500/40 disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center text-white text-[10px] transition-colors cursor-pointer"
                      title="تأخير خطوة للخلف"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSelectTask(item.id)}
                      className="w-5 h-5 rounded-md bg-rose-500/20 hover:bg-rose-500/45 flex items-center justify-center text-rose-300 text-[11px] font-black transition-colors cursor-pointer"
                      title="إزالة من التجميعة"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
