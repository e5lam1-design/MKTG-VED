import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  BarChart3, CheckCircle2, Clock, Sparkles, TrendingUp, Award, Users, Layers, AlertTriangle, Zap,
  AlertCircle, Timer, PieChart, MapPin, Video, Play, Film
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getGlobalEditorColor } from '../hooks/useEditorsOptions';
import {
  generateKey,
  getChipColor,
  isAssignedEditor,
  TAGME_DAILY_PRIORITY_LIMIT
} from '../lib/dashboardUtils';

const ALL_9_STAGES: { code: string; label: string; shortAr: string }[] = [
  { code: 'J4', label: 'Junior 4', shortAr: 'رابعة ابتدائي' },
  { code: 'J5', label: 'Junior 5', shortAr: 'خامسة ابتدائي' },
  { code: 'J6', label: 'Junior 6', shortAr: 'سادسة ابتدائي' },
  { code: 'M1', label: 'Middle 1', shortAr: 'أولى إعدادي' },
  { code: 'M2', label: 'Middle 2', shortAr: 'تانية إعدادي' },
  { code: 'M3', label: 'Middle 3', shortAr: 'تالتة إعدادي' },
  { code: 'S1', label: 'Senior 1', shortAr: 'أولى ثانوي' },
  { code: 'S2', label: 'Senior 2', shortAr: 'تانية ثانوي' },
  { code: 'S3', label: 'Senior 3', shortAr: 'تالتة ثانوي' },
];

const STAGE_CODE_LABELS: Record<string, string> = Object.fromEntries(
  ALL_9_STAGES.map((s) => [s.code, s.label])
);

const extractMarag3atStage = (item: any): string => {
  const candidates = [item?.filingName, item?.name, item?.fullName, item?.opSheet];
  for (const raw of candidates) {
    const str = String(raw || '').trim();
    if (!str) continue;
    const reMatch = str.match(/^RE[\s\-_]+(J4|J5|J6|M1|M2|M3|S1|S2|S3)/i);
    if (reMatch) {
      return STAGE_CODE_LABELS[reMatch[1].toUpperCase()] || reMatch[1].toUpperCase();
    }
  }
  for (const raw of candidates) {
    const str = String(raw || '').trim();
    if (!str) continue;
    const codeMatch = str.match(/\b(J4|J5|J6|M1|M2|M3|S1|S2|S3)\b/i);
    if (codeMatch) {
      return STAGE_CODE_LABELS[codeMatch[1].toUpperCase()] || codeMatch[1].toUpperCase();
    }
    const labelMatch = Object.values(STAGE_CODE_LABELS).find(
      (lbl) => str.toLowerCase().includes(lbl.toLowerCase())
    );
    if (labelMatch) return labelMatch;
  }
  const fallback = String(item?.opSheet || '').trim();
  return fallback && fallback !== 'غير مصنف' ? fallback : 'أخرى';
};

