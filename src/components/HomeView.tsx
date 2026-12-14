import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  Layers,
  Sparkles,
  User,
  Briefcase,
  Zap,
  Check,
  ChevronDown,
  ChevronUp,
  Video,
  Scissors,
  Camera,
  BarChart3,
  BookOpen,
  ArrowUpLeft,
  Compass
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { UserProfile } from '../lib/supabase';
import { toast } from '../lib/toast';

export interface UnifiedTask {
  id: string;
  uniqueKey: string;
  title: string;
  code?: string;
  sourceSheet: string;
  sourceGid: string;
  status: 'pending' | 'in_progress' | 'has_edits' | 'completed';
  statusLabel: string;
  assignedTo: string;
  notes?: string;
  date?: string;
  priority?: boolean;
  done?: boolean;
  link?: string;
  details?: any;
  isAssignedToMe: boolean;
  isClaimable: boolean;
  isPriority: boolean;
  isEdit: boolean;
  branch?: string;
  createdAt?: string;
}

interface HomeViewProps {
  currentUser: UserProfile | null;
  onNavigateToStage: (gid: string, label: string, uniqueKey?: string) => void;
  isDemo?: boolean;
}

interface PersonalStatRow {
  id: string;
  source: 've' | 'cuts' | 'tagme' | 'marag3at';
  done: boolean;
  canceled: boolean;
  isEdit: boolean;
  actDateRaw?: string | null;
  fallbackDateRaw?: string | null;
  createdAtRaw?: string | null;
}

// 2-minute module-level caches so switching tabs back to HomeView uses 0 Supabase egress
const HOME_TASKS_CACHE_TTL_MS = 2 * 60 * 1000;
const homeTasksCache = new Map<string, { rows: PersonalStatRow[]; fetchedAt: number }>();
let homeUsersCache: { users: UserProfile[]; fetchedAt: number } | null = null;

const VE_PRIORITY_LIMITS_KEY = 've_priority_daily_limits';
const VE_PRIORITY_LIMITS_STORAGE_KEY = 've_priority_daily_limits_v1';
const DEFAULT_VE_PRIORITY_LIMITS: Record<string, number> = {
  '6': 3,
  '0': 3,
  '1': 3,
  '2': 3,
  '3': 3,
  '4': 3,
  '5': 2,
};
const VE_PRIORITY_DAYS: { dayIndex: number; key: string; label: string }[] = [
  { dayIndex: 6, key: '6', label: 'السبت' },
  { dayIndex: 0, key: '0', label: 'الأحد' },
  { dayIndex: 1, key: '1', label: 'الإثنين' },
  { dayIndex: 2, key: '2', label: 'الثلاثاء' },
  { dayIndex: 3, key: '3', label: 'الأربعاء' },
  { dayIndex: 4, key: '4', label: 'الخميس' },
  { dayIndex: 5, key: '5', label: 'الجمعة' },
];

const BILINGUAL_NAME_MAP: Record<string, string[]> = {
  'eslam': ['eslam', 'islam', 'اسلام', 'إسلام', 'admin'],
  'admin': ['eslam', 'islam', 'اسلام', 'إسلام', 'admin'],
  'hassanen': ['hassanen', 'hassanein', 'hasanen', 'حسنين', 'حسن حسنين'],
  'kiro': ['kiro', 'kyrollos', 'كيرو', 'كيرلس', 'كيرولس'],
  'abanoub': ['abanoub', 'abanob', 'ابانوب', 'أبانوب'],
  'shihab': ['shihab', 'shehab', 'شهاب'],
  'maged': ['maged', 'magid', 'ماجد'],
  'mohamed': ['mohamed', 'mohammed', 'muhamed', 'محمد'],
  'ashraf': ['ashraf', 'اشرف', 'أشرف'],
  'basel': ['basel', 'basil', 'باسل'],
  'wael': ['wael', 'وائل'],
  'ramaj': ['ramaj', 'رماج'],
  'ramy': ['ramy', 'ramy elnaggar', 'رامي', 'رامي النجار'],
  'helmy': ['helmy', 'hilmy', 'حلمي', 'أحمد حلمي', 'احمد حلمي'],
  'khalil': ['khalil', 'خليل'],
  'taher': ['taher', 'طاهر'],
  'narden': ['narden', 'nardin', 'ناردين'],
  'aya': ['aya', 'ayah', 'آية', 'اية'],
  'manar': ['manar', 'منار'],
  'jumana': ['jumana', 'joumana', 'jomana', 'جومانا', 'جمانة'],
  'esraa': ['esraa', 'israa', 'إسراء', 'اسراء'],
  'maram': ['maram', 'مرام'],
  'eman': ['eman', 'iman', 'إيمان', 'ايمان'],
  'noor': ['noor', 'nour', 'نور'],
  'sohaila': ['sohaila', 'suhaila', 'سهيلة'],
  'hesham': ['hesham', 'hisham', 'هشام'],
  'shorouk': ['shorouk', 'شروق'],
  'donia': ['donia', 'dunia', 'دنيا'],
  'rawan': ['rawan', 'روان'],
  'nada': ['nada', 'ندى', 'ندا'],
  'hima': ['hima', 'هيما', 'ابراهيم', 'إبراهيم'],
  'sherif': ['sherif', 'shrief', 'shereef', 'sharif', 'شريف', 'م/ شريف', 'shrieeali'],
  'shrief': ['sherif', 'shrief', 'shereef', 'sharif', 'شريف', 'م/ شريف', 'shrieeali'],
  'شريف': ['sherif', 'shrief', 'shereef', 'sharif', 'شريف', 'م/ شريف', 'shrieeali'],
};

export function resolveUserAliases(user: UserProfile | null, overrideName?: string): string[] {
  const set = new Set<string>();
  const rawTarget = (overrideName || user?.name || user?.email || '').trim().toLowerCase();

  if (!rawTarget) return [];

  const normAr = (s: string) => s
    .replace(/[إأآا]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^(م\/|أ\/|ا\/|mr\.?|dr\.?)\s*/i, '')
    .trim();

  set.add(rawTarget);
  const nRaw = normAr(rawTarget);
  if (nRaw) set.add(nRaw);

  const words = rawTarget.split(/[\s_\-\.]+/);
  words.forEach(w => {
    if (w.length > 2) {
      set.add(w);
      const nw = normAr(w);
      if (nw) set.add(nw);
    }
  });

  if (!overrideName || overrideName === user?.name) {
    if (user?.email) {
      const emailPrefix = user.email.split('@')[0].trim().toLowerCase();
      if (emailPrefix) {
        set.add(emailPrefix);
        set.add(normAr(emailPrefix));
      }
    }
    const localEditor = localStorage.getItem('user_editor_name')?.trim().toLowerCase();
    if (localEditor) {
      set.add(localEditor);
      set.add(normAr(localEditor));
    }
  }

  Object.entries(BILINGUAL_NAME_MAP).forEach(([, aliases]) => {
    const isMatch = aliases.some(alias => {
      const nAlias = normAr(alias);
      return Array.from(set).some(item => {
        const nItem = normAr(item);
        return item === alias || nItem === nAlias || item.includes(alias) || alias.includes(item);
      });
    });

    if (isMatch) {
      aliases.forEach(a => {
        set.add(a.toLowerCase());
        set.add(normAr(a.toLowerCase()));
      });
    }
  });

  return Array.from(set).filter(Boolean);
}

