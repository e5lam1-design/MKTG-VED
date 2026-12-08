import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ListFilter, 
  Search, 
  ExternalLink, 
  RefreshCw, 
  Layers, 
  Sparkles, 
  User, 
  FileText, 
  Briefcase, 
  Zap, 
  Edit3, 
  HandMetal, 
  Check, 
  CheckCheck, 
  Play,
  Send,
  Bot,
  Settings,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  QrCode,
  Copy,
  Users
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

// Strictly allowed sources for "المهام المتاحة للاستلام": تجميعات (1535230545) + Ve (1939073164) + Cuts (0)
const CLAIMABLE_ALLOWED_GIDS = ['1535230545', '1939073164', '0'];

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

const STAGE_CONFIGS: { gid: string; label: string; table: string }[] = [
  { gid: '497207661', label: 'Junior 4', table: 'stage_j4_26' },
  { gid: '96752860', label: 'Junior 5', table: 'stage_j5_26' },
  { gid: '346788121', label: 'Junior 6', table: 'stage_j6_26' },
  { gid: '458352282', label: 'Middle 1', table: 'stage_m1_26' },
  { gid: '2113852114', label: 'Middle 2', table: 'stage_m2_26' },
  { gid: '2089699920', label: 'Middle 3', table: 'stage_m3_26' },
  { gid: '1640460225', label: 'Senior 1', table: 'stage_s1_26' },
  { gid: '595027661', label: 'Senior 2', table: 'stage_s2_26' },
  { gid: '286303232', label: 'Senior 3', table: 'stage_s3_26' },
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

  // Cross-reference with bilingual map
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

export const HomeView: React.FC<HomeViewProps> = ({
  currentUser,
  onNavigateToStage,
  isDemo = false
}) => {
  const [tasks, setTasks] = useState<UnifiedTask[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [togglingDoneId, setTogglingDoneId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Category tabs
  type CategoryFilter = 
    | 'my_pending' 
    | 'my_priority' 
    | 'my_edits' 
    | 'my_completed' 
    | 'my_all' 
    | 'available_unassigned' 
    | 'all_system';

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('my_pending');
  const [sheetFilter, setSheetFilter] = useState<string>('all');

  // For Admin / Manager: ability to view tasks of any user
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [selectedUserName, setSelectedUserName] = useState<string>(() => {
    return currentUser?.name || currentUser?.email || '';
  });

  const canSwitchUsers = currentUser?.role === 'admin' || currentUser?.role === 'manager';

  // Visibility for "⚡ جدول حدود الأولوية اليومية للريلز (VE)" — Admin OR Ziad Emad only
  const canManageVePriorityLimits = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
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

  // Lightweight live fetch for current Egyptian week (Sat -> Fri) VE Done counts per day (matching ReelsAnalytics) + today's deduplicated VE/Shooting priority count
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

  // Load user list for dropdown if admin/manager
  useEffect(() => {
    if (canSwitchUsers) {
      supabase
        .from('user_profiles')
        .select('*')
        .order('name', { ascending: true })
        .then(({ data }) => {
          if (data) setAllUsers(data as UserProfile[]);
        });
    }
  }, [canSwitchUsers]);

  // Keep selectedUserName synced with currentUser on mount
  useEffect(() => {
    if (currentUser?.name && !selectedUserName) {
      setSelectedUserName(currentUser.name);
    }
  }, [currentUser]);

  // Editor name used when claiming tasks
  const claimEditorName = useMemo(() => {
    if (currentUser?.email?.toLowerCase().includes('eslam') || currentUser?.name?.toLowerCase() === 'admin') {
      return 'ESLAM';
    }
    return currentUser?.name?.trim().toUpperCase() || 'ESLAM';
  }, [currentUser]);

  // Main task fetching function
  const fetchUserTasks = async (targetName: string) => {
    setLoading(true);

    const userAliases = resolveUserAliases(currentUser, targetName);
    const collected: UnifiedTask[] = [];

    const checkIsAssigned = (assignedName?: string, notesText?: string) => {
      if (!userAliases.length) return false;
      const assLower = (assignedName || '').toLowerCase().trim();
      if (!assLower || assLower === 'غير محدد' || assLower === '---') return false;
      
      const isDirectMatch = userAliases.some(alias => 
        assLower === alias || 
        assLower.includes(alias) || 
        alias.includes(assLower)
      );
      if (isDirectMatch) return true;

      const nLower = (notesText || '').toLowerCase().trim();
      return userAliases.some(alias => alias.length > 2 && nLower.includes(alias));
    };

    const checkIsClaimable = (assignedName?: string, isDone?: boolean) => {
      if (isDone) return false;
      const assLower = (assignedName || '').toLowerCase().trim();
      return !assLower || assLower === 'غير محدد' || assLower === '---';
    };

    try {
      // 1. Fetch from tagme3at_26 & tagme3at_items (Allowed for claiming)
      try {
        const [t26Res, tItemsRes] = await Promise.all([
          supabase.from('tagme3at_26').select('*').order('updated_at', { ascending: false }).limit(200),
          supabase.from('tagme3at_items').select('*').order('updated_at', { ascending: false }).limit(200)
        ]);

        const rawTagmeList = [...(t26Res.data || []), ...(tItemsRes.data || [])];
        const seenKeys = new Set<string>();

        rawTagmeList.forEach((item: any) => {
          const key = item.unique_key || String(item.id);
          if (seenKeys.has(key)) return;
          seenKeys.add(key);

          // Discard empty/ghost rows where name is blank or 'بدون اسم' and filing_name is empty
          const validTitle = (item.filing_name && item.filing_name !== '---' && item.filing_name.trim() !== '')
            ? item.filing_name.trim()
            : (item.name && item.name !== 'بدون اسم' && item.name.trim() !== '')
            ? item.name.trim()
            : '';

          if (!validTitle) return;

          const assigned = item.editor || '';
          const notesText = `${item.notes_marketing || ''} ${item.notes_editors || ''}`.trim();
          const isDone = item.done === true || item.uploaded === true;
          const isPriority = item.priority === true || String(item.priority).toLowerCase() === 'true';
          const isEdit = item.cancel === true || notesText.includes('تعديل') || notesText.includes('edit');
          const isAssigned = checkIsAssigned(assigned, notesText);
          const isClaimable = checkIsClaimable(assigned, isDone);

          if (!isAssigned && !isClaimable && !canSwitchUsers) return;

          let status: UnifiedTask['status'] = 'in_progress';
          let statusLabel = 'قيد العمل ⏳';

          if (isDone) {
            status = 'completed';
            statusLabel = 'تم الإنجاز ✅';
          } else if (isEdit) {
            status = 'has_edits';
            statusLabel = 'مطلوب تعديل 📝';
          }

          collected.push({
            id: key,
            uniqueKey: key,
            title: validTitle,
            code: key,
            sourceSheet: item.op_sheet ? `تجميعات (${item.op_sheet})` : 'تجميعات',
            sourceGid: '1535230545',
            status,
            statusLabel,
            assignedTo: assigned || 'غير محدد',
            notes: notesText || undefined,
            date: item.date || item.updated_at?.split('T')[0],
            priority: isPriority,
            done: isDone,
            link: item.youtube_link || item.thumbnail_link,
            isAssignedToMe: isAssigned,
            isClaimable, // Tagme3at is allowed
            isPriority: isPriority,
            isEdit: isEdit,
            branch: (item.branch && !item.branch.includes('يوتيوب') && !item.branch.includes('تجميعة')) ? item.branch : undefined,
            createdAt: item.created_at || item.updated_at,
            details: item
          });
        });
      } catch (e) {
        console.error('Error fetching tagme3at tasks:', e);
      }

      // 2. Fetch from reels_ve_26 (Allowed for claiming)
      try {
        const { data: reelsData } = await supabase
          .from('reels_ve_26')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(600);

        if (reelsData) {
          reelsData.forEach((item: any) => {
            const editorAssigned = item.editor_col && item.editor_col !== '---' && item.editor_col !== 'غير محدد' ? item.editor_col.trim() : '';
            const byPerson = item.by && item.by !== '---' && item.by !== 'غير محدد' ? item.by.trim() : '';
            const creator = item.extra_name && item.extra_name !== '---' && item.extra_name !== 'غير محدد' ? item.extra_name.trim() : '';
            const notesText = `${item.notes || ''} ${item.editor_notes || ''}`.trim();
            const isDone = item.done === true;
            const isEdit = item.edit_check === true || item.canceled === true || notesText.includes('تعديل') || notesText.includes('edit');
            const isAssigned = checkIsAssigned(editorAssigned, notesText) || checkIsAssigned(byPerson, notesText) || checkIsAssigned(creator, notesText);
            const isClaimable = checkIsClaimable(editorAssigned, isDone) && !item.canceled;
            const isPriority = item.missing_details === true;

            if (!isAssigned && !isClaimable && !canSwitchUsers) return;

            let status: UnifiedTask['status'] = 'in_progress';
            let statusLabel = 'قيد المونتاج ⏳';

            if (isDone) {
              status = 'completed';
              statusLabel = 'تم التسليم ✅';
            } else if (isEdit) {
              status = 'has_edits';
              statusLabel = 'مطلوب تعديلات 📝';
            }

            const rawTitle = item.code || item.extra_name || '';
            if (!rawTitle) return;

            collected.push({
              id: String(item.id || item.code),
              uniqueKey: item.code || String(item.id),
              title: rawTitle,
              code: item.code,
              sourceSheet: 'Reels (Ve)',
              sourceGid: '1939073164',
              status,
              statusLabel,
              assignedTo: editorAssigned || (creator ? `المبتكر: ${creator}` : 'غير محدد'),
              notes: [creator ? `المبتكر: ${creator}` : '', byPerson ? `المصور: ${byPerson}` : '', notesText].filter(Boolean).join(' | ') || undefined,
              date: item.date || item.filming_date,
              done: isDone,
              link: item.drive_final || item.drive_raw,
              isAssignedToMe: isAssigned,
              isClaimable, // Ve is allowed
              isPriority: isPriority,
              isEdit: isEdit,
              branch: item.branch || undefined,
              createdAt: item.created_at || item.updated_at,
              details: item
            });
          });
        }
      } catch (e) {
        console.error('Error fetching reels_ve tasks:', e);
      }

      // 3. Fetch from reels_cuts_26 (Allowed for claiming)
      try {
        const { data: cutsData } = await supabase
          .from('reels_cuts_26')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(500);

        if (cutsData) {
          cutsData.forEach((item: any) => {
            const editorAssigned = item.editor && item.editor !== '---' && item.editor !== 'غير محدد' ? item.editor.trim() : '';
            const creator = item.creator && item.creator !== '---' && item.creator !== 'غير محدد' ? item.creator.trim() : '';
            const notesText = `${item.creator_notes || ''} ${item.editor_notes || ''}`.trim();
            const isDone = item.done === true;
            const isEdit = item.problem === true || item.canceled === true || notesText.includes('تعديل') || notesText.includes('edit');
            const isAssigned = checkIsAssigned(editorAssigned, notesText) || checkIsAssigned(creator, notesText);
            const isClaimable = checkIsClaimable(editorAssigned, isDone) && !item.canceled;
            const isPriority = item.problem === true || item.missing_details === true;

            if (!isAssigned && !isClaimable && !canSwitchUsers) return;

            let status: UnifiedTask['status'] = 'in_progress';
            let statusLabel = 'قطع ومونتاج ⏳';

            if (isDone) {
              status = 'completed';
              statusLabel = 'تم التسليم ✅';
            } else if (isEdit) {
              status = 'has_edits';
              statusLabel = 'مشكلة / تعديل 📝';
            }

            let scriptLabel = '';
            if (item.script) {
              const m = String(item.script).match(/=HYPERLINK\s*\(\s*["'].*?["']\s*,\s*["'](.*?)["']\s*\)/i);
              if (m && m[1]) {
                scriptLabel = m[1].trim();
              } else if (!String(item.script).startsWith('http')) {
                scriptLabel = String(item.script).trim();
              }
            }

            const rawTitle = item.code 
              ? (scriptLabel ? `[CUT] ${item.code} (${scriptLabel})` : `[CUT] ${item.code}`)
              : (creator ? `[CUT] ${creator}` : '');

            if (!rawTitle) return;

            collected.push({
              id: String(item.id || item.code),
              uniqueKey: item.code || String(item.id),
              title: rawTitle,
              code: item.code,
              sourceSheet: 'Cuts (ريلز القطع)',
              sourceGid: '0',
              status,
              statusLabel,
              assignedTo: editorAssigned || 'غير محدد',
              notes: [creator ? `المبتكر: ${creator}` : '', notesText].filter(Boolean).join(' | ') || undefined,
              date: item.date,
              done: isDone,
              link: item.drive_final,
              isAssignedToMe: isAssigned,
              isClaimable, // Cuts is allowed
              isPriority: isPriority,
              isEdit: isEdit,
              branch: item.branch || undefined,
              createdAt: item.created_at || item.updated_at,
              details: item
            });
          });
        }
      } catch (e) {
        console.error('Error fetching reels_cuts tasks:', e);
      }

      // 4. Fetch Shooting tasks (1436746012) from Supabase reels_shooting_26 and Google Sheets
      try {
        const seenShootingCodes = new Set<string>();

        // 4a. Fetch from direct Supabase table first (Instant Real-time)
        try {
          const { data: shootingDb } = await supabase
            .from('reels_shooting_26')
            .select('*')
            .order('updated_at', { ascending: false })
            .limit(200);

          if (shootingDb && shootingDb.length > 0) {
            shootingDb.forEach((item: any) => {
              const byPerson = item.by && item.by !== '---' && item.by !== 'غير محدد' ? item.by.trim() : '';
              const creator = item.extra_name && item.extra_name !== '---' && item.extra_name !== 'غير محدد' ? item.extra_name.trim() : '';
              const notesText = `${item.notes || ''} ${item.editor_notes || ''}`.trim();
              const isFilmed = item.filmed === true;
              const isAssigned = checkIsAssigned(byPerson, notesText) || checkIsAssigned(creator, notesText);

              if (!isAssigned && !canSwitchUsers) return;

              const code = item.code || `shooting-${item.id}`;
              seenShootingCodes.add(code);
              const title = item.code ? item.code : (creator ? `${creator} (${item.teacher || 'تصوير'})` : code);

              collected.push({
                id: `shooting-${code}`,
                uniqueKey: code,
                title,
                code,
                sourceSheet: 'Shooting (تصوير)',
                sourceGid: '1436746012',
                status: isFilmed ? 'completed' : 'in_progress',
                statusLabel: isFilmed ? 'تم التصوير ✅' : 'قيد التصوير ⏳',
                assignedTo: byPerson || (creator ? `المبتكر: ${creator}` : 'غير محدد'),
                notes: [creator ? `المبتكر: ${creator}` : '', notesText].filter(Boolean).join(' | ') || undefined,
                date: item.filming_date || item.date,
                done: isFilmed,
                link: item.drive_raw || undefined,
                isAssignedToMe: isAssigned,
                isClaimable: false,
                isPriority: item.missing_details === true,
                isEdit: false,
                branch: item.branch || undefined,
                createdAt: item.created_at || item.updated_at,
                details: item
              });
            });
          }
        } catch (dbErr) {
          console.warn('Could not fetch reels_shooting_26 from db:', dbErr);
        }

        // 4b. Also fetch from Google Sheets published CSV for older archive rows
        const reelsDocId = '2PACX-1vTvcQ3v1JOzacx9tcsYrbriofFyHlu7rOKKlsobvpP9vjnbHGcg_Qn9TLlbkgB2YsGiX0GO1U4wlZjd';
        const shootingCsvUrl = `https://docs.google.com/spreadsheets/d/e/${reelsDocId}/pub?gid=1436746012&output=csv&single=true`;
        const res = await fetch(shootingCsvUrl);
        if (res.ok) {
          const text = await res.text();
          const lines = text.split('\n');
          lines.slice(1).forEach((line, idx) => {
            if (!line.trim()) return;
            const cols = line.split(',').map(c => c.replace(/^"|"$/g, '').trim());
            const code = cols[5] || `shooting-csv-${idx}`;
            if (seenShootingCodes.has(code)) return;

            const creator = cols[4] || '';
            const byPerson = cols[11] || '';
            const notes = cols[13] || '';
            const isFilmed = cols[9]?.toUpperCase() === 'TRUE';
            const isAssigned = checkIsAssigned(byPerson, notes) || checkIsAssigned(creator, notes);
            if (!isAssigned && !canSwitchUsers) return;

            const title = cols[4] ? `${cols[4]} (${cols[3] || 'تصوير'})` : cols[3] ? `تصوير: ${cols[3]}` : code;

            collected.push({
              id: `shooting-${code}`,
              uniqueKey: code,
              title,
              code,
              sourceSheet: 'Shooting (تصوير)',
              sourceGid: '1436746012',
              status: isFilmed ? 'completed' : 'in_progress',
              statusLabel: isFilmed ? 'تم التصوير ✅' : 'قيد التصوير ⏳',
              assignedTo: byPerson || (creator ? `المبتكر: ${creator}` : 'غير محدد'),
              notes: [creator ? `المبتكر: ${creator}` : '', notes].filter(Boolean).join(' | ') || undefined,
              date: cols[10] || cols[0],
              done: isFilmed,
              link: cols[14] || undefined,
              isAssignedToMe: isAssigned,
              isClaimable: false,
              isPriority: false,
              isEdit: false,
              createdAt: cols[0],
              details: cols
            });
          });
        }
      } catch (e) {
        console.warn('Could not fetch shooting sheet for user tasks:', e);
      }

      // 5. Fetch from Stage Tables (Assigned only, not claimable)
      try {
        await Promise.all(
          STAGE_CONFIGS.map(async (stg) => {
            try {
              const { data } = await supabase
                .from(stg.table)
                .select('*')
                .order('updated_at', { ascending: false })
                .limit(30);

              if (data && data.length > 0) {
                data.forEach((item: any) => {
                  const assigned = item.name?.includes('-') ? item.name.split('-')[1]?.trim() : '';
                  const notesText = `${item.subject || ''} ${item.branch || ''}`.trim();
                  const isDone = item.delivered === true || item.uploaded === true;
                  const isAssigned = checkIsAssigned(assigned, notesText);

                  if (!isAssigned && !canSwitchUsers) return;

                  collected.push({
                    id: String(item.unique_key || item.id),
                    uniqueKey: String(item.unique_key || item.id),
                    title: item.name || 'درس مرحلة',
                    code: item.unique_key,
                    sourceSheet: stg.label,
                    sourceGid: stg.gid,
                    status: isDone ? 'completed' : 'in_progress',
                    statusLabel: isDone ? 'تم التسليم ✅' : 'قيد الإنجاز ⏳',
                    assignedTo: assigned || 'غير محدد',
                    notes: `المادة: ${item.subject || 'عام'} | الفرع: ${item.branch || '---'} | الأسبوع: ${item.week || '---'}`,
                    date: item.date,
                    done: isDone,
                    link: item.youtube_link || item.thumbnail_link,
                    isAssignedToMe: isAssigned,
                    isClaimable: false, // NOT claimable
                    isPriority: false,
                    isEdit: false,
                    createdAt: item.created_at || item.updated_at,
                    details: item
                  });
                });
              }
            } catch {}
          })
        );
      } catch (e) {
        console.error('Error fetching stage tasks:', e);
      }

      // 6. Fetch from design_tasks (Assigned only, not claimable)
      try {
        const { data: designData } = await supabase
          .from('design_tasks')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(40);

        if (designData) {
          designData.forEach((item: any) => {
            const assigned = item.designer_name || item.requested_by || '';
            const notesText = item.notes || '';
            const isDone = item.is_done === true;
            const isPriority = item.priority === 'عاجل' || item.priority === 'high' || item.priority === true;
            const isEdit = notesText.includes('تعديل') || notesText.includes('edit');
            const isAssigned = checkIsAssigned(assigned, notesText);

            if (!isAssigned && !canSwitchUsers) return;

            let status: UnifiedTask['status'] = 'in_progress';
            let statusLabel = 'قيد التصميم ⏳';

            if (isDone) {
              status = 'completed';
              statusLabel = 'تم التسليم ✅';
            } else if (isEdit || (notesText && notesText.trim().length > 0)) {
              status = 'has_edits';
              statusLabel = 'ملاحظات وتعديل 📝';
            }

            collected.push({
              id: String(item.id),
              uniqueKey: String(item.id),
              title: `${item.design_type || 'تصميم'} - ${item.priority || ''}`,
              code: String(item.id),
              sourceSheet: 'تصاميم (Designers)',
              sourceGid: '501319673',
              status,
              statusLabel,
              assignedTo: assigned || 'غير محدد',
              notes: notesText || undefined,
              date: item.assigned_date || item.deadline,
              done: isDone,
              link: item.reference_link,
              isAssignedToMe: isAssigned,
              isClaimable: false, // NOT claimable (Only Tagme3at, Ve, Cuts allowed)
              isPriority: isPriority,
              isEdit: isEdit,
              createdAt: item.created_at || item.updated_at,
              details: item
            });
          });
        }
      } catch (e) {
        console.error('Error fetching design tasks:', e);
      }

      // Sort tasks: Assigned to Me always on top, then Priority, then Edits, then newest
      collected.sort((a, b) => {
        if (a.isAssignedToMe && !b.isAssignedToMe) return -1;
        if (!a.isAssignedToMe && b.isAssignedToMe) return 1;
        if (a.isPriority && !b.isPriority) return -1;
        if (!a.isPriority && b.isPriority) return 1;
        if (a.isEdit && !b.isEdit) return -1;
        if (!a.isEdit && b.isEdit) return 1;
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      });

      setTasks(collected);
    } catch (err) {
      console.error('Error fetching user tasks:', err);
      toast.error('حدث خطأ أثناء جلب المهام');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserTasks(selectedUserName);
  }, [selectedUserName]);

  // Statistics: Available unassigned is strictly from Tagme3at (1535230545), Ve (1939073164), Cuts (0)
  const stats = useMemo(() => {
    const myTasks = tasks.filter(t => t.isAssignedToMe);
    const myPending = myTasks.filter(t => !t.done && !t.isEdit).length;
    const myPriority = myTasks.filter(t => t.isPriority).length;
    const myEdits = myTasks.filter(t => t.isEdit).length;
    const myCompleted = myTasks.filter(t => t.done).length;
    const myTotal = myTasks.length;
    
    // Only Tagme3at, Ve, and Cuts can be counted as available unassigned tasks
    const availableUnassigned = tasks.filter(t => t.isClaimable && CLAIMABLE_ALLOWED_GIDS.includes(t.sourceGid)).length;
    const totalSystem = tasks.length;

    return { 
      myPending, 
      myPriority, 
      myEdits, 
      myCompleted, 
      myTotal, 
      availableUnassigned, 
      totalSystem 
    };
  }, [tasks]);

  // Adjust default category: ALWAYS focus on the user's own tasks first
  useEffect(() => {
    if (!loading) {
      if (stats.myEdits > 0) {
        // High priority: my requested revisions/edits
        setCategoryFilter('my_edits');
      } else if (stats.myPending > 0) {
        // Active assigned work
        setCategoryFilter('my_pending');
      } else if (stats.availableUnassigned > 0) {
        // Waiting tasks that nobody has claimed yet
        setCategoryFilter('available_unassigned');
      } else if (stats.myPriority > 0) {
        setCategoryFilter('my_priority');
      } else {
        setCategoryFilter('my_all');
      }
    }
  }, [loading, selectedUserName]);

  // Claim Task Handler
  const handleClaimTask = async (task: UnifiedTask) => {
    try {
      setClaimingId(task.id);
      const now = new Date().toISOString();
      const editorNameToAssign = claimEditorName;

      if (task.sourceGid === '1535230545') {
        // Tagme3at
        await Promise.all([
          supabase.from('tagme3at_26').update({ editor: editorNameToAssign, updated_at: now }).eq('unique_key', task.uniqueKey),
          supabase.from('tagme3at_items').update({ editor: editorNameToAssign, updated_at: now }).eq('unique_key', task.uniqueKey)
        ]);
      } else if (task.sourceGid === '1939073164') {
        // Ve
        await supabase.from('reels_ve_26').update({ editor_col: editorNameToAssign, updated_at: now }).eq('code', task.code || task.uniqueKey);
      } else if (task.sourceGid === '0') {
        // Cuts
        await supabase.from('reels_cuts_26').update({ editor: editorNameToAssign, updated_at: now }).eq('code', task.code || task.uniqueKey);
      } else {
        const stg = STAGE_CONFIGS.find(s => s.gid === task.sourceGid);
        if (stg) {
          await supabase.from(stg.table).update({ name: `${task.title} - ${editorNameToAssign}`, updated_at: now }).eq('unique_key', task.uniqueKey);
        }
      }

      setTasks(prev => prev.map(t => {
        if (t.id === task.id || t.uniqueKey === task.uniqueKey) {
          return {
            ...t,
            assignedTo: editorNameToAssign,
            isAssignedToMe: true,
            isClaimable: false,
            status: 'in_progress',
            statusLabel: 'قيد العمل ⏳'
          };
        }
        return t;
      }));

      toast.success(`🎉 تم استلام المهمة بنجاح وإسنادها إليك!`);
      setCategoryFilter('my_pending');
    } catch (err) {
      console.error('Error claiming task:', err);
      toast.error('حدث خطأ أثناء استلام المهمة');
    } finally {
      setClaimingId(null);
    }
  };

  // Toggle Done Handler
  const handleToggleDone = async (task: UnifiedTask) => {
    try {
      setTogglingDoneId(task.id);
      const newDone = !task.done;
      const now = new Date().toISOString();

      if (task.sourceGid === '1535230545') {
        await Promise.all([
          supabase.from('tagme3at_26').update({ done: newDone, updated_at: now }).eq('unique_key', task.uniqueKey),
          supabase.from('tagme3at_items').update({ done: newDone, updated_at: now }).eq('unique_key', task.uniqueKey)
        ]);
      } else if (task.sourceGid === '1939073164') {
        await supabase.from('reels_ve_26').update({ done: newDone, updated_at: now }).eq('code', task.code || task.uniqueKey);
      } else if (task.sourceGid === '0') {
        await supabase.from('reels_cuts_26').update({ done: newDone, updated_at: now }).eq('code', task.code || task.uniqueKey);
      } else {
        const stg = STAGE_CONFIGS.find(s => s.gid === task.sourceGid);
        if (stg) {
          await supabase.from(stg.table).update({ delivered: newDone, uploaded: newDone, updated_at: now }).eq('unique_key', task.uniqueKey);
        }
      }

      setTasks(prev => prev.map(t => {
        if (t.id === task.id || t.uniqueKey === task.uniqueKey) {
          return {
            ...t,
            done: newDone,
            status: newDone ? 'completed' : 'in_progress',
            statusLabel: newDone ? 'تم الإنجاز ✅' : 'قيد العمل ⏳'
          };
        }
        return t;
      }));

      toast.success(newDone ? `✅ رائع! تم إنجاز المهمة وإغلاقها` : `تمت إعادة المهمة كقيد العمل ⏳`);
    } catch (err) {
      console.error('Error toggling done:', err);
      toast.error('حدث خطأ أثناء تحديث حالة المهمة');
    } finally {
      setTogglingDoneId(null);
    }
  };

  // Unique source sheets for filter dropdown
  const sourceSheets = useMemo(() => {
    const set = new Set<string>();
    tasks.filter(t => t.isAssignedToMe || (t.isClaimable && CLAIMABLE_ALLOWED_GIDS.includes(t.sourceGid))).forEach(t => set.add(t.sourceSheet));
    return Array.from(set);
  }, [tasks]);

  // Filtered tasks logic: Strictly shows user tasks for personal tabs, or open tasks from (تجميعات - Ve - Cuts) for available tab
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = task.title.toLowerCase().includes(q);
        const matchesNotes = (task.notes || '').toLowerCase().includes(q);
        const matchesCode = (task.code || '').toLowerCase().includes(q);
        const matchesAssigned = task.assignedTo.toLowerCase().includes(q);
        if (!matchesTitle && !matchesNotes && !matchesCode && !matchesAssigned) return false;
      }

      // 2. Category Filter
      if (categoryFilter === 'my_pending') {
        if (!task.isAssignedToMe || task.done || task.isEdit) return false;
      } else if (categoryFilter === 'my_priority') {
        if (!task.isAssignedToMe || !task.isPriority) return false;
      } else if (categoryFilter === 'my_edits') {
        if (!task.isAssignedToMe || !task.isEdit) return false;
      } else if (categoryFilter === 'my_completed') {
        if (!task.isAssignedToMe || !task.done) return false;
      } else if (categoryFilter === 'my_all') {
        if (!task.isAssignedToMe) return false;
      } else if (categoryFilter === 'available_unassigned') {
        // STRICT: Only Tagme3at (1535230545), Ve (1939073164), and Cuts (0)
        if (!task.isClaimable || !CLAIMABLE_ALLOWED_GIDS.includes(task.sourceGid)) return false;
      }

      // 3. Sheet filter
      if (sheetFilter !== 'all' && task.sourceSheet !== sheetFilter) {
        return false;
      }

      return true;
    });
  }, [tasks, searchQuery, categoryFilter, sheetFilter]);

  const handleJumpToTask = (task: UnifiedTask) => {
    onNavigateToStage(task.sourceGid, task.sourceSheet, task.uniqueKey);
    toast.success(`🚀 تم الانتقال إلى شيت "${task.sourceSheet}"`);
  };

  const isViewingSelf = !selectedUserName || selectedUserName === currentUser?.name || selectedUserName === currentUser?.email;
  const activeDisplayName = isViewingSelf ? (currentUser?.name || 'يا بطل') : selectedUserName;

  const [showPersonalWeeks, setShowPersonalWeeks] = useState(false);
  const [showPreviousMonths, setShowPreviousMonths] = useState(false);
  const [expandedHistoryMonth, setExpandedHistoryMonth] = useState<string | null>(null);
  const [selectedPersonalMonth, setSelectedPersonalMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // ── Personal Period Stats (اليوم · الأسبوع · الشهر + الشهور السابقة + 4 أسابيع) — Strictly for this user only ──
  const personalPeriodStats = useMemo(() => {
    const myTasks = tasks.filter(t => t.isAssignedToMe);
    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();

    // Current week: last 7 days including today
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

    type Bucket = { total: number; ve: number; cuts: number; tagme: number; shooting: number; edits: number };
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

    const mkBucket = (): Bucket => ({ total: 0, ve: 0, cuts: 0, tagme: 0, shooting: 0, edits: 0 });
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

    // Always include current month
    const currentMonth = getOrCreateMonth(todayY, todayM);

    const today = mkBucket();
    const week = mkBucket();

    const addToBucket = (b: Bucket, gid: string, isEditOnly: boolean) => {
      if (isEditOnly) {
        b.edits++;
        return;
      }
      b.total++;
      if (gid === '1939073164') b.ve++;
      else if (gid === '0') b.cuts++;
      else if (gid === '1535230545') b.tagme++;
      else if (gid === '1436746012') b.shooting++;
    };

    myTasks.forEach(t => {
      const det = t.details || {};
      if (det.canceled === true) return;
      const isCompleted = t.done === true || (t.sourceGid === '1436746012' && det.filmed === true);
      if (!isCompleted && !t.isEdit) return;

      const actDate =
        parseTaskDate(det.updated_at) ||
        parseTaskDate(det.filming_date) ||
        parseTaskDate(t.date) ||
        parseTaskDate(t.createdAt);

      if (!actDate) return;

      const actY = actDate.getFullYear();
      const actM = actDate.getMonth();
      const actD = actDate.getDate();

      const isToday = actY === todayY && actM === todayM && actD === todayD;
      const isThisWeek = actDate >= startOfWeek && actDate <= endOfToday;
      const wIdx = actD <= 7 ? 0 : actD <= 14 ? 1 : actD <= 21 ? 2 : 3;
      const monthEntry = getOrCreateMonth(actY, actM);

      if (isCompleted) {
        if (isToday) addToBucket(today, t.sourceGid, false);
        if (isThisWeek) addToBucket(week, t.sourceGid, false);
        addToBucket(monthEntry.summary, t.sourceGid, false);
        addToBucket(monthEntry.weeks[wIdx], t.sourceGid, false);
      }
      if (t.isEdit) {
        if (isToday) addToBucket(today, t.sourceGid, true);
        if (isThisWeek) addToBucket(week, t.sourceGid, true);
        addToBucket(monthEntry.summary, t.sourceGid, true);
        addToBucket(monthEntry.weeks[wIdx], t.sourceGid, true);
      }
    });

    const months = Array.from(monthsMap.values()).sort(
      (a, b) => b.year - a.year || b.monthIndex - a.monthIndex
    );
    const previousMonths = months.filter(m => !m.isCurrentMonth);

    const totalAssigned = myTasks.filter(t => t.details?.canceled !== true).length;
    const totalDoneAll = myTasks.filter(t => t.details?.canceled !== true && t.done).length;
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
  }, [tasks]);

  const activeMonthEntry = useMemo(() => {
    return (
      personalPeriodStats.months.find(m => m.key === selectedPersonalMonth) ||
      personalPeriodStats.currentMonth
    );
  }, [personalPeriodStats, selectedPersonalMonth]);

  return (
    <div className="space-y-6 animate-fadeIn" dir="rtl">
      {/* Top Welcome Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-blue-950/40 border border-purple-500/20 p-6 md:p-8 backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/30">
                <User size={24} />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-black text-white font-tajawal flex items-center gap-2">
                  <span>مرحباً بك، {activeDisplayName}</span>
                  <span className="text-xl">👋</span>
                </h1>
                <p className="text-xs md:text-sm text-purple-200/80 font-medium mt-0.5 flex items-center gap-2 flex-wrap">
                  <span>لوحة المهام الشخصية — متابعة مهامك المسندة والتعديلات واستلام المهام الجديدة من (تجميعات - Ve - Cuts)</span>
                  <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/30 text-[10px] font-mono text-purple-200">
                    محرر: {claimEditorName}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
            {/* Admin / Manager User Switcher */}
            {canSwitchUsers && allUsers.length > 0 && (
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-2xl px-3 py-1.5 shadow-sm">
                <span className="text-xs font-bold text-muted whitespace-nowrap">معاينة مهام:</span>
                <select
                  value={selectedUserName}
                  onChange={(e) => setSelectedUserName(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  <option value={currentUser?.name || ''} className="bg-[#0f172a] text-white">
                    مهامي أنا ({currentUser?.name || 'المستخدم الحالي'})
                  </option>
                  {allUsers.map((u) => (
                    <option key={u.id} value={u.name} className="bg-[#0f172a] text-white">
                      {u.name} ({u.team || u.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Refresh button */}
            <button
              onClick={() => fetchUserTasks(selectedUserName)}
              disabled={loading}
              className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-muted hover:text-white transition-all shadow-sm flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              title="تحديث المهام"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin text-purple-400' : ''} />
              <span className="hidden sm:inline">تحديث</span>
            </button>
          </div>
        </div>
      </div>

      {/* 📊 Personal Achievement Stats Card (اليوم · هذا الأسبوع · هذا الشهر + الشهور السابقة) — Private per user */}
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
              📋 باسمك: {personalPeriodStats.totalAssigned}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 arabic-text font-mono">
              ✅ DONE: {personalPeriodStats.totalDoneAll}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 arabic-text font-mono">
              ⏳ متبقي: {Math.max(0, personalPeriodStats.totalAssigned - personalPeriodStats.totalDoneAll)}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 arabic-text">
              نسبة الإنجاز: {personalPeriodStats.completionRate}%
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
                    {card.data.total}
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
                {card.data.shooting > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/25 font-mono">
                    Shooting: {card.data.shooting}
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
                          {pm.summary.shooting > 0 && (
                            <span className="px-2 py-1 rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
                              Shooting: {pm.summary.shooting}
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

      {/* ⚡ Daily VE Priority Limits Card — Admin & Ziad Emad Only */}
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
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-black arabic-text ${isToday ? 'text-white' : 'text-white/80'}`}>
                          {day.label}
                        </span>
                        <span className="text-[10px] font-mono text-white/45 font-bold">
                          {shortDate}
                        </span>
                      </div>
                      {isToday && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[9px] font-black arabic-text">
                          اليوم
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={value}
                        onChange={(e) => handleVeLimitChange(day.key, e.target.value)}
                        aria-label={`حد الأولوية ليوم ${day.label}`}
                        className={`w-full rounded-xl px-2.5 py-1.5 text-center font-mono font-black text-base focus:outline-none transition-all border ${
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

      {/* Proactive Alert Banners: Edits requested from me OR Waiting tasks available */}
      {stats.myEdits > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => setCategoryFilter('my_edits')}
          className="p-4 rounded-2xl bg-gradient-to-r from-rose-950/70 via-amber-950/40 to-rose-950/70 border border-rose-500/50 shadow-xl shadow-rose-950/40 flex items-center justify-between gap-4 cursor-pointer hover:border-rose-400 transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/40 shrink-0 group-hover:scale-105 transition-transform animate-pulse">
              <Edit3 size={20} />
            </div>
            <div>
              <h4 className="text-sm font-black text-rose-200 flex items-center gap-2">
                <span>تعديلات وملاحظات مطلوبة منك ({stats.myEdits} مهام)! 📝</span>
                <span className="text-[10px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-mono">عاجل</span>
              </h4>
              <p className="text-xs text-rose-300/80 font-medium mt-0.5">
                توجد مهام باسمك تم وضع علامة طلب إيديت عليها — اضغط هنا لعرضها ومراجعة الملاحظات والبدء بالتعديل فوراً.
              </p>
            </div>
          </div>
          <button className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs transition-all shadow-md shrink-0 flex items-center gap-1.5 cursor-pointer">
            <span>عرض التعديلات الآن</span>
            <ExternalLink size={13} />
          </button>
        </motion.div>
      )}

      {/* KPI Metric Cards: Prioritizing User's Revisions, Waiting Tasks, and Active Work */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* 1. اطلب ايديت (Edits / Revisions) - First and prominent */}
        <motion.div
          whileHover={{ y: -3 }}
          onClick={() => setCategoryFilter('my_edits')}
          className={`p-4 rounded-2xl border backdrop-blur-xl transition-all cursor-pointer relative overflow-hidden ${
            categoryFilter === 'my_edits'
              ? 'bg-rose-950/60 border-rose-500/70 shadow-[0_0_25px_rgba(244,63,94,0.3)] ring-2 ring-rose-400/60'
              : stats.myEdits > 0
              ? 'bg-rose-950/20 border-rose-500/30 hover:bg-rose-950/30'
              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-rose-300 flex items-center gap-1">
              <span>اطلب إيديت 📝</span>
              {stats.myEdits > 0 && <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />}
            </span>
            <div className="p-1.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <Edit3 size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-400 font-mono">{stats.myEdits}</div>
          <p className="text-[10px] text-rose-200/70 font-medium mt-1">تعديلات وملاحظات مطلوبة مني</p>
        </motion.div>

        {/* 2. تاسكات الانتظار المتاحة للاستلام (تجميعات • Ve • Cuts فقط) */}
        <motion.div
          whileHover={{ y: -3 }}
          onClick={() => setCategoryFilter('available_unassigned')}
          className={`p-4 rounded-2xl border backdrop-blur-xl transition-all cursor-pointer relative overflow-hidden ${
            categoryFilter === 'available_unassigned'
              ? 'bg-cyan-950/60 border-cyan-500/70 shadow-[0_0_25px_rgba(6,182,212,0.3)] ring-2 ring-cyan-400/60'
              : 'bg-cyan-950/15 border-cyan-500/30 hover:bg-cyan-950/30'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-cyan-300 flex items-center gap-1">
              <span>مهام انتظار 📥</span>
            </span>
            <div className="p-1.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <HandMetal size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-cyan-400 font-mono">{stats.availableUnassigned}</div>
          <p className="text-[10px] text-cyan-200/80 font-medium mt-1 font-bold">لم تُسند لأحد (جاهزة للاستلام) ✋</p>
        </motion.div>

        {/* 3. لسه متعملتش (Pending) */}
        <motion.div
          whileHover={{ y: -3 }}
          onClick={() => setCategoryFilter('my_pending')}
          className={`p-4 rounded-2xl border backdrop-blur-xl transition-all cursor-pointer relative overflow-hidden ${
            categoryFilter === 'my_pending'
              ? 'bg-blue-950/50 border-blue-500/60 shadow-[0_0_25px_rgba(59,130,246,0.25)] ring-2 ring-blue-400/50'
              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-blue-300">قيد العمل ⏳</span>
            <div className="p-1.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Clock size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-blue-400 font-mono">{stats.myPending}</div>
          <p className="text-[10px] text-blue-200/70 font-medium mt-1">مهام مسندة إليك للبدء بها</p>
        </motion.div>

        {/* 4. اولوية (Priority) */}
        <motion.div
          whileHover={{ y: -3 }}
          onClick={() => setCategoryFilter('my_priority')}
          className={`p-4 rounded-2xl border backdrop-blur-xl transition-all cursor-pointer relative overflow-hidden ${
            categoryFilter === 'my_priority'
              ? 'bg-amber-950/50 border-amber-500/60 shadow-[0_0_25px_rgba(245,158,11,0.25)] ring-2 ring-amber-400/50'
              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-amber-300">أولوية ⚡</span>
            <div className="p-1.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Zap size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-400 font-mono">{stats.myPriority}</div>
          <p className="text-[10px] text-amber-200/70 font-medium mt-1">مهام عاجلة مسندة إليك</p>
        </motion.div>

        {/* 5. خلصت (Completed) */}
        <motion.div
          whileHover={{ y: -3 }}
          onClick={() => setCategoryFilter('my_completed')}
          className={`p-4 rounded-2xl border backdrop-blur-xl transition-all cursor-pointer relative overflow-hidden ${
            categoryFilter === 'my_completed'
              ? 'bg-emerald-950/50 border-emerald-500/60 shadow-[0_0_25px_rgba(16,185,129,0.25)] ring-2 ring-emerald-400/50'
              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-emerald-300">خلصت ✅</span>
            <div className="p-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-400 font-mono">{stats.myCompleted}</div>
          <p className="text-[10px] text-emerald-200/70 font-medium mt-1">تم إنجازها وتسليمها</p>
        </motion.div>

        {/* 6. كل مهامي المسندة */}
        <motion.div
          whileHover={{ y: -3 }}
          onClick={() => setCategoryFilter('my_all')}
          className={`p-4 rounded-2xl border backdrop-blur-xl transition-all cursor-pointer relative overflow-hidden ${
            categoryFilter === 'my_all'
              ? 'bg-purple-950/50 border-purple-500/60 shadow-[0_0_25px_rgba(168,85,247,0.25)] ring-2 ring-purple-400/50'
              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-purple-300">إجمالي مهامي 👤</span>
            <div className="p-1.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Briefcase size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-purple-300 font-mono">{stats.myTotal}</div>
          <p className="text-[10px] text-purple-200/70 font-medium mt-1">كافة المهام المرتبطة باسمك</p>
        </motion.div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white/[0.02] border border-white/[0.08] rounded-3xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 backdrop-blur-xl">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-muted" size={16} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في اسم المهمة، الكود، أو الملاحظات..."
            className="w-full bg-[#090d16] border border-white/10 focus:border-purple-500/50 rounded-2xl pr-11 pl-4 py-2 text-xs text-white focus:outline-none transition-all placeholder:text-muted/60 font-medium"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
          {sourceSheets.length > 1 && (
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-2xl px-3 py-1.5 text-xs font-bold text-muted">
              <ListFilter size={14} />
              <span>الشيت:</span>
              <select
                value={sheetFilter}
                onChange={(e) => setSheetFilter(e.target.value)}
                className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-[#0f172a] text-white">جميع الشيتات</option>
                {sourceSheets.map((s) => (
                  <option key={s} value={s} className="bg-[#0f172a] text-white">{s}</option>
                ))}
              </select>
            </div>
          )}

          {/* Tabs Navigation: Focused on Personal Revisions & Real Unassigned Waiting Tasks */}
          <div className="flex items-center gap-1 bg-[#090d16] p-1 rounded-2xl border border-white/10 flex-wrap">
            {[
              { id: 'my_edits', label: '📝 اطلب إيديت (تعديلاتي)', count: stats.myEdits, isEditTab: true },
              { id: 'available_unassigned', label: '📥 مهام انتظار (متاحة للاستلام)', count: stats.availableUnassigned, isClaimTab: true },
              { id: 'my_pending', label: '⏳ قيد العمل', count: stats.myPending },
              { id: 'my_priority', label: '⚡ أولوية', count: stats.myPriority },
              { id: 'my_completed', label: '✅ خلصت', count: stats.myCompleted },
              { id: 'my_all', label: '👤 كل مهامي', count: stats.myTotal },
              ...(canSwitchUsers ? [{ id: 'all_system', label: '📁 سجل النظام الشامل', count: stats.totalSystem }] : []),
            ].map((st) => (
              <button
                key={st.id}
                onClick={() => setCategoryFilter(st.id as CategoryFilter)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  categoryFilter === st.id
                    ? (st as any).isEditTab
                      ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/30 ring-1 ring-rose-400'
                      : (st as any).isClaimTab
                      ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-lg shadow-cyan-500/30 ring-1 ring-cyan-400'
                      : 'bg-purple-600 text-white shadow-md'
                    : (st as any).isEditTab && st.count > 0
                    ? 'text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 animate-pulse'
                    : (st as any).isClaimTab
                    ? 'text-cyan-300 hover:text-white hover:bg-cyan-500/10'
                    : 'text-muted hover:text-white'
                }`}
              >
                <span>{st.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                  categoryFilter === st.id 
                    ? 'bg-white/25 text-white' 
                    : (st as any).isEditTab && st.count > 0
                    ? 'bg-rose-500 text-white'
                    : (st as any).isClaimTab && st.count > 0
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-white/5 text-muted'
                }`}>
                  {st.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Task List Container */}
      <div className="bg-white/[0.02] border border-white/[0.06] rounded-3xl overflow-hidden backdrop-blur-xl shadow-2xl">
        <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-purple-400" />
            <h3 className="text-sm font-black text-white">
              {categoryFilter === 'my_edits' && `تعديلات وملاحظات مطلوبة من (${activeDisplayName}) 📝`}
              {categoryFilter === 'available_unassigned' && 'تاسكات الانتظار المتاحة للاستلام (لم تؤخذ بعد من تجميعات • Ve • Cuts) 📥'}
              {categoryFilter === 'my_pending' && `مهام (${activeDisplayName}) قيد العمل ⏳`}
              {categoryFilter === 'my_priority' && `مهام (${activeDisplayName}) ذات الأولوية العاجلة ⚡`}
              {categoryFilter === 'my_completed' && `مهام (${activeDisplayName}) التي تم إنجازها وتسليمها ✅`}
              {categoryFilter === 'my_all' && `كافة المهام المرتبطة باسم (${activeDisplayName}) 👤`}
              {categoryFilter === 'all_system' && 'سجل وأرشيف مهام النظام الشامل (للمدراء فقط) 📁'}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-mono text-purple-300 font-bold">
              {filteredTasks.length} مهمة
            </span>
          </div>

          {categoryFilter === 'available_unassigned' && (
            <div className="text-xs text-cyan-300/80 font-bold hidden sm:flex items-center gap-1.5">
              <Sparkles size={14} className="text-cyan-400" />
              <span>مهام مفتوحة من (تجميعات - Ve - Cuts) — اضغط "استلام المهمة ✋" لإسنادها إليك فوراً</span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-24 text-center">
            <div className="w-12 h-12 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin mx-auto shadow-lg shadow-purple-500/20" />
            <p className="mt-4 text-xs font-bold text-purple-300 animate-pulse">جاري جلب المهام المرتبطة باسمك والمهام المتاحة...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="py-24 text-center text-muted flex flex-col items-center justify-center gap-3">
            <CheckCircle2 size={42} className="opacity-20 text-emerald-400" />
            <div className="text-base font-bold text-white">
              {categoryFilter === 'my_pending' && `لا توجد مهام قيد العمل مسندة باسم (${activeDisplayName}) حالياً 🎉`}
              {categoryFilter === 'my_edits' && 'ممتاز! لا توجد تعديلات أو ملاحظات مفتوحة على مهامك 🎉'}
              {categoryFilter === 'my_priority' && 'لا توجد مهام أولوية مسندة إليك حالياً.'}
              {categoryFilter === 'my_completed' && 'لم يتم تسجيل مهام منجزة بعد.'}
              {categoryFilter === 'available_unassigned' && 'لا توجد مهام متاحة للاستلام حالياً في شيتات (تجميعات - Ve - Cuts).'}
              {categoryFilter === 'my_all' && `لا توجد مهام مسجلة باسم (${activeDisplayName}) في النظام.`}
              {categoryFilter === 'all_system' && 'لا توجد مهام مسجلة في النظام.'}
            </div>
            <p className="text-xs text-muted/70 max-w-md leading-relaxed">
              {categoryFilter === 'my_pending' && (
                <span>
                  كل أعمالك منجزة أو لم يتم إسناد مهام جديدة بعد.
                  {stats.availableUnassigned > 0 && (
                    <span>
                      {' '}يمكنك تصفح كارت{' '}
                      <button 
                        onClick={() => setCategoryFilter('available_unassigned')}
                        className="text-cyan-400 underline font-bold hover:text-cyan-300 cursor-pointer"
                      >
                        المهام المتاحة للاستلام ({stats.availableUnassigned})
                      </button>
                      {' '}لاستلام مهام والبدء فيها!
                    </span>
                  )}
                </span>
              )}
            </p>
            {categoryFilter === 'my_pending' && stats.availableUnassigned > 0 && (
              <button
                onClick={() => setCategoryFilter('available_unassigned')}
                className="mt-3 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 flex items-center gap-2 cursor-pointer transition-all"
              >
                <HandMetal size={15} />
                <span>استعراض المهام المتاحة (تجميعات • Ve • Cuts) ({stats.availableUnassigned})</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {filteredTasks.map((task, idx) => (
              <motion.div
                key={task.id || idx}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.02, 0.3) }}
                className={`p-5 hover:bg-white/[0.02] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 group ${
                  task.isPriority 
                    ? 'bg-amber-500/[0.03]' 
                    : task.isEdit 
                    ? 'bg-rose-500/[0.03]' 
                    : task.isClaimable 
                    ? 'bg-cyan-500/[0.02]' 
                    : ''
                }`}
              >
                {/* Right: Task Details & Badges */}
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Source Sheet */}
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-[11px] font-bold text-purple-300 flex items-center gap-1">
                      <Layers size={12} />
                      <span>{task.sourceSheet}</span>
                    </span>

                    {/* Branch badge if present */}
                    {task.branch && (
                      (() => {
                        const bUpper = String(task.branch).toUpperCase();
                        const isAlex = bUpper.includes('ALEX') || bUpper.includes('اسكندر') || bUpper.includes('إسكندر');
                        const isCairo = bUpper.includes('CAIRO') || bUpper.includes('قاهر');
                        const isDesouk = bUpper.includes('DESOUK') || bUpper.includes('دسوق') || bUpper.includes('دسور');
                        return (
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1.5 transition-all shadow-sm ${
                            isAlex
                              ? 'bg-blue-500/15 border-blue-500/40 text-blue-300 shadow-[0_0_8px_rgba(59,130,246,0.15)]'
                              : isCairo
                              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 shadow-[0_0_8px_rgba(244,63,94,0.15)]'
                              : isDesouk
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.15)]'
                              : 'bg-white/5 border-white/10 text-white/70'
                          }`}>
                            <span className={`w-2 h-2 rounded-full shrink-0 ${
                              isAlex ? 'bg-blue-400 shadow-[0_0_6px_#3b82f6]' :
                              isCairo ? 'bg-rose-500 shadow-[0_0_6px_#f43f5e]' :
                              isDesouk ? 'bg-emerald-500 shadow-[0_0_6px_#10b981]' :
                              'bg-white/40'
                            }`} />
                            <span>{task.branch}</span>
                          </span>
                        );
                      })()
                    )}

                    {/* Assigned user badge */}
                    {task.isAssignedToMe ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/40 shadow-sm flex items-center gap-1">
                        <User size={11} />
                        <span>مسندة إليك ({task.assignedTo}) 👤</span>
                      </span>
                    ) : task.isClaimable ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm flex items-center gap-1 animate-pulse">
                        <HandMetal size={11} />
                        <span>متاحة للاستلام 📥</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-muted border border-white/10">
                        {task.assignedTo || 'غير مسند'}
                      </span>
                    )}

                    {/* Priority badge */}
                    {task.isPriority && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 shadow-[0_0_12px_rgba(245,158,11,0.25)]">
                        <Zap size={11} />
                        <span>أولوية ⚡</span>
                      </span>
                    )}

                    {/* Needs Edit badge */}
                    {task.isEdit && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1 shadow-[0_0_12px_rgba(244,63,94,0.25)]">
                        <Edit3 size={11} />
                        <span>اطلب إيديت 📝</span>
                      </span>
                    )}

                    {/* Status badge */}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        task.done
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : task.isEdit
                          ? 'bg-rose-500/10 text-rose-300 border-rose-500/40'
                          : task.isClaimable
                          ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
                          : 'bg-blue-500/10 text-blue-300 border-blue-500/30'
                      }`}
                    >
                      {task.statusLabel}
                    </span>

                    {task.date && (
                      <span className="text-[11px] font-mono text-muted/80">
                        📅 {task.date}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-black text-white group-hover:text-purple-300 transition-colors truncate" title={task.title}>
                      {task.title}
                    </h4>
                    {task.code && task.code !== task.title && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-muted border border-white/10 shrink-0">
                        {task.code}
                      </span>
                    )}
                  </div>

                  {/* Highlighted Notes / Edits Box */}
                  {task.notes && (
                    <div className="p-3 rounded-2xl bg-amber-500/[0.06] border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2 max-w-2xl leading-relaxed">
                      <AlertCircle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <span className="font-bold text-amber-300">ملاحظات وتفاصيل: </span>
                        <span>{task.notes}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Left: Action Buttons */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-center flex-wrap">
                  {/* Claim Button (For available tasks in Tagme3at, Ve, Cuts) */}
                  {task.isClaimable && (
                    <button
                      onClick={() => handleClaimTask(task)}
                      disabled={claimingId === task.id}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-black shadow-lg shadow-cyan-500/25 border border-cyan-400/40 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                    >
                      {claimingId === task.id ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <HandMetal size={14} />
                      )}
                      <span>استلام المهمة ✋</span>
                    </button>
                  )}

                  {/* Quick Toggle Done Button (For assigned tasks) */}
                  {task.isAssignedToMe && (
                    <button
                      onClick={() => handleToggleDone(task)}
                      disabled={togglingDoneId === task.id}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        task.done
                          ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : 'bg-white/5 hover:bg-emerald-600 hover:text-white border-white/10 text-muted'
                      }`}
                      title={task.done ? 'إلغاء وضع الإنجاز' : 'تحديد كمنجز'}
                    >
                      {togglingDoneId === task.id ? (
                        <RefreshCw size={13} className="animate-spin" />
                      ) : task.done ? (
                        <CheckCheck size={14} className="text-emerald-400" />
                      ) : (
                        <Check size={14} />
                      )}
                      <span>{task.done ? 'منجز ✅' : 'تم الإنجاز'}</span>
                    </button>
                  )}

                  {/* External Link (Drive / YouTube) */}
                  {task.link && (
                    <a
                      href={task.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-muted hover:text-white text-xs transition-all shadow-sm"
                      title="فتح رابط العمل"
                    >
                      <Play size={13} />
                    </a>
                  )}

                  {/* Jump to row in sheet */}
                  <button
                    onClick={() => handleJumpToTask(task)}
                    className="px-3.5 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600 border border-purple-500/40 hover:border-purple-500 text-purple-300 hover:text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md group/btn cursor-pointer"
                  >
                    <span>الانتقال للصف</span>
                    <ExternalLink size={13} className="group-hover/btn:translate-x-[-2px] transition-transform" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