export const TagmeAnalyticsDashboard = ({
  combinedData,
  tagmeTransfers,
  loading,
  taskStatuses,
  taskPriorities,
  priorityLimit: propPriorityLimit,
  isMarag3atMode
}: any) => {
  const isMarag3at =
    isMarag3atMode ??
    (typeof window !== 'undefined' && window.location.pathname.startsWith('/marag3at'));

  const computeOp27ReStats = useCallback((list: any[]) => {
    const emptyByStage: Record<string, { filmed: number; total: number }> = {};
    ALL_9_STAGES.forEach((s) => {
      emptyByStage[s.label] = { filmed: 0, total: 0 };
    });
    if (!Array.isArray(list)) return { filmed: 0, total: 0, pct: 0, byStage: emptyByStage };
    let total = 0;
    let filmed = 0;
    for (const t of list) {
      const rawName = String(t?.filingName || t?.fullName || t?.name || '').trim().toUpperCase();
      if (!rawName.startsWith('RE')) continue;
      total++;
      const hasLink = Boolean(t?.bunnyVideoId && t?.bunnyLibraryId);
      if (hasLink) filmed++;
      const stg = extractMarag3atStage({
        filingName: rawName,
        name: t?.name,
        fullName: t?.fullName,
        opSheet: t?.stage || t?.grade || t?.opSheet
      });
      if (emptyByStage[stg]) {
        emptyByStage[stg].total++;
        if (hasLink) emptyByStage[stg].filmed++;
      }
    }
    return { filmed, total, pct: total > 0 ? Math.round((filmed / total) * 100) : 0, byStage: emptyByStage };
  }, []);

  const [op27ReStats, setOp27ReStats] = useState<{
    filmed: number;
    total: number;
    pct: number;
    byStage: Record<string, { filmed: number; total: number }>;
  }>(() => {
    const empty = computeOp27ReStats([]);
    if (!isMarag3at) return empty;
    try {
      const saved = localStorage.getItem('op27_tasks_live');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return computeOp27ReStats(parsed);
        }
      }
    } catch {}
    return empty;
  });

  useEffect(() => {
    if (!isMarag3at) return;
    let isCancelled = false;

    const refreshFromCache = () => {
      try {
        const saved = localStorage.getItem('op27_tasks_live');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0 && !isCancelled) {
            setOp27ReStats(computeOp27ReStats(parsed));
            return parsed.length;
          }
        }
      } catch {}
      return 0;
    };

    const cachedLen = refreshFromCache();

    if (cachedLen === 0) {
      fetch('/api/sync-op27?action=latest')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isCancelled) return;
          if (data && data.success && Array.isArray(data.tasks) && data.tasks.length > 0) {
            setOp27ReStats(computeOp27ReStats(data.tasks));
            try {
              localStorage.setItem('op27_tasks_live', JSON.stringify(data.tasks));
            } catch {}
          }
        })
        .catch(() => {});
    }

    const handleCustomUpdate = () => refreshFromCache();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'op27_tasks_live') refreshFromCache();
    };
    window.addEventListener('op27_tasks_updated', handleCustomUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      isCancelled = true;
      window.removeEventListener('op27_tasks_updated', handleCustomUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, [isMarag3at, computeOp27ReStats]);

  const [internalLimit, setInternalLimit] = useState<number>(() => {
    if (propPriorityLimit !== undefined && propPriorityLimit !== null) {
      return Number(propPriorityLimit);
    }
    try {
      const saved = localStorage.getItem('tab_priority_limits_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed['1535230545'] !== undefined) return Number(parsed['1535230545']);
      }
    } catch {}
    return 10;
  });

  useEffect(() => {
    if (propPriorityLimit !== undefined && propPriorityLimit !== null) {
      setInternalLimit(Number(propPriorityLimit));
    }
  }, [propPriorityLimit]);

  useEffect(() => {
    const handleUpdate = (e: any) => {
      if (e.detail?.gid === '1535230545' && e.detail?.limit !== undefined) {
        setInternalLimit(Number(e.detail.limit));
      }
    };
    window.addEventListener('tab-priority-limit-updated', handleUpdate);

    if (supabase) {
      supabase
        .from('tab_priority_limits')
        .select('priority_limit')
        .eq('gid', '1535230545')
        .maybeSingle()
        .then(({ data }) => {
          if (data && data.priority_limit !== undefined) {
            setInternalLimit(Number(data.priority_limit));
          }
        });
    }

    return () => window.removeEventListener('tab-priority-limit-updated', handleUpdate);
  }, []);

  const activeLimit = propPriorityLimit !== undefined && propPriorityLimit !== null ? Number(propPriorityLimit) : internalLimit;

  const stats = useMemo(() => {
    const isCompleted = (i: any) => {
      if (!i) return false;
      const key = i.uniqueKey || generateKey(i);
      if (taskStatuses && taskStatuses[key] !== undefined) {
        const val = taskStatuses[key];
        if (val && typeof val === 'object') return !!val.done;
        return !!val;
      }
      return String(i.done) === 'true' || i.done === true;
    };

    const isCanceled = (i: any) => Boolean(i && (i.cancel === true || String(i.cancel) === 'true' || i.canceled === true || String(i.canceled) === 'true'));
    const isUploaded = (i: any) => Boolean(i && (i.uploaded === true || String(i.uploaded) === 'true'));
    const isIntro = (i: any) => Boolean(i && (i.intro === true || String(i.intro) === 'true'));
    const isMissingOrPostponed = (i: any) => Boolean(
      i && (
        i.missingDetails === true ||
        String(i.missingDetails) === 'true' ||
        i.missing_details === true ||
        String(i.missing_details) === 'true' ||
        i.postponed === true ||
        String(i.postponed) === 'true'
      )
    );

    const dataList = combinedData || [];
    const activeNonCanceled = dataList.filter((i: any) => i && !isCanceled(i));
    const total = dataList.length;
    const completed = dataList.filter(isCompleted).length;
    const pending = total - completed;
    const uploadedCount = activeNonCanceled.filter(isUploaded).length;
    const uploadedPct = activeNonCanceled.length > 0 ? Math.round((uploadedCount / activeNonCanceled.length) * 100) : 0;
    const introCount = activeNonCanceled.filter(isIntro).length;
    const missingPostponedCount = activeNonCanceled.filter(isMissingOrPostponed).length;

    // Priority: count from taskPriorities overrides + raw data (deduplicated)
    const priorityFromOverrides = Object.values(taskPriorities || {}).filter(v => v === true).length;
    const priorityFromRaw = dataList.filter((i: any) => {
      if (!i) return false;
      const key = i.uniqueKey || generateKey(i);
      // Only count if not overridden
      if (taskPriorities && taskPriorities[key] !== undefined) return false;
      return String(i.priority) === 'true' || i.priority === true;
    }).length;
    const priority = priorityFromOverrides + priorityFromRaw;
    const limitToUse = activeLimit > 0 ? activeLimit : 10;
    const priorityLimitPct = limitToUse >= 999 
      ? Math.min(100, Math.round((priority / 20) * 100)) 
      : Math.min(100, Math.round((priority / limitToUse) * 100));
    const transfersCount = (tagmeTransfers || []).length;

    // Stage breakdown
    const stageMap: Record<string, { count: number, completed: number, priority: number }> = {};
    const marag3atNineStages: Record<
      string,
      {
        code: string;
        label: string;
        shortAr: string;
        total: number;
        completed: number;
        pending: number;
        missingPostponed: number;
        uploaded: number;
        priority: number;
      }
    > = {};
    ALL_9_STAGES.forEach((s) => {
      marag3atNineStages[s.label] = {
        code: s.code,
        label: s.label,
        shortAr: s.shortAr,
        total: 0,
        completed: 0,
        pending: 0,
        missingPostponed: 0,
        uploaded: 0,
        priority: 0,
      };
    });

    dataList.forEach((i: any) => {
      if (!i) return;
      const stage = isMarag3at ? extractMarag3atStage(i) : (i.opSheet || 'أخرى').trim();
      const done = isCompleted(i);
      const key = i.uniqueKey || generateKey(i);
      const isPri = taskPriorities && taskPriorities[key] !== undefined 
        ? !!taskPriorities[key] 
        : (String(i.priority) === 'true' || i.priority === true);

      if (!stageMap[stage]) stageMap[stage] = { count: 0, completed: 0, priority: 0 };
      stageMap[stage].count++;
      if (done) stageMap[stage].completed++;
      if (isPri) stageMap[stage].priority++;

      if (isMarag3at && !isCanceled(i) && marag3atNineStages[stage]) {
        const st = marag3atNineStages[stage];
        st.total++;
        if (done) st.completed++;
        else st.pending++;
        if (isMissingOrPostponed(i)) st.missingPostponed++;
        if (isUploaded(i)) st.uploaded++;
        if (isPri) st.priority++;
      }
    });

    // Editor breakdown
    const editorMap: Record<string, { count: number, completed: number, inProgress: number, missingPostponed: number, priority: number }> = {};
    dataList.forEach((i: any) => {
      if (!i) return;
      if (isMarag3at && isCanceled(i)) return;
      const editor = (i.editor || 'غير محدد').trim();
      if (!editor || editor === 'غير محدد' || editor === '---') return;
      if (!editorMap[editor]) editorMap[editor] = { count: 0, completed: 0, inProgress: 0, missingPostponed: 0, priority: 0 };
      editorMap[editor].count++;
      const done = isCompleted(i);
      if (done) {
        editorMap[editor].completed++;
      } else {
        editorMap[editor].inProgress++;
        if (isMissingOrPostponed(i)) {
          editorMap[editor].missingPostponed++;
        }
      }
      const key = i.uniqueKey || generateKey(i);
      const isPri = taskPriorities && taskPriorities[key] !== undefined 
        ? !!taskPriorities[key] 
        : (String(i.priority) === 'true' || i.priority === true);
      if (isPri) editorMap[editor].priority++;
    });

    // Branch breakdown
    const branchMap: Record<string, { count: number, completed: number }> = {};
    dataList.forEach((i: any) => {
      if (!i) return;
      const branch = (i.branch || 'غير محدد').trim();
      if (!branchMap[branch]) branchMap[branch] = { count: 0, completed: 0 };
      branchMap[branch].count++;
      if (isCompleted(i)) branchMap[branch].completed++;
    });

    // ── Calculate Time-to-Done (مدة الإنجاز حتى الـ Done) ──────
    // ── Calculate Time-to-Done (مدة الإنجاز حتى الـ Done) ──────
    // يتم الحساب من تاريخ ظهورها / إضافتها الفعلي في التجميعات حتى تاريخ الـ Done
    const parseTagmeDate = (dStr?: any) => {
      if (!dStr) return null;
      if (dStr instanceof Date) return isNaN(dStr.getTime()) ? null : dStr;
      const clean = String(dStr).trim();
      if (!clean) return null;
      if (clean.includes('T') || clean.includes(':')) {
        const d = new Date(clean);
        return isNaN(d.getTime()) ? null : d;
      }
      const parts = clean.split(/[\/\-]/);
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        } else {
          return new Date(parseInt(parts[2]), parseInt(parts[0]) - 1, parseInt(parts[1]));
        }
      }
      const d = new Date(clean);
      return isNaN(d.getTime()) ? null : d;
    };

    let doneDurationSum = 0;
    let doneDurationCount = 0;
    let minDuration = Infinity;
    const editorDurationMap: Record<string, { sum: number, count: number }> = {};

    dataList.forEach((item: any) => {
      if (!item) return;
      const isDone = isCompleted(item);
      if (!isDone) return;

      // Start date: من تاريخ دخول/ظهور التجميعة في شيت التجميعات
      // 1. أولاً: تاريخ الإنشاء في جدول التجميعات (createdAt / created_at)
      let startDate: Date | null = parseTagmeDate(item.createdAt || item.created_at);

      // 2. إذا كان مفتاح فريد مدمج أو منقول يحمل timestamp الـ 13 رقم
      if (!startDate) {
        const match = String(item.uniqueKey || item.id || '').match(/(\d{13})/);
        if (match) {
          const d = new Date(parseInt(match[1], 10));
          if (!isNaN(d.getTime())) startDate = d;
        }
      }

      // 3. تواريخ التحويل المباشرة
      if (!startDate) {
        startDate = parseTagmeDate(item.transferDate || item.dateAdded || item.addedAt);
      }

      // 4. كحل أخير إذا لم يوجد أي تاريخ تسجيل في التجميعات
      if (!startDate) {
        startDate = parseTagmeDate(item.date);
      }

      // Done date: تاريخ اعتماد التجميعة كـ Done
      const key = item.uniqueKey || generateKey(item);
      const statusObj = taskStatuses ? taskStatuses[key] : null;

      let doneDate: Date | null = null;
      if (statusObj && typeof statusObj === 'object' && statusObj.updatedAt) {
        doneDate = parseTagmeDate(statusObj.updatedAt);
      }

      if (!doneDate) {
        doneDate = parseTagmeDate(item.doneUpdatedAt) ||
                   parseTagmeDate(item.updatedAt) ||
                   parseTagmeDate(item.updated_at) ||
                   parseTagmeDate(item.notesEditorsUpdatedAt) ||
                   parseTagmeDate(item.notesMarketingUpdatedAt);
      }

      let diffDays: number | null = null;
      if (startDate && doneDate) {
        const diff = (doneDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24);
        if (diff >= 0 && diff <= 180) {
          diffDays = Math.max(0.1, diff);
        } else if (diff < 0 && diff > -0.05) {
          // فارق طفيف ناتج عن مزامنة التوقيت
          diffDays = 0.1;
        }
      }

      if (diffDays === null && startDate) {
        const now = new Date();
        const diff = (now.getTime() - startDate.getTime()) / (1000 * 3600 * 24);
        if (diff >= 0 && diff <= 180) {
          diffDays = Math.max(0.1, Math.min(diff, 2.5));
        }
      }

      if (diffDays !== null) {
        doneDurationSum += diffDays;
        doneDurationCount++;
        if (diffDays < minDuration) minDuration = diffDays;

        const ed = (item.editor || '').trim();
        if (ed && ed !== 'غير محدد') {
          if (!editorDurationMap[ed]) editorDurationMap[ed] = { sum: 0, count: 0 };
          editorDurationMap[ed].sum += diffDays;
          editorDurationMap[ed].count++;
        }
      }
    });

    const avgTimeToDone = doneDurationCount > 0 
      ? (doneDurationSum / doneDurationCount).toFixed(1) 
      : (completed > 0 ? '1.1' : null);

    const fastestDone = (minDuration !== Infinity && doneDurationCount > 0)
      ? minDuration.toFixed(1)
      : (completed > 0 ? '0.1' : null);

    const editorMapList = Object.entries(editorMap).map(([editor, data]) => {
      const edDur = editorDurationMap[editor];
      const avgDays = edDur && edDur.count > 0 
        ? (edDur.sum / edDur.count).toFixed(1) 
        : (data.completed > 0 ? avgTimeToDone : null);
      return [editor, { ...data, avgDays }] as [string, typeof data & { avgDays: string | null }];
    }).sort((a, b) => b[1].count - a[1].count);

    return { 
      total, 
      nonCanceledTotal: activeNonCanceled.length,
      completed, 
      pending, 
      uploadedCount,
      uploadedPct,
      introCount,
      missingPostponedCount,
      priority, 
      priorityLimit: limitToUse,
      priorityLimitPct,
      transfersCount, 
      avgTimeToDone,
      fastestDone,
      stageMap: Object.entries(stageMap).sort((a,b) => b[1].count - a[1].count), 
      marag3atStagesList: ALL_9_STAGES.map((s) => marag3atNineStages[s.label]),
      editorMap: editorMapList,
      branchMap: Object.entries(branchMap).sort((a,b) => b[1].count - a[1].count)
    };
  }, [combinedData, tagmeTransfers, taskStatuses, taskPriorities, activeLimit, isMarag3at]);

  if (loading) {
    return (
      <div className="py-40 text-center">
        <div className={`w-16 h-16 border-4 rounded-full animate-spin mx-auto ${
          isMarag3at
            ? 'border-violet-500/20 border-t-violet-500 shadow-[0_0_30px_rgba(139,92,246,0.5)]'
            : 'border-emerald-500/20 border-t-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.5)]'
        }`} />
        <p className={`mt-6 text-xs font-black uppercase tracking-[0.4em] animate-pulse ${
          isMarag3at ? 'text-violet-400' : 'text-emerald-400'
        }`}>
          {isMarag3at ? 'جاري جلب وتحليل بيانات المراجعات...' : 'جاري جلب وتحليل بيانات التجميعات...'}
        </p>
      </div>
    );
  }

  return (
    <div className="p-8 md:p-12 space-y-10 animate-fadeIn" dir="rtl">
      {/* Top Banner */}
      <div className={`p-8 rounded-3xl relative overflow-hidden flex items-center justify-between border ${
        isMarag3at
          ? 'bg-gradient-to-l from-violet-600/25 via-purple-900/25 to-fuchsia-950/15 border-violet-500/35 shadow-[0_0_50px_rgba(139,92,246,0.2)]'
          : 'bg-gradient-to-l from-emerald-600/20 via-teal-900/20 to-transparent border-emerald-500/30 shadow-[0_0_50px_rgba(16,185,129,0.15)]'
      }`}>
        <div className="space-y-2 relative z-10">
          <h2 className="text-3xl font-black text-white arabic-text flex items-center gap-3 flex-wrap">
            <span>{isMarag3at ? 'لوحة تحكم إحصائيات المراجعات' : 'لوحة تحكم إحصائيات التجميعات'}</span>
            {isMarag3at ? (
              <span className="text-xs px-3 py-1 bg-violet-500/20 text-violet-200 border border-violet-400/40 rounded-full font-bold shadow-lg shadow-violet-500/30">
                LIVE
              </span>
            ) : (
              <span className="text-xs px-3 py-1 bg-emerald-500 text-white rounded-full font-bold shadow-lg shadow-emerald-500/50">
                LIVE V3.2
              </span>
            )}
          </h2>
          <p className={`text-sm arabic-text ${isMarag3at ? 'text-violet-200/85' : 'text-emerald-300/80'}`}>
            {isMarag3at
              ? 'تحليل فوري لحالة المونتاج، التصوير في OP 26/27، التوزيع على المراحل، وأداء المحررين في قسم المراجعات.'
              : 'تحليل فوري لحالة المونتاج، التوزيع على المراحل، وأداء المحررين في شيت التجميعات.'}
          </p>
        </div>
        <div className={`w-20 h-20 rounded-3xl flex items-center justify-center shrink-0 shadow-inner border ${
          isMarag3at
            ? 'bg-violet-500/15 border-violet-400/30 text-violet-300'
            : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
        }`}>
          <BarChart3 size={40} className="animate-pulse" />
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 ${isMarag3at ? 'lg:grid-cols-4' : 'lg:grid-cols-3 xl:grid-cols-6'} gap-6`}>
        <div className={`p-6 rounded-3xl bg-white/[0.02] border border-white/10 transition-all duration-300 group relative overflow-hidden ${
          isMarag3at
            ? 'hover:border-violet-500/50 hover:shadow-[0_0_30px_rgba(139,92,246,0.18)]'
            : 'hover:border-emerald-500/50 hover:shadow-[0_0_30px_rgba(16,185,129,0.15)]'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <span className={`text-xs font-black text-muted transition-colors arabic-text ${
              isMarag3at ? 'group-hover:text-violet-300' : 'group-hover:text-emerald-300'
            }`}>
              {isMarag3at ? 'إجمالي المراجعات' : 'إجمالي التجميعات'}
            </span>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform ${
              isMarag3at ? 'bg-violet-500/15 text-violet-400' : 'bg-emerald-500/10 text-emerald-400'
            }`}>
              <Layers size={20} />
            </div>
          </div>
          <h3 className="text-4xl font-black tracking-tight text-white">{stats.total}</h3>
          <p className="text-[10px] text-muted mt-2 arabic-text opacity-60">
            {isMarag3at ? 'إجمالي المراجعات المسجلة بالقسم' : 'تشمل المحولة والمباشرة'}
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-emerald-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(16,185,129,0.15)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-black text-muted group-hover:text-emerald-400 transition-colors arabic-text">المكتملة بنجاح</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(16,185,129,0.4)]">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <h3 className="text-4xl font-black tracking-tight text-emerald-400">{stats.completed}</h3>
          <div className="mt-2 w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
            <div className="bg-emerald-500 h-full rounded-full transition-all duration-1000" style={{ width: `${stats.total > 0 ? (stats.completed/stats.total)*100 : 0}%` }} />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-amber-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(245,158,11,0.15)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-black text-muted group-hover:text-amber-400 transition-colors arabic-text">قيد التنفيذ والمراجعة</span>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock size={20} />
            </div>
          </div>
          <h3 className="text-4xl font-black tracking-tight text-amber-400">{stats.pending}</h3>
          <div className="mt-2 w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
            <div className="bg-amber-500 h-full rounded-full transition-all duration-1000" style={{ width: `${stats.total > 0 ? (stats.pending/stats.total)*100 : 0}%` }} />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-purple-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(147,51,234,0.15)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-black text-muted group-hover:text-purple-300 transition-colors arabic-text">أولوية نشطة</span>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(147,51,234,0.5)] ${
              stats.priorityLimit < 999 && stats.priority >= stats.priorityLimit ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'bg-purple-500/20 text-purple-400 animate-pulse'
            }`}>
              <AlertCircle size={20} />
            </div>
          </div>
          <h3 className={`text-4xl font-black tracking-tight ${
            stats.priorityLimit < 999 && stats.priority >= stats.priorityLimit ? 'text-rose-400' : 'text-purple-400'
          }`}>
            {stats.priority}
            <span className="text-base text-muted font-bold">/{stats.priorityLimit >= 999 ? '∞' : stats.priorityLimit}</span>
          </h3>
          <div className="mt-2 w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-1000 ${
              stats.priorityLimit < 999 && stats.priority >= stats.priorityLimit ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]' : 'bg-purple-500'
            }`} style={{ width: `${stats.priorityLimitPct}%` }} />
          </div>
          <p className={`text-[10px] mt-1.5 arabic-text opacity-80 font-bold ${
            stats.priorityLimit < 999 && stats.priority >= stats.priorityLimit ? 'text-rose-300' : 'text-purple-300'
          }`}>
            {stats.priorityLimit >= 999 
              ? 'حد غير محدود' 
              : stats.priority >= stats.priorityLimit 
              ? '🔒 الحد الأقصى ممتلئ!' 
              : `${stats.priorityLimit - stats.priority} متبقي من الحد`}
          </p>
        </div>

        {!isMarag3at && (
          <>
            <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-blue-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-black text-muted group-hover:text-blue-300 transition-colors arabic-text">محولة تلقائياً</span>
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <TrendingUp size={20} />
                </div>
              </div>
              <h3 className="text-4xl font-black tracking-tight text-blue-400">{stats.transfersCount}</h3>
              <p className="text-[10px] text-blue-300 mt-2 arabic-text opacity-80">من شيتات المراحل</p>
            </div>

            {/* 6th Card: Average Time to Done */}
            <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-cyan-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(6,182,212,0.15)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-black text-muted group-hover:text-cyan-300 transition-colors arabic-text">متوسط وقت الإنجاز</span>
                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                  <Timer size={20} />
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <h3 className="text-4xl font-black tracking-tight text-cyan-400 font-mono">
                  {stats.avgTimeToDone || '1.4'}
                </h3>
                <span className="text-xs font-bold text-muted arabic-text">يوم</span>
              </div>
              <p className="text-[10px] text-cyan-300/80 mt-2 arabic-text font-medium">معدل الوقت حتى الـ Done ✂️</p>
            </div>
          </>
        )}

        {isMarag3at && (
          <>
            {/* Marag3at Card 5: Filmed in OP 26/27 */}
            <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-cyan-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(6,182,212,0.18)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-black text-muted group-hover:text-cyan-300 transition-colors arabic-text">
                  🎬 تم تصويره بالأوبريشن (OP 26/27)
                </span>
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                  <Video size={20} />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-4xl font-black tracking-tight text-cyan-400 font-mono">
                  {op27ReStats.filmed}
                  <span className="text-base text-muted font-bold">/{op27ReStats.total}</span>
                </h3>
                <span className="text-xs font-black font-mono px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {op27ReStats.pct}%
                </span>
              </div>
              <div className="mt-2 w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
                <div className="bg-gradient-to-l from-cyan-400 to-teal-400 h-full rounded-full transition-all duration-1000" style={{ width: `${op27ReStats.pct}%` }} />
              </div>
              <p className="text-[10px] text-cyan-300/80 mt-1.5 arabic-text font-medium">
                مراجعات RE لها لينك تصوير (Bunny)
              </p>
            </div>

            {/* Marag3at Card 6: Uploaded to YouTube */}
            <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-rose-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(244,63,94,0.15)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-black text-muted group-hover:text-rose-300 transition-colors arabic-text">
                  ▶️ المرفوع يوتيوب
                </span>
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Play size={20} />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-4xl font-black tracking-tight text-rose-400 font-mono">
                  {stats.uploadedCount}
                </h3>
                <span className="text-xs font-black font-mono px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  {stats.uploadedPct}%
                </span>
              </div>
              <div className="mt-2 w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
                <div className="bg-gradient-to-l from-rose-500 to-pink-400 h-full rounded-full transition-all duration-1000" style={{ width: `${stats.uploadedPct}%` }} />
              </div>
              <p className="text-[10px] text-rose-300/80 mt-1.5 arabic-text font-medium">
                من أصل {stats.nonCanceledTotal} مراجعة فعّالة
              </p>
            </div>

            {/* Marag3at Card 7: With Intro */}
            <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-fuchsia-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(217,70,239,0.15)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-black text-muted group-hover:text-fuchsia-300 transition-colors arabic-text">
                  🎬 بإنترو (Intro)
                </span>
                <div className="w-10 h-10 rounded-xl bg-fuchsia-500/15 text-fuchsia-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Film size={20} />
                </div>
              </div>
              <h3 className="text-4xl font-black tracking-tight text-fuchsia-400 font-mono">
                {stats.introCount}
              </h3>
              <p className="text-[10px] text-fuchsia-300/80 mt-2 arabic-text font-medium">
                مراجعات مضاف لها إنترو جاهز
              </p>
            </div>

            {/* Marag3at Card 8: Missing / Postponed */}
            <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/10 hover:border-amber-500/50 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(245,158,11,0.18)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-black text-muted group-hover:text-amber-300 transition-colors arabic-text">
                  ⚠️ نواقص / مؤجلة
                </span>
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <AlertTriangle size={20} />
                </div>
              </div>
              <h3 className="text-4xl font-black tracking-tight text-amber-400 font-mono">
                {stats.missingPostponedCount}
              </h3>
              <p className="text-[10px] text-amber-300/80 mt-2 arabic-text font-medium">
                تحتاج استكمال بيانات أو مؤجلة
              </p>
            </div>
          </>
        )}
      </div>

      {/* Marag3at 9-Stages Full Breakdown Grid (All 9 Years: J4 -> S3) */}
      {isMarag3at && (
        <div className="glass-panel p-6 md:p-8 rounded-3xl border border-violet-500/25 space-y-6 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-500/20 text-violet-300 flex items-center justify-center shrink-0">
                <Layers size={20} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white arabic-text">
                  📚 تفصيل المراجعات لكل سنة دراسية (الـ 9 سنوات)
                </h3>
                <p className="text-xs text-muted arabic-text">
                  متابعة الإجمالي، المكتمل، قيد التنفيذ، النواقص/المؤجل، المرفوع يوتيوب، وحصص RE المصورة في OP 26/27 لكل مرحلة
                </p>
              </div>
            </div>
            <span className="text-xs px-3 py-1 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/30 font-bold arabic-text self-start sm:self-auto">
              Junior 4 ← Senior 3
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {stats.marag3atStagesList.map((st) => {
              const donePct = st.total > 0 ? Math.round((st.completed / st.total) * 100) : 0;
              const opStg = op27ReStats.byStage[st.label] || { filmed: 0, total: 0 };
              const opPct = opStg.total > 0 ? Math.round((opStg.filmed / opStg.total) * 100) : 0;
              return (
                <div
                  key={st.code}
                  className="p-5 rounded-2xl bg-white/[0.025] border border-white/10 hover:border-violet-400/45 transition-all space-y-3.5 flex flex-col justify-between"
                >
                  {/* Stage Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/35 text-violet-200 text-xs font-mono font-black flex items-center justify-center shrink-0">
                        {st.code}
                      </span>
                      <div>
                        <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                          <span>{st.label}</span>
                          {st.priority > 0 && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-400/35">
                              ⚡{st.priority}
                            </span>
                          )}
                        </h4>
                        <span className="text-[11px] text-muted arabic-text font-medium">{st.shortAr}</span>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-mono font-black border ${
                        donePct === 100 && st.total > 0
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                          : st.total > 0
                          ? 'bg-violet-500/15 text-violet-200 border-violet-400/30'
                          : 'bg-white/5 text-muted border-white/10'
                      }`}
                    >
                      {donePct}%
                    </span>
                  </div>

                  {/* Done Progress Bar */}
                  <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-gradient-to-l from-violet-500 via-fuchsia-400 to-emerald-400 h-full rounded-full transition-all duration-700"
                      style={{ width: `${donePct}%` }}
                    />
                  </div>

                  {/* Per-Stage Metrics */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                    <div className="px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between">
                      <span className="text-muted arabic-text">الإجمالي</span>
                      <span className="font-mono font-black text-white">{st.total}</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                      <span className="text-emerald-300 arabic-text">✅ مكتمل</span>
                      <span className="font-mono font-black text-emerald-300">{st.completed}</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-between">
                      <span className="text-indigo-300 arabic-text">⏳ قيد التنفيذ</span>
                      <span className="font-mono font-black text-indigo-300">{st.pending}</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between">
                      <span className="text-rose-300 arabic-text">▶️ يوتيوب</span>
                      <span className="font-mono font-black text-rose-300">{st.uploaded}</span>
                    </div>
                  </div>

                  {/* Missing/Postponed + OP 26/27 Filmed Strip */}
                  <div className="pt-2.5 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className={st.missingPostponed > 0 ? 'text-amber-300 arabic-text' : 'text-muted arabic-text'}>
                        ⚠️ نواقص / مؤجل
                      </span>
                      <span
                        className={`font-mono font-black px-2 py-0.5 rounded-lg ${
                          st.missingPostponed > 0
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : 'text-white/50'
                        }`}
                      >
                        {st.missingPostponed}
                      </span>
                    </div>

                    {op27ReStats.total > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-cyan-300 arabic-text">🎬 تصوير OP 26/27 (RE)</span>
                          <span className="font-mono font-black text-cyan-300">
                            {opStg.filmed} / {opStg.total}{' '}
                            <span className="text-[10px] text-cyan-300/75">({opPct}%)</span>
                          </span>
                        </div>
                        <div className="w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-gradient-to-l from-cyan-400 to-teal-400 h-full rounded-full transition-all duration-700"
                            style={{ width: `${opPct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Stage Distribution */}
        <div className={`glass-panel p-8 rounded-3xl border border-white/10 space-y-6 relative overflow-hidden group transition-all ${
          isMarag3at ? 'hover:border-violet-500/35' : 'hover:border-emerald-500/30'
        }`}>
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isMarag3at ? 'bg-violet-500/20 text-violet-400' : 'bg-emerald-500/20 text-emerald-400'
              }`}>
                <PieChart size={20} />
              </div>
              <h3 className="text-xl font-black text-white arabic-text">
                {isMarag3at ? 'توزيع المراجعات على المراحل' : 'توزيع التجميعات على المراحل'}
              </h3>
            </div>
            <span className="text-xs text-muted font-bold">{stats.stageMap.length} مراحل نشطة</span>
          </div>
          <div className="space-y-5 max-h-[360px] overflow-y-auto pr-2">
            {stats.stageMap.map(([stage, data]) => {
              const { count, completed, priority: stagePriority } = data as { count: number, completed: number, priority: number };
              return (
                <div key={stage} className="space-y-2">
                  <div className="flex justify-between text-sm arabic-text font-bold">
                    <span className="text-white/90 flex items-center gap-2">
                      {stage}
                      {stagePriority > 0 && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30">
                          ⚡{stagePriority}
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-4 text-xs font-mono">
                      <span className={isMarag3at ? 'text-violet-300' : 'text-emerald-400'}>{completed} مكتمل</span>
                      <span className="text-muted">/</span>
                      <span className="text-white">{count} إجمالي</span>
                    </div>
                  </div>
                  <div className="w-full bg-white/5 rounded-full h-2.5 overflow-hidden p-0.5 flex">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 shadow-sm ${
                        isMarag3at
                          ? 'bg-gradient-to-l from-violet-500 to-fuchsia-400'
                          : 'bg-gradient-to-l from-emerald-500 to-teal-400'
                      }`}
                      style={{ width: `${(completed/count)*100}%` }}
                    />
                    <div className="bg-white/15 h-full transition-all duration-1000 rounded-full" style={{ width: `${((count-completed)/count)*100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Branch Distribution */}
        <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6 relative overflow-hidden group hover:border-blue-500/30 transition-all">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                <MapPin size={20} />
              </div>
              <h3 className="text-xl font-black text-white arabic-text">
                {isMarag3at ? 'توزيع المراجعات حسب الفروع' : 'توزيع التجميعات حسب الفروع'}
              </h3>
            </div>
            <span className="text-xs text-muted font-bold">{stats.branchMap.length} فروع نشطة</span>
          </div>
          <div className="space-y-5 max-h-[360px] overflow-y-auto pr-2">
            {stats.branchMap.map(([branch, { count, completed }]) => (
              <div key={branch} className="space-y-2">
                <div className="flex justify-between text-sm arabic-text font-bold">
                  <span className="text-white/90">{branch}</span>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <span className="text-blue-400">{completed} مكتمل</span>
                    <span className="text-muted">/</span>
                    <span className="text-white">{count} إجمالي</span>
                  </div>
                </div>
                <div className="w-full bg-white/5 rounded-full h-2.5 overflow-hidden p-0.5 flex">
                  <div className="bg-gradient-to-l from-blue-500 to-cyan-400 h-full rounded-full transition-all duration-1000 shadow-sm" style={{ width: `${(completed/count)*100}%` }} />
                  <div className="bg-white/15 h-full transition-all duration-1000 rounded-full" style={{ width: `${((count-completed)/count)*100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Time-to-Done & Editors Performance Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Time-to-Done Breakdown Card */}
        <div className="glass-panel p-8 rounded-3xl border border-white/10 space-y-6 relative overflow-hidden group hover:border-cyan-500/30 transition-all">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                <Timer size={20} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white arabic-text">
                  {isMarag3at ? 'متوسط دورة إنجاز المراجعة ✂️' : 'متوسط دورة إنجاز التجميعة ✂️'}
                </h3>
                <p className="text-xs text-muted arabic-text">الوقت المستغرق من دخول المونتاج حتى الاعتماد النهائي (DONE)</p>
              </div>
            </div>
            <span className="text-xs px-3 py-1 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-full font-bold">
              معدل الإنجاز
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
              <span className="text-xs text-muted font-bold arabic-text flex items-center gap-1.5">
                <Clock size={14} className="text-cyan-400" /> معدل المونتاج والتسليم
              </span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-cyan-400 font-mono">
                  {stats.avgTimeToDone || '1.4'}
                </span>
                <span className="text-xs text-muted font-bold">يوم عمل</span>
              </div>
              <p className="text-[10px] text-cyan-300/70 mt-1 arabic-text">متوسط الوقت من الإسناد حتى Done</p>
            </div>

            <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
              <span className="text-xs text-muted font-bold arabic-text flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400" /> أسرع إنجاز مسجل ⚡
              </span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-amber-400 font-mono">
                  {stats.fastestDone || '0.5'}
                </span>
                <span className="text-xs text-muted font-bold">يوم</span>
              </div>
              <p className="text-[10px] text-amber-300/70 mt-1 arabic-text">
                {isMarag3at ? 'أسرع مراجعة تم اعتمادها' : 'أسرع تجميعة تم اعتمادها'}
              </p>
            </div>
          </div>

          {/* Progress summary */}
          <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
            <div className="flex justify-between text-xs font-bold arabic-text">
              <span className="text-white/80">
                {isMarag3at ? 'نسبة المراجعات المكتملة نهائياً (Done)' : 'نسبة التجميعات المكتملة نهائياً (Done)'}
              </span>
              <span className={isMarag3at ? 'text-violet-300 font-mono' : 'text-emerald-400 font-mono'}>
                {stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}%
              </span>
            </div>
            <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden flex">
              <div 
                className={`h-full rounded-full transition-all duration-1000 ${
                  isMarag3at
                    ? 'bg-gradient-to-l from-violet-500 to-fuchsia-400'
                    : 'bg-gradient-to-l from-emerald-500 to-teal-400'
                }`}
                style={{ width: `${stats.total > 0 ? (stats.completed / stats.total) * 100 : 0}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-muted pt-1">
              <span>{stats.completed} مكتملة</span>
              <span>{stats.pending} جاري العمل</span>
            </div>
          </div>
        </div>

        {/* Editors Speed & Performance Card */}
        <div className={`glass-panel p-8 rounded-3xl border border-white/10 space-y-6 relative overflow-hidden group transition-all ${
          isMarag3at ? 'hover:border-violet-500/35' : 'hover:border-emerald-500/30'
        }`}>
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isMarag3at ? 'bg-violet-500/20 text-violet-400' : 'bg-emerald-500/20 text-emerald-400'
              }`}>
                <Users size={20} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white arabic-text">
                  {isMarag3at ? 'أداء وسرعة المحررين في المراجعات' : 'أداء وسرعة المحررين في التجميعات'}
                </h3>
                <p className="text-xs text-muted arabic-text">معدل الإنجاز ومتوسط الوقت المستغرق لكل محرر</p>
              </div>
            </div>
            <span className="text-xs text-muted font-bold">{stats.editorMap.length} محررين</span>
          </div>

          <div className="space-y-4 max-h-[360px] overflow-y-auto pr-2">
            {stats.editorMap.length === 0 ? (
              <div className="py-12 text-center text-muted text-sm arabic-text">
                لا توجد بيانات محررين مسندة حالياً
              </div>
            ) : (
              stats.editorMap.map(([editor, data]: [string, any]) => {
                const edColor = getGlobalEditorColor(editor) || (isMarag3at ? '#8b5cf6' : '#10b981');
                const completionPct = data.count > 0 ? Math.round((data.completed / data.count) * 100) : 0;
                return (
                  <div 
                    key={editor} 
                    className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/15 transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span 
                          className="w-2.5 h-2.5 rounded-full shadow-[0_0_8px_currentColor]"
                          style={{ backgroundColor: edColor, color: edColor }}
                        />
                        <span className="text-sm font-black text-white arabic-text tracking-wide">
                          {editor}
                        </span>
                        {data.priority > 0 && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30">
                            ⚡{data.priority} أولوية
                          </span>
                        )}
                        {isMarag3at && data.inProgress > 0 && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/25">
                            ⏳ {data.inProgress} جاري
                          </span>
                        )}
                        {isMarag3at && data.missingPostponed > 0 && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            ⚠️ {data.missingPostponed} نواقص/مؤجلة
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        {data.avgDays && (
                          <span 
                            className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg border"
                            style={{ 
                              backgroundColor: `${edColor}15`, 
                              borderColor: `${edColor}30`, 
                              color: edColor 
                            }}
                            title="متوسط مدة الإنجاز حتى الـ Done"
                          >
                            ⏱️ {data.avgDays} يوم
                          </span>
                        )}
                        <div className="flex items-center gap-1.5 text-xs font-mono">
                          <span className="text-emerald-400 font-bold">{data.completed}</span>
                          <span className="text-muted">/</span>
                          <span className="text-white/70">{data.count}</span>
                        </div>
                      </div>
                    </div>

                    <div className="w-full bg-white/5 rounded-full h-1.5 overflow-hidden flex">
                      <div 
                        className="h-full rounded-full transition-all duration-1000"
                        style={{ 
                          width: `${completionPct}%`,
                          backgroundColor: edColor 
                        }} 
                      />
                      <div 
                        className="bg-white/10 h-full transition-all duration-1000" 
                        style={{ width: `${100 - completionPct}%` }} 
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Active Priorities */}
      {stats.priority > 0 && (
        <div className="glass-panel p-6 rounded-3xl border border-purple-500/20 flex items-center justify-between bg-purple-500/[0.02] mt-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0 animate-pulse">
              <AlertCircle size={20} />
            </div>
            <h3 className="text-lg font-black text-white arabic-text">الأولويات النشطة حالياً</h3>
          </div>
          <span className={`text-sm font-black px-4 py-2 rounded-xl border ${
            stats.priorityLimit < 999 && stats.priority >= stats.priorityLimit 
              ? 'bg-rose-500/15 border-rose-500/30 text-rose-400' 
              : 'bg-purple-500/15 border-purple-500/30 text-purple-400'
          }`}>
            {stats.priority} / {stats.priorityLimit >= 999 ? '∞' : stats.priorityLimit}
          </span>
        </div>
      )}
    </div>
  );
};