const buildIlikeOrFilter = (column: string, aliases: string[]): string => {
  const cleaned = Array.from(
    new Set(
      aliases
        .map(a => a.replace(/[,()*%'"]/g, '').trim())
        .filter(a => a.length >= 2)
    )
  ).slice(0, 16);
  return cleaned.map(a => `${column}.ilike.%${a}%`).join(',');
};

export const HomeView: React.FC<HomeViewProps> = ({
  currentUser,
  onNavigateToStage,
  isDemo = false
}) => {
  const [personalRows, setPersonalRows] = useState<PersonalStatRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Admin / Manager user switcher for Personal Stats
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [selectedUserName, setSelectedUserName] = useState<string>(() => {
    return currentUser?.name || currentUser?.email || '';
  });

  const canSwitchUsers = currentUser?.role === 'admin' || currentUser?.role === 'manager';

  // Visibility for "⚡ جدول حدود الأولوية اليومية للريلز (VE)" — Admin, Video Managers, or Ziad Emad
  const canManageVePriorityLimits = useMemo(() => {
    if (!currentUser) return false;
    const role = String(currentUser.role || '').toLowerCase();
    if (role === 'admin' || role === 'manager' || role === 'video_manager') return true;
    const nameLower = String(currentUser.name || '').toLowerCase();
    const emailLower = String(currentUser.email || '').toLowerCase();
    return nameLower.includes('ziad emad') || emailLower.includes('ziad');
  }, [currentUser]);

  const [vePriorityLimits, setVePriorityLimits] = useState<Record<string, number>>(() => {
    try {
      const cached = localStorage.getItem(VE_PRIORITY_LIMITS_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_VE_PRIORITY_LIMITS, ...parsed };
        }
      }
    } catch {}
    return { ...DEFAULT_VE_PRIORITY_LIMITS };
  });
  const [loadingVeLimits, setLoadingVeLimits] = useState(false);
  const [savingVeLimits, setSavingVeLimits] = useState(false);
  const [todayVeStats, setTodayVeStats] = useState<{
    doneByDay: Record<string, number>;
    weekDoneTotal: number;
    priorityUsedToday: number;
    loading: boolean;
  }>({ doneByDay: {}, weekDoneTotal: 0, priorityUsedToday: 0, loading: false });

  // Lightweight live fetch for current Egyptian week (Sat -> Fri) VE Done counts per day + today's deduplicated VE/Shooting priority count
  const fetchTodayVeSummary = async () => {
    if (!canManageVePriorityLimits || isDemo) return;
    setTodayVeStats(prev => ({ ...prev, loading: true }));
    try {
      const now = new Date();
      const todayY = now.getFullYear();
      const todayM = now.getMonth();
      const todayD = now.getDate();
      const daysSinceSat = (now.getDay() + 1) % 7;
      const startOfWeekSat = new Date(todayY, todayM, todayD - daysSinceSat, 0, 0, 0, 0);
      const endOfWeekFri = new Date(todayY, todayM, todayD - daysSinceSat + 6, 23, 59, 59, 999);
      const startOfWeekIso = startOfWeekSat.toISOString();
      const todayStr = `${todayY}-${String(todayM + 1).padStart(2, '0')}-${String(todayD).padStart(2, '0')}`;

      const parseAnalyticsDate = (dStr?: string | null): Date | null => {
        if (!dStr) return null;
        const clean = String(dStr).trim();
        if (!clean) return null;
        const parts = clean.split('/');
        if (parts.length === 3) {
          const m = parseInt(parts[0], 10) - 1;
          const d = parseInt(parts[1], 10);
          const y = parseInt(parts[2], 10);
          const dt = new Date(y, m, d);
          if (!isNaN(dt.getTime())) return dt;
        }
        const dt = new Date(clean);
        return !isNaN(dt.getTime()) ? dt : null;
      };

      const [veDoneRes, vePrioRes, shootingPrioRes] = await Promise.all([
        supabase
          .from('reels_ve_26')
          .select('id, code, done, canceled, filming_date, date, updated_at, created_at')
          .eq('done', true)
          .or(`updated_at.gte.${startOfWeekIso},updated_at.is.null`),
        supabase
          .from('reels_ve_26')
          .select('id, code, done, canceled, priority, priority_date')
          .eq('priority', true),
        supabase
          .from('reels_shooting_26')
          .select('id, code, filmed, canceled, priority, priority_date')
          .eq('priority', true),
      ]);

      const doneByDay: Record<string, number> = { '6': 0, '0': 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
      let weekDoneTotal = 0;
      (veDoneRes.data || []).forEach((r: any) => {
        if (!r || r.canceled === true || r.done !== true) return;
        const hasIdentity = Boolean(String(r.code || r.id || '').trim());
        if (!hasIdentity) return;
        const dDate =
          parseAnalyticsDate(r.updated_at) ||
          parseAnalyticsDate(r.filming_date) ||
          parseAnalyticsDate(r.date) ||
          parseAnalyticsDate(r.created_at);
        if (dDate && dDate >= startOfWeekSat && dDate <= endOfWeekFri) {
          const k = String(dDate.getDay());
          doneByDay[k] = (doneByDay[k] || 0) + 1;
          weekDoneTotal++;
        }
      });

      const prioCodes = new Set<string>();
      (vePrioRes.data || []).forEach((r: any) => {
        if (!r || r.priority !== true) return;
        const pDate = String(r.priority_date || '').trim();
        const isTodayPrio = pDate === todayStr || (!pDate && !r.done && !r.canceled);
        if (!isTodayPrio) return;
        const key = String(r.code || r.id || '').trim().toLowerCase();
        if (key) prioCodes.add(key);
      });
      (shootingPrioRes.data || []).forEach((r: any) => {
        if (!r || r.priority !== true) return;
        const pDate = String(r.priority_date || '').trim();
        const isTodayPrio = pDate === todayStr || (!pDate && !r.filmed && !r.canceled);
        if (!isTodayPrio) return;
        const key = String(r.code || r.id || '').trim().toLowerCase();
        if (key) prioCodes.add(key);
      });

      setTodayVeStats({
        doneByDay,
        weekDoneTotal,
        priorityUsedToday: prioCodes.size,
        loading: false,
      });
    } catch (err) {
      console.error('Error fetching today VE summary:', err);
      setTodayVeStats(prev => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    if (!canManageVePriorityLimits) return;
    void fetchTodayVeSummary();
  }, [canManageVePriorityLimits, isDemo]);

  // Load VE priority daily limits from Supabase dashboard_data
  useEffect(() => {
    if (!canManageVePriorityLimits) return;
    let active = true;
    const loadLimits = async () => {
      setLoadingVeLimits(true);
      try {
        const { data, error } = await supabase
          .from('dashboard_data')
          .select('value')
          .eq('key', VE_PRIORITY_LIMITS_KEY)
          .maybeSingle();

        if (!active) return;
        if (!error && data?.value) {
          try {
            const parsed = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
            if (parsed && typeof parsed === 'object') {
              const merged: Record<string, number> = { ...DEFAULT_VE_PRIORITY_LIMITS };
              Object.keys(DEFAULT_VE_PRIORITY_LIMITS).forEach((k) => {
                const n = Number(parsed[k]);
                if (!isNaN(n) && n >= 0 && n <= 50) merged[k] = Math.floor(n);
              });
              setVePriorityLimits(merged);
              try {
                localStorage.setItem(VE_PRIORITY_LIMITS_STORAGE_KEY, JSON.stringify(merged));
              } catch {}
            }
          } catch {}
        }
      } finally {
        if (active) setLoadingVeLimits(false);
      }
    };
    void loadLimits();
    return () => {
      active = false;
    };
  }, [canManageVePriorityLimits]);

  const handleVeLimitChange = (dayKey: string, rawVal: string) => {
    const parsed = rawVal === '' ? 0 : Math.floor(Number(rawVal));
    const clamped = isNaN(parsed) ? 0 : Math.max(0, Math.min(50, parsed));
    setVePriorityLimits(prev => ({ ...prev, [dayKey]: clamped }));
  };

  const handleSaveVePriorityLimits = async () => {
    try {
      setSavingVeLimits(true);
      const normalized: Record<string, number> = {};
      Object.keys(DEFAULT_VE_PRIORITY_LIMITS).forEach((k) => {
        const n = Number(vePriorityLimits[k]);
        normalized[k] = isNaN(n) ? DEFAULT_VE_PRIORITY_LIMITS[k] : Math.max(0, Math.min(50, Math.floor(n)));
      });

      const payloadStr = JSON.stringify(normalized);
      const { error } = await supabase
        .from('dashboard_data')
        .upsert(
          {
            key: VE_PRIORITY_LIMITS_KEY,
            value: payloadStr,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        );

      if (error) throw error;

      setVePriorityLimits(normalized);
      try {
        localStorage.setItem(VE_PRIORITY_LIMITS_STORAGE_KEY, payloadStr);
      } catch {}
      window.dispatchEvent(new CustomEvent('ve-priority-limits-updated', { detail: normalized }));
      toast.success('✅ تم حفظ جدول حدود الأولوية اليومية للريلز (VE) بنجاح');
    } catch (err) {
      console.error('Error saving VE priority daily limits:', err);
      toast.error('حدث خطأ أثناء حفظ حدود الأولوية اليومية');
    } finally {
      setSavingVeLimits(false);
    }
  };

  // Load user list for dropdown if admin/manager (cached 2 minutes, slim columns)
  useEffect(() => {
    if (!canSwitchUsers) return;
    if (homeUsersCache && Date.now() - homeUsersCache.fetchedAt < HOME_TASKS_CACHE_TTL_MS) {
      setAllUsers(homeUsersCache.users);
      return;
    }
    supabase
      .from('user_profiles')
      .select('id, name, email, role, team')
      .order('name', { ascending: true })
      .then(({ data }) => {
        if (data) {
          const usersList = data as UserProfile[];
          homeUsersCache = { users: usersList, fetchedAt: Date.now() };
          setAllUsers(usersList);
        }
      });
  }, [canSwitchUsers]);

  // Keep selectedUserName synced with currentUser on mount
  useEffect(() => {
    if (currentUser?.name && !selectedUserName) {
      setSelectedUserName(currentUser.name);
    }
  }, [currentUser]);

  const getHomeCacheKey = (targetName: string) =>
    (targetName || currentUser?.name || currentUser?.email || '__self__').trim().toLowerCase();

  // Ultra-lightweight server-side filtered fetch ONLY for this user's personal stats (4 tables, slim columns, 2-min cache)
  const fetchPersonalStats = async (targetName: string, forceRefresh = false) => {
    const cacheKey = getHomeCacheKey(targetName);
    if (!forceRefresh) {
      const cached = homeTasksCache.get(cacheKey);
      if (cached && Date.now() - cached.fetchedAt < HOME_TASKS_CACHE_TTL_MS) {
        setPersonalRows(cached.rows);
        setLoading(false);
        return;
      }
    }

    const userAliases = resolveUserAliases(currentUser, targetName);
    const veOr = buildIlikeOrFilter('editor_col', userAliases);
    const editorOr = buildIlikeOrFilter('editor', userAliases);

    if (!veOr || !editorOr) {
      setPersonalRows([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [veRes, cutsRes, tagmeRes, marag3atRes] = await Promise.all([
        supabase
          .from('reels_ve_26')
          .select('id, done, canceled, edit_check, date, filming_date, created_at, updated_at')
          .or(veOr),
        supabase
          .from('reels_cuts_26')
          .select('id, done, canceled, problem, date, created_at, updated_at')
          .or(editorOr),
        supabase
          .from('tagme3at_26')
          .select('id, done, uploaded, cancel, date, created_at, updated_at')
          .or(editorOr),
        supabase
          .from('marag3at_26')
          .select('id, done, uploaded, cancel, date, created_at, updated_at')
          .or(editorOr),
      ]);

      const collected: PersonalStatRow[] = [];

      (veRes.data || []).forEach((item: any) => {
        collected.push({
          id: `ve-${item.id}`,
          source: 've',
          done: item.done === true,
          canceled: item.canceled === true,
          isEdit: item.edit_check === true,
          actDateRaw: item.updated_at,
          fallbackDateRaw: item.filming_date || item.date,
          createdAtRaw: item.created_at,
        });
      });

      (cutsRes.data || []).forEach((item: any) => {
        collected.push({
          id: `cuts-${item.id}`,
          source: 'cuts',
          done: item.done === true,
          canceled: item.canceled === true,
          isEdit: item.problem === true,
          actDateRaw: item.updated_at,
          fallbackDateRaw: item.date,
          createdAtRaw: item.created_at,
        });
      });

      (tagmeRes.data || []).forEach((item: any) => {
        collected.push({
          id: `tagme-${item.id}`,
          source: 'tagme',
          done: item.done === true || item.uploaded === true,
          canceled: item.cancel === true,
          isEdit: false,
          actDateRaw: item.updated_at,
          fallbackDateRaw: item.date,
          createdAtRaw: item.created_at,
        });
      });

      (marag3atRes.data || []).forEach((item: any) => {
        collected.push({
          id: `mrg-${item.id}`,
          source: 'marag3at',
          done: item.done === true || item.uploaded === true,
          canceled: item.cancel === true,
          isEdit: false,
          actDateRaw: item.updated_at,
          fallbackDateRaw: item.date,
          createdAtRaw: item.created_at,
        });
      });

      homeTasksCache.set(cacheKey, { rows: collected, fetchedAt: Date.now() });
      setPersonalRows(collected);
    } catch (err) {
      console.error('Error fetching personal stats:', err);
      toast.error('حدث خطأ أثناء جلب إحصائياتك الشخصية');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPersonalStats(selectedUserName);
  }, [selectedUserName]);

  const isViewingSelf = !selectedUserName || selectedUserName === currentUser?.name || selectedUserName === currentUser?.email;
  const activeDisplayName = isViewingSelf ? (currentUser?.name || 'يا بطل') : selectedUserName;

  const [showPersonalWeeks, setShowPersonalWeeks] = useState(false);
  const [showPreviousMonths, setShowPreviousMonths] = useState(false);
  const [expandedHistoryMonth, setExpandedHistoryMonth] = useState<string | null>(null);
  const [selectedPersonalMonth, setSelectedPersonalMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // ── Personal Period Stats (اليوم · الأسبوع · الشهر + الشهور السابقة + 4 أسابيع) ──
  const personalPeriodStats = useMemo(() => {
    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();

    const startOfWeek = new Date(todayY, todayM, todayD - 6, 0, 0, 0, 0);
    const endOfToday = new Date(todayY, todayM, todayD, 23, 59, 59, 999);
    const monthNamesAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

    const parseTaskDate = (raw?: string | null): Date | null => {
      if (!raw) return null;
      const s = String(raw).trim();
      if (!s) return null;
      const d = new Date(s);
      if (!isNaN(d.getTime()) && d.getFullYear() >= 2020) return d;
      const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
      if (m) {
        const p1 = Number(m[1]);
        const p2 = Number(m[2]);
        let y = Number(m[3]);
        if (y < 100) y += 2000;
        const dt = p1 > 12 ? new Date(y, p2 - 1, p1) : new Date(y, p1 - 1, p2);
        if (!isNaN(dt.getTime())) return dt;
      }
      return null;
    };

    type Bucket = { total: number; ve: number; cuts: number; tagme: number; marag3at: number; edits: number };
    type MonthWeekBucket = Bucket & { weekNum: number; label: string; range: string };
    type MonthEntry = {
      key: string;
      year: number;
      monthIndex: number;
      label: string;
      isCurrentMonth: boolean;
      summary: Bucket;
      weeks: MonthWeekBucket[];
    };

    const mkBucket = (): Bucket => ({ total: 0, ve: 0, cuts: 0, tagme: 0, marag3at: 0, edits: 0 });
    const mkMonthKey = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
    const currentMonthKey = mkMonthKey(todayY, todayM);

    const monthsMap = new Map<string, MonthEntry>();
    const getOrCreateMonth = (y: number, m: number): MonthEntry => {
      const key = mkMonthKey(y, m);
      const existing = monthsMap.get(key);
      if (existing) return existing;
      const daysInM = new Date(y, m + 1, 0).getDate();
      const entry: MonthEntry = {
        key,
        year: y,
        monthIndex: m,
        label: `${monthNamesAr[m]} ${y}`,
        isCurrentMonth: key === currentMonthKey,
        summary: mkBucket(),
        weeks: [
          { weekNum: 1, label: 'الأسبوع الأول', range: '1 – 7', ...mkBucket() },
          { weekNum: 2, label: 'الأسبوع الثاني', range: '8 – 14', ...mkBucket() },
          { weekNum: 3, label: 'الأسبوع الثالث', range: '15 – 21', ...mkBucket() },
          { weekNum: 4, label: 'الأسبوع الرابع', range: `22 – ${daysInM}`, ...mkBucket() }
        ]
      };
      monthsMap.set(key, entry);
      return entry;
    };

    const currentMonth = getOrCreateMonth(todayY, todayM);
    const today = mkBucket();
    const week = mkBucket();

    const addToBucket = (b: Bucket, src: PersonalStatRow['source'], isEditOnly: boolean) => {
      if (isEditOnly) {
        b.edits++;
        return;
      }
      b.total++;
      if (src === 've') b.ve++;
      else if (src === 'cuts') b.cuts++;
      else if (src === 'tagme') b.tagme++;
      else if (src === 'marag3at') b.marag3at++;
    };

    personalRows.forEach(r => {
      if (r.canceled) return;
      if (!r.done && !r.isEdit) return;

      const actDate =
        parseTaskDate(r.actDateRaw) ||
        parseTaskDate(r.fallbackDateRaw) ||
        parseTaskDate(r.createdAtRaw);

      if (!actDate) return;

      const actY = actDate.getFullYear();
      const actM = actDate.getMonth();
      const actD = actDate.getDate();

      const isToday = actY === todayY && actM === todayM && actD === todayD;
      const isThisWeek = actDate >= startOfWeek && actDate <= endOfToday;
      const wIdx = actD <= 7 ? 0 : actD <= 14 ? 1 : actD <= 21 ? 2 : 3;
      const monthEntry = getOrCreateMonth(actY, actM);

      if (r.done) {
        if (isToday) addToBucket(today, r.source, false);
        if (isThisWeek) addToBucket(week, r.source, false);
        addToBucket(monthEntry.summary, r.source, false);
        addToBucket(monthEntry.weeks[wIdx], r.source, false);
      }
      if (r.isEdit) {
        if (isToday) addToBucket(today, r.source, true);
        if (isThisWeek) addToBucket(week, r.source, true);
        addToBucket(monthEntry.summary, r.source, true);
        addToBucket(monthEntry.weeks[wIdx], r.source, true);
      }
    });

    const months = Array.from(monthsMap.values()).sort(
      (a, b) => b.year - a.year || b.monthIndex - a.monthIndex
    );
    const previousMonths = months.filter(m => !m.isCurrentMonth);

    const totalAssigned = personalRows.filter(r => !r.canceled).length;
    const totalDoneAll = personalRows.filter(r => !r.canceled && r.done).length;
    const completionRate = totalAssigned > 0 ? Math.round((totalDoneAll / totalAssigned) * 100) : 0;

    return {
      today,
      week,
      currentMonth,
      months,
      previousMonths,
      month: currentMonth.summary,
      weeks: currentMonth.weeks,
      monthLabel: currentMonth.label,
      completionRate,
      totalAssigned,
      totalDoneAll
    };
  }, [personalRows]);

  const activeMonthEntry = useMemo(() => {
    return (
      personalPeriodStats.months.find(m => m.key === selectedPersonalMonth) ||
      personalPeriodStats.currentMonth
    );
  }, [personalPeriodStats, selectedPersonalMonth]);

  // Zero-data quick navigation shortcuts
  const quickShortcuts = [
    {
      id: 'tagme3at',
      title: 'تجميعات',
      subtitle: 'شيت التجميعات والمونتاج',
      icon: Layers,
      accent: 'from-emerald-950/50 to-[#0c121e] border-emerald-500/30 hover:border-emerald-400/70',
      iconClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      onClick: () => onNavigateToStage('1535230545', 'تجميعات'),
    },
    {
      id: 'marag3at',
      title: 'مراجعات',
      subtitle: 'قسم المراجعات (RE)',
      icon: BookOpen,
      isMarag3atGlow: true,
      accent: 'relative overflow-hidden bg-gradient-to-l from-purple-600 via-violet-600 to-indigo-600 border-purple-400/50 text-white shadow-[0_8px_28px_rgba(147,51,234,0.45)] hover:shadow-[0_10px_34px_rgba(147,51,234,0.65)] hover:border-purple-300/75',
      iconClass: 'bg-white/20 text-white border-white/30 shadow-inner',
      onClick: () => {
        window.history.pushState({}, '', '/marag3at');
        window.dispatchEvent(new CustomEvent('app:navigate', { detail: '/marag3at' }));
      },
    },
    {
      id: 'op27',
      title: 'OP 26/27',
      subtitle: 'شيت الأوبريشن والتحويل',
      icon: Briefcase,
      accent: 'from-blue-950/50 to-[#0c121e] border-blue-500/30 hover:border-blue-400/70',
      iconClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      onClick: () => onNavigateToStage('op_27', 'OP 26/27'),
    },
    {
      id: 've',
      title: 'Ve (المونتاج)',
      subtitle: 'متابعة مونتاج الريلز',
      icon: Video,
      accent: 'from-purple-950/50 to-[#0c121e] border-purple-500/30 hover:border-purple-400/70',
      iconClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
      onClick: () => onNavigateToStage('1939073164', 'Ve'),
    },
    {
      id: 'shooting',
      title: 'Shooting (التصوير)',
      subtitle: 'جدول تصوير الريلز',
      icon: Camera,
      accent: 'from-cyan-950/50 to-[#0c121e] border-cyan-500/30 hover:border-cyan-400/70',
      iconClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
      onClick: () => onNavigateToStage('1436746012', 'Shooting'),
    },
    {
      id: 'cuts',
      title: 'CUTS',
      subtitle: 'ريلز التقطيع السريع',
      icon: Scissors,
      accent: 'from-orange-950/50 to-[#0c121e] border-orange-500/30 hover:border-orange-400/70',
      iconClass: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
      onClick: () => onNavigateToStage('0', 'CUTS'),
    },
    {
      id: 'reels_analytics',
      title: 'إحصائيات الريلز',
      subtitle: 'تقارير الأداء اليومي والشهري',
      icon: BarChart3,
      accent: 'from-indigo-950/50 to-[#0c121e] border-indigo-500/30 hover:border-indigo-400/70',
      iconClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      onClick: () => onNavigateToStage('reels-analytics', 'احصائيات الريلز'),
    },
    {
      id: 'tagme_analytics',
      title: 'إحصائيات التجميعات',
      subtitle: 'تحليل المراحل والمحررين',
      icon: Sparkles,
      accent: 'from-teal-950/50 to-[#0c121e] border-teal-500/30 hover:border-teal-400/70',
      iconClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
      onClick: () => onNavigateToStage('analytics_tagme3at', 'إحصائيات التجميعات 📊'),
    },
  ];

  return (
    <div className="space-y-6 animate-fadeIn" dir="rtl">
      {/* Top Welcome Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-blue-950/40 border border-purple-500/20 p-6 md:p-7 backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/30 shrink-0">
              <User size={24} />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-white font-tajawal flex items-center gap-2">
                <span>مرحباً بك، {activeDisplayName}</span>
                <span className="text-xl">👋</span>
              </h1>
              <p className="text-xs md:text-sm text-purple-200/80 font-medium mt-0.5 arabic-text">
                اختصارات سريعة للتنقل بين التابات ومتابعة إنجازك الشخصي الفوري
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
            {canSwitchUsers && allUsers.length > 0 && (
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-2xl px-3 py-1.5 shadow-sm">
                <span className="text-xs font-bold text-muted whitespace-nowrap arabic-text">معاينة إنجاز:</span>
                <select
                  value={selectedUserName}
                  onChange={(e) => setSelectedUserName(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  <option value={currentUser?.name || ''} className="bg-[#0f172a] text-white">
                    إنجازي أنا ({currentUser?.name || 'المستخدم الحالي'})
                  </option>
                  {allUsers.map((u) => (
                    <option key={u.id} value={u.name} className="bg-[#0f172a] text-white">
                      {u.name} ({u.team || u.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                void fetchPersonalStats(selectedUserName, true);
                if (canManageVePriorityLimits) void fetchTodayVeSummary();
              }}
              disabled={loading}
              className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-muted hover:text-white transition-all shadow-sm flex items-center gap-1.5 text-xs font-bold cursor-pointer arabic-text"
              title="تحديث الإحصائيات"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin text-purple-400' : ''} />
              <span className="hidden sm:inline">تحديث</span>
            </button>
          </div>
        </div>
      </div>

      {/* A. ⚡ Daily VE Priority Limits Card — Admin, Video Managers & Ziad Emad Only */}
      {canManageVePriorityLimits && (() => {
        const now = new Date();
        const todayDayIndex = now.getDay();
        const daysSinceSat = (todayDayIndex + 1) % 7;
        const startOfWeekSat = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceSat);
        const todayDayInfo = VE_PRIORITY_DAYS.find(d => d.dayIndex === todayDayIndex);
        const todayLimit = vePriorityLimits[String(todayDayIndex)] ?? DEFAULT_VE_PRIORITY_LIMITS[String(todayDayIndex)] ?? 3;
        return (
          <div className="rounded-3xl bg-[#0a0e16]/90 border border-purple-500/25 p-5 md:p-6 shadow-xl backdrop-blur-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-black text-white arabic-text flex items-center gap-2">
                    <Zap size={16} className="text-purple-400" />
                    <span>⚡ جدول حدود الأولوية اليومية للريلز (VE)</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-200 border border-purple-400/30 arabic-text">
                    🛡️ تحكم الإدارة
                  </span>
                  {todayDayInfo && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 arabic-text font-mono">
                      حد {todayDayInfo.label} (اليوم): {todayLimit} ريلز
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-white/60 arabic-text">
                  تحديد الحد الأقصى لريلز الأولوية يومياً في شيت VE ومقارنته بالإنجاز الفعلي لكل يوم في الأسبوع الحالي (السبت ← الجمعة).
                </p>
              </div>

              <button
                type="button"
                onClick={handleSaveVePriorityLimits}
                disabled={savingVeLimits || loadingVeLimits}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white font-black text-xs shadow-lg shadow-purple-500/25 flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto arabic-text shrink-0"
              >
                {savingVeLimits ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <Check size={14} />
                )}
                <span>{savingVeLimits ? 'جاري الحفظ...' : 'حفظ الحدود اليومية'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {VE_PRIORITY_DAYS.map((day, idx) => {
                const isToday = day.dayIndex === todayDayIndex;
                const isFuture = idx > daysSinceSat;
                const dayDate = new Date(
                  startOfWeekSat.getFullYear(),
                  startOfWeekSat.getMonth(),
                  startOfWeekSat.getDate() + idx
                );
                const shortDate = `${dayDate.getDate()}/${dayDate.getMonth() + 1}`;
                const value = vePriorityLimits[day.key] ?? DEFAULT_VE_PRIORITY_LIMITS[day.key] ?? 3;
                const actualDone = todayVeStats.doneByDay[day.key] ?? 0;

                return (
                  <div
                    key={`ve-limit-${day.key}`}
                    className={`p-3 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                      isToday
                        ? 'bg-gradient-to-br from-purple-950/60 via-indigo-950/40 to-emerald-950/30 border-purple-400/60 shadow-lg shadow-purple-500/15 ring-1 ring-emerald-400/30'
                        : 'bg-white/[0.025] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`text-xs font-black arabic-text truncate ${isToday ? 'text-white' : 'text-white/80'}`}>
                          {day.label}
                        </span>
                        <span className="text-[10px] font-mono text-white/45 font-bold shrink-0">
                          {shortDate}
                        </span>
                      </div>
                      {isToday && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[9px] font-black arabic-text shrink-0">
                          اليوم
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={value}
                        onChange={(e) => handleVeLimitChange(day.key, e.target.value)}
                        aria-label={`حد الأولوية ليوم ${day.label}`}
                        className={`w-16 px-1 py-1.5 rounded-xl text-center font-mono font-black text-base focus:outline-none transition-all border [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                          isToday
                            ? 'bg-[#090d16]/90 border-purple-400/50 text-emerald-300 focus:border-emerald-400'
                            : 'bg-[#090d16] border-white/10 text-white focus:border-purple-400/60'
                        }`}
                      />
                      <span className="text-[10px] text-white/50 font-bold arabic-text shrink-0">ريل</span>
                    </div>

                    {/* Actual VE Done count for this weekday */}
                    <div
                      className={`pt-2 border-t border-white/10 flex items-center justify-between gap-1 rounded-xl px-2 py-1 text-[11px] font-bold ${
                        actualDone > 0
                          ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                          : isFuture
                          ? 'bg-white/[0.02] text-white/40'
                          : 'bg-white/[0.03] text-white/55'
                      }`}
                    >
                      {todayVeStats.loading ? (
                        <span className="w-full text-center font-mono text-[10px] text-white/50">...</span>
                      ) : isFuture && actualDone === 0 ? (
                        <>
                          <span className="arabic-text text-[10px]">قادم</span>
                          <span className="font-mono">—</span>
                        </>
                      ) : (
                        <>
                          <span className="arabic-text text-[10px]">
                            {actualDone > 0 ? '✅ منجز' : 'منجز'}
                          </span>
                          <span className={`font-mono font-black ${actualDone > 0 ? 'text-emerald-200 text-xs' : 'text-white/60'}`}>
                            {actualDone}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Weekly VE Total & Today's Priority Usage Footer Strip */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="px-3.5 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                  <span className="text-xs font-black text-emerald-300 arabic-text">
                    إجمالي إنجاز الأسبوع:{' '}
                    <span className="font-mono text-sm text-emerald-200 px-1">
                      {todayVeStats.loading ? '...' : todayVeStats.weekDoneTotal}
                    </span>{' '}
                    ريل
                  </span>
                </div>

                <div
                  className={`px-3.5 py-2 rounded-2xl border flex items-center gap-2 ${
                    todayVeStats.priorityUsedToday >= todayLimit
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : 'bg-purple-500/15 border-purple-400/35 text-purple-200'
                  }`}
                >
                  <Zap size={14} className="shrink-0" />
                  <span className="text-xs font-bold arabic-text">
                    أولوية اليوم المستخدمة:{' '}
                    <span className="font-mono font-black">
                      {todayVeStats.loading ? '...' : `${todayVeStats.priorityUsedToday} / ${todayLimit}`}
                    </span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void fetchTodayVeSummary()}
                disabled={todayVeStats.loading}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-white/70 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto arabic-text shrink-0"
                title="تحديث إنجاز الأسبوع"
              >
                <RefreshCw size={12} className={todayVeStats.loading ? 'animate-spin text-emerald-400' : ''} />
                <span>تحديث</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* B. 📊 Personal Achievement Stats Card (اليوم · هذا الأسبوع · هذا الشهر + الشهور السابقة) */}
      <div className="rounded-3xl bg-[#0a0e16]/90 border border-white/10 p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-sm font-black text-white arabic-text flex items-center gap-2">
              <Sparkles size={16} className="text-emerald-400" />
              <span>📊 إنجازك الشخصي ({activeDisplayName})</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 arabic-text">
              🔒 تظهر لك أنت فقط
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-white/80 border border-white/15 arabic-text font-mono">
              📋 باسمك: {loading ? '...' : personalPeriodStats.totalAssigned}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 arabic-text font-mono">
              ✅ DONE: {loading ? '...' : personalPeriodStats.totalDoneAll}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 arabic-text font-mono">
              ⏳ متبقي: {loading ? '...' : Math.max(0, personalPeriodStats.totalAssigned - personalPeriodStats.totalDoneAll)}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 arabic-text">
              نسبة الإنجاز: {loading ? '...' : `${personalPeriodStats.completionRate}%`}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowPreviousMonths(prev => !prev)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer arabic-text ${
                showPreviousMonths
                  ? 'bg-purple-500/20 border-purple-400/40 text-purple-200'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-purple-300'
              }`}
            >
              {showPreviousMonths ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>🗓️ تفصيل الشهور السابقة</span>
              <span className="px-1.5 py-0.2 rounded-full bg-purple-500/20 border border-purple-400/30 text-[10px] font-mono text-purple-200">
                {personalPeriodStats.previousMonths.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowPersonalWeeks(prev => !prev)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer arabic-text ${
                showPersonalWeeks
                  ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-indigo-300'
              }`}
            >
              {showPersonalWeeks ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>{showPersonalWeeks ? 'إخفاء تفصيل الأسابيع' : `تفصيل أسابيع ${activeMonthEntry.label}`}</span>
            </button>
          </div>
        </div>

        {/* Arabic Month Selector Pills (Newest First) */}
        {personalPeriodStats.months.length > 1 && (
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="text-[11px] font-bold text-white/60 arabic-text ml-1">📅 اختر الشهر:</span>
            {personalPeriodStats.months.map(m => {
              const isSelected = m.key === activeMonthEntry.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSelectedPersonalMonth(m.key)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 border arabic-text ${
                    isSelected
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 shadow-sm shadow-emerald-500/20'
                      : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <span>{m.label}</span>
                  {m.isCurrentMonth && (
                    <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-emerald-500/25 text-emerald-200">
                      الحالي
                    </span>
                  )}
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
                      isSelected
                        ? 'bg-emerald-400/25 text-emerald-100'
                        : 'bg-white/10 text-white/70'
                    }`}
                  >
                    {m.summary.total}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              key: 'today',
              title: '📅 إنجاز اليوم',
              subtitle: 'المهام المنجزة النهارده',
              data: personalPeriodStats.today,
              accent: 'from-cyan-950/50 to-[#0c121e] border-cyan-500/30',
              numColor: 'text-cyan-300',
              isPastMonth: false
            },
            {
              key: 'week',
              title: '📆 إنجاز هذا الأسبوع',
              subtitle: 'آخر 7 أيام',
              data: personalPeriodStats.week,
              accent: 'from-indigo-950/50 to-[#0c121e] border-indigo-500/30',
              numColor: 'text-indigo-300',
              isPastMonth: false
            },
            {
              key: 'month',
              title: `🗓️ إنجاز شهر ${activeMonthEntry.label}`,
              subtitle: activeMonthEntry.isCurrentMonth ? 'إجمالي المنجز خلال الشهر الحالي' : 'أرشيف إنجاز شهر سابق',
              data: activeMonthEntry.summary,
              accent: activeMonthEntry.isCurrentMonth
                ? 'from-emerald-950/50 to-[#0c121e] border-emerald-500/30'
                : 'from-purple-950/50 to-[#0c121e] border-purple-500/30',
              numColor: activeMonthEntry.isCurrentMonth ? 'text-emerald-300' : 'text-purple-300',
              isPastMonth: !activeMonthEntry.isCurrentMonth
            }
          ].map(card => (
            <div
              key={card.key}
              className={`p-4 rounded-2xl bg-gradient-to-br ${card.accent} border flex flex-col justify-between gap-3`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black text-white arabic-text flex items-center gap-1.5 flex-wrap">
                    <span>{card.title}</span>
                    {card.isPastMonth && (
                      <button
                        type="button"
                        onClick={() => setSelectedPersonalMonth(personalPeriodStats.currentMonth.key)}
                        className="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[9px] text-emerald-300 font-bold cursor-pointer transition-colors"
                      >
                        العودة للحالي
                      </button>
                    )}
                  </h3>
                  <p className="text-[10px] text-muted arabic-text mt-0.5">{card.subtitle}</p>
                </div>
                <div className="text-left">
                  <span className={`text-3xl font-black font-mono ${card.numColor}`}>
                    {loading ? '...' : card.data.total}
                  </span>
                  <span className="block text-[9px] text-muted font-bold arabic-text">مهمة DONE</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10 text-[10px] font-bold">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 font-mono">
                  VE: {card.data.ve}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-orange-500/15 text-orange-300 border border-orange-500/25 font-mono">
                  Cuts: {card.data.cuts}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/25 font-mono">
                  تجميعات: {card.data.tagme}
                </span>
                {card.data.marag3at > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/25 font-mono">
                    مراجعات: {card.data.marag3at}
                  </span>
                )}
                {card.data.edits > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/25 font-mono">
                    تعديل: {card.data.edits}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Collapsible 4-Week Personal Breakdown inside Selected Month */}
        {showPersonalWeeks && (
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
            <div className="px-4 py-2.5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
              <span className="text-xs font-black text-indigo-200 arabic-text">
                📆 تفصيل أسابيع {activeMonthEntry.label}
              </span>
              <span className="text-[11px] font-mono text-white/60">
                إجمالي الشهر: <strong className="text-emerald-300">{activeMonthEntry.summary.total}</strong> DONE
              </span>
            </div>
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 text-white/60 font-bold arabic-text bg-white/[0.02]">
                  <th className="py-2.5 px-4">الأسبوع</th>
                  <th className="py-2.5 px-4 text-center">الأيام</th>
                  <th className="py-2.5 px-4 text-center text-emerald-400">🎬 VE</th>
                  <th className="py-2.5 px-4 text-center text-orange-400">✂️ Cuts</th>
                  <th className="py-2.5 px-4 text-center text-purple-300">📦 تجميعات</th>
                  <th className="py-2.5 px-4 text-center text-violet-300">📚 مراجعات</th>
                  <th className="py-2.5 px-4 text-center text-cyan-300">🏆 الإجمالي</th>
                  <th className="py-2.5 px-4 text-center text-amber-400">🛠️ تعديل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono">
                {activeMonthEntry.weeks.map(w => (
                  <tr key={`pw-${activeMonthEntry.key}-${w.weekNum}`} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-4 font-bold text-white arabic-text flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[10px] font-mono font-black flex items-center justify-center">
                        W{w.weekNum}
                      </span>
                      <span>{w.label}</span>
                    </td>
                    <td className="py-2.5 px-4 text-center text-[11px] text-muted">{w.range}</td>
                    <td className="py-2.5 px-4 text-center font-bold text-emerald-400">{w.ve}</td>
                    <td className="py-2.5 px-4 text-center font-bold text-orange-400">{w.cuts}</td>
                    <td className="py-2.5 px-4 text-center font-bold text-purple-300">{w.tagme}</td>
                    <td className="py-2.5 px-4 text-center font-bold text-violet-300">{w.marag3at}</td>
                    <td className="py-2.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-black">
                        {w.total}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center font-bold text-amber-300">{w.edits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Collapsible Previous Months History ("تفصيل الشهور السابقة") */}
        {showPreviousMonths && (
          <div className="rounded-2xl border border-purple-500/25 bg-purple-950/10 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 bg-white/[0.02] flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-purple-200 arabic-text">
                  🗂️ سجل إنجازاتك في الشهور السابقة
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/20 text-purple-200 border border-purple-400/30">
                  {personalPeriodStats.previousMonths.length} شهر
                </span>
              </div>
              <span className="text-[11px] text-white/55 arabic-text">
                اضغط على أي شهر لعرض تفصيل أسابيعه الأربعة
              </span>
            </div>

            {personalPeriodStats.previousMonths.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-muted arabic-text">
                لا توجد مهام منجزة مسجلة في شهور سابقة بعد.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {personalPeriodStats.previousMonths.map(pm => {
                  const isExpanded = expandedHistoryMonth === pm.key;
                  const isSelectedInCard = activeMonthEntry.key === pm.key;
                  return (
                    <div key={`hist-${pm.key}`} className="transition-colors">
                      <div
                        onClick={() => setExpandedHistoryMonth(prev => (prev === pm.key ? null : pm.key))}
                        className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors ${
                          isExpanded ? 'bg-purple-500/10' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-xl bg-purple-500/15 border border-purple-400/30 text-purple-300 flex items-center justify-center shrink-0">
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </span>
                          <div>
                            <div className="text-xs font-black text-white arabic-text flex items-center gap-2">
                              <span>{pm.label}</span>
                              {isSelectedInCard && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-[9px] text-emerald-300 font-bold">
                                  معروض بالأعلى
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-muted arabic-text">
                              {isExpanded ? 'إخفاء تفصيل الأسابيع' : 'اضغط لعرض الأسابيع (W1 – W4)'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-bold font-mono">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 font-black">
                            ✅ DONE: {pm.summary.total}
                          </span>
                          <span className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                            VE: {pm.summary.ve}
                          </span>
                          <span className="px-2 py-1 rounded-lg bg-orange-500/10 text-orange-300 border border-orange-500/25">
                            Cuts: {pm.summary.cuts}
                          </span>
                          <span className="px-2 py-1 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/25">
                            تجميعات: {pm.summary.tagme}
                          </span>
                          {pm.summary.marag3at > 0 && (
                            <span className="px-2 py-1 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/25">
                              مراجعات: {pm.summary.marag3at}
                            </span>
                          )}
                          <span className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/25">
                            تعديل: {pm.summary.edits}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPersonalMonth(pm.key);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 arabic-text font-sans transition-colors cursor-pointer"
                          >
                            عرض بالكارت
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="overflow-x-auto bg-[#070a11]/80 border-t border-white/5 px-2 pb-2">
                          <table className="w-full text-right text-xs">
                            <thead>
                              <tr className="border-b border-white/10 text-white/55 font-bold arabic-text">
                                <th className="py-2 px-4">الأسبوع</th>
                                <th className="py-2 px-4 text-center">الأيام</th>
                                <th className="py-2 px-4 text-center text-emerald-400">🎬 VE</th>
                                <th className="py-2 px-4 text-center text-orange-400">✂️ Cuts</th>
                                <th className="py-2 px-4 text-center text-purple-300">📦 تجميعات</th>
                                <th className="py-2 px-4 text-center text-violet-300">📚 مراجعات</th>
                                <th className="py-2 px-4 text-center text-cyan-300">🏆 الإجمالي</th>
                                <th className="py-2 px-4 text-center text-amber-400">🛠️ تعديل</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-mono">
                              {pm.weeks.map(w => (
                                <tr key={`hist-w-${pm.key}-${w.weekNum}`} className="hover:bg-white/[0.03] transition-colors">
                                  <td className="py-2 px-4 font-bold text-white arabic-text flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 text-[10px] font-mono font-black flex items-center justify-center">
                                      W{w.weekNum}
                                    </span>
                                    <span>{w.label}</span>
                                  </td>
                                  <td className="py-2 px-4 text-center text-[11px] text-muted">{w.range}</td>
                                  <td className="py-2 px-4 text-center font-bold text-emerald-400">{w.ve}</td>
                                  <td className="py-2 px-4 text-center font-bold text-orange-400">{w.cuts}</td>
                                  <td className="py-2 px-4 text-center font-bold text-purple-300">{w.tagme}</td>
                                  <td className="py-2 px-4 text-center font-bold text-violet-300">{w.marag3at}</td>
                                  <td className="py-2 px-4 text-center">
                                    <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-black">
                                      {w.total}
                                    </span>
                                  </td>
                                  <td className="py-2 px-4 text-center font-bold text-amber-300">{w.edits}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* C. 🚀 Quick Navigation Shortcuts Grid (ZERO Supabase queries, ZERO counts) */}
      <div className="rounded-3xl bg-[#0a0e16]/90 border border-white/10 p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <Compass size={18} className="text-indigo-400" />
            <h2 className="text-sm font-black text-white arabic-text">
              🚀 اختصارات سريعة للتنقل
            </h2>
          </div>
          <span className="text-[11px] text-white/55 arabic-text">
            انتقال فوري للتابات والصفحات الرئيسية
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {quickShortcuts.map((item) => {
            const Icon = item.icon;
            const isGlow = Boolean((item as any).isMarag3atGlow);
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`p-4 rounded-2xl border text-right transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group flex items-center justify-between gap-3 ${
                  isGlow
                    ? item.accent
                    : `bg-gradient-to-br ${item.accent} shadow-md hover:shadow-xl`
                }`}
              >
                {isGlow && <span aria-hidden="true" className="marag3at-swipe-beam" />}
                <div className="flex items-center gap-3 min-w-0 relative z-10">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${item.iconClass}`}>
                    <Icon size={19} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white arabic-text leading-snug">
                      {item.title}
                    </div>
                    <div className={`text-[11px] arabic-text mt-0.5 leading-snug ${isGlow ? 'text-white/90 font-semibold' : 'text-white/60'}`}>
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <ArrowUpLeft size={16} className={`relative z-10 transition-all shrink-0 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 ${isGlow ? 'text-white/85 group-hover:text-white' : 'text-white/40 group-hover:text-white'}`} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
