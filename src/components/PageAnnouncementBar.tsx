import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Megaphone,
  AlertTriangle,
  Info,
  CheckCircle2,
  Edit3,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
  RefreshCw,
  Palette
} from 'lucide-react';
import type { PageAnnouncement } from '../lib/announcements';
import {
  getPageAnnouncement,
  savePageAnnouncement,
  deletePageAnnouncement
} from '../lib/announcements';
import type { Role } from '../lib/supabase';
import { toast } from '../lib/toast';

const MULTI_PREFIX = '__MULTI_ANN_V1__:';

type ColorKey = 'info' | 'warning' | 'alert' | 'success' | 'purple' | 'pink' | 'cyan' | 'custom';

interface MultiAnnouncementItem {
  id: string;
  title?: string;
  message: string;
  colorKey: ColorKey;
  customHex?: string;
  updated_by?: string;
  updated_at?: string;
}

interface PageAnnouncementBarProps {
  pageKey: string;
  pageLabel: string;
  userRole?: Role | null;
  userName?: string;
  allowMultiple?: boolean;
}

const COLOR_PRESETS: Record<
  Exclude<ColorKey, 'custom'>,
  {
    label: string;
    badgeText: string;
    bg: string;
    badge: string;
    glow: string;
    titleColor: string;
    btnStyle: string;
    hex: string;
  }
> = {
  info: {
    label: 'أزرق 🔵',
    badgeText: 'تعليمات عامة',
    bg: 'bg-gradient-to-r from-blue-950/45 via-indigo-950/35 to-slate-950/45 border-blue-500/35 text-blue-200',
    badge: 'bg-blue-500/20 text-blue-300 border-blue-500/35',
    glow: 'shadow-[0_0_25px_rgba(59,130,246,0.16)]',
    titleColor: 'text-blue-300',
    btnStyle: 'border-blue-500 text-blue-300 bg-blue-500/15',
    hex: '#3b82f6',
  },
  warning: {
    label: 'أصفر 🟡',
    badgeText: 'تنبيه هام',
    bg: 'bg-gradient-to-r from-amber-950/45 via-yellow-950/35 to-orange-950/45 border-amber-500/35 text-amber-200',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
    glow: 'shadow-[0_0_25px_rgba(245,158,11,0.16)]',
    titleColor: 'text-amber-300',
    btnStyle: 'border-amber-500 text-amber-300 bg-amber-500/15',
    hex: '#f59e0b',
  },
  alert: {
    label: 'أحمر 🔴',
    badgeText: 'عاجل وهام',
    bg: 'bg-gradient-to-r from-rose-950/45 via-red-950/35 to-pink-950/45 border-rose-500/35 text-rose-200',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
    glow: 'shadow-[0_0_25px_rgba(244,63,94,0.2)]',
    titleColor: 'text-rose-300',
    btnStyle: 'border-rose-500 text-rose-300 bg-rose-500/15',
    hex: '#f43f5e',
  },
  success: {
    label: 'أخضر 🟢',
    badgeText: 'إنجاز وخطة',
    bg: 'bg-gradient-to-r from-emerald-950/45 via-teal-950/35 to-cyan-950/45 border-emerald-500/35 text-emerald-200',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
    glow: 'shadow-[0_0_25px_rgba(16,185,129,0.16)]',
    titleColor: 'text-emerald-300',
    btnStyle: 'border-emerald-500 text-emerald-300 bg-emerald-500/15',
    hex: '#10b981',
  },
  purple: {
    label: 'بنفسجي 🟣',
    badgeText: 'مراجعات',
    bg: 'bg-gradient-to-r from-violet-950/55 via-purple-950/40 to-indigo-950/50 border-violet-500/45 text-violet-200',
    badge: 'bg-violet-500/25 text-violet-200 border-violet-400/40',
    glow: 'shadow-[0_0_28px_rgba(139,92,246,0.22)]',
    titleColor: 'text-violet-300',
    btnStyle: 'border-violet-500 text-violet-300 bg-violet-500/15',
    hex: '#8b5cf6',
  },
  pink: {
    label: 'وردي 🩷',
    badgeText: 'ملاحظة خاصة',
    bg: 'bg-gradient-to-r from-fuchsia-950/45 via-pink-950/35 to-rose-950/45 border-fuchsia-500/40 text-fuchsia-200',
    badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/35',
    glow: 'shadow-[0_0_25px_rgba(217,70,239,0.2)]',
    titleColor: 'text-fuchsia-300',
    btnStyle: 'border-fuchsia-500 text-fuchsia-300 bg-fuchsia-500/15',
    hex: '#d946ef',
  },
  cyan: {
    label: 'سماوي 🩵',
    badgeText: 'تحديث',
    bg: 'bg-gradient-to-r from-cyan-950/45 via-sky-950/35 to-blue-950/45 border-cyan-500/40 text-cyan-200',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/35',
    glow: 'shadow-[0_0_25px_rgba(6,182,212,0.18)]',
    titleColor: 'text-cyan-300',
    btnStyle: 'border-cyan-500 text-cyan-300 bg-cyan-500/15',
    hex: '#06b6d4',
  },
};

function parseAnnouncements(data: PageAnnouncement | null): MultiAnnouncementItem[] {
  if (!data || !data.message) return [];
  const raw = String(data.message).trim();
  if (raw.startsWith(MULTI_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(MULTI_PREFIX.length));
      if (Array.isArray(parsed)) {
        return parsed.filter((x: any) => x && String(x.message || '').trim());
      }
    } catch {}
  }
  return [
    {
      id: 'legacy-1',
      message: raw,
      colorKey: (data.type as ColorKey) || 'info',
      updated_by: data.updated_by,
      updated_at: data.updated_at,
    },
  ];
}

function getIconForColor(colorKey: ColorKey, customHex?: string) {
  if (colorKey === 'alert') return <Megaphone className="text-rose-400 animate-bounce" size={19} />;
  if (colorKey === 'warning') return <AlertTriangle className="text-amber-400" size={19} />;
  if (colorKey === 'success') return <CheckCircle2 className="text-emerald-400" size={19} />;
  if (colorKey === 'purple') return <Sparkles className="text-violet-400" size={19} />;
  if (colorKey === 'pink') return <Megaphone className="text-fuchsia-400" size={19} />;
  if (colorKey === 'cyan') return <Info className="text-cyan-400" size={19} />;
  if (colorKey === 'custom') return <Megaphone style={{ color: customHex || '#8b5cf6' }} size={19} />;
  return <Info className="text-blue-400" size={19} />;
}

export const PageAnnouncementBar: React.FC<PageAnnouncementBarProps> = ({
  pageKey,
  pageLabel,
  userRole,
  userName = 'المانجر',
  allowMultiple = false,
}) => {
  const [announcement, setAnnouncement] = useState<PageAnnouncement | null>(null);
  const [items, setItems] = useState<MultiAnnouncementItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`announcement_collapsed_${pageKey}`) === 'true';
    } catch {
      return false;
    }
  });

  // Modal form state
  const [formTitle, setFormTitle] = useState<string>('');
  const [formMessage, setFormMessage] = useState<string>('');
  const [formColorKey, setFormColorKey] = useState<ColorKey>('purple');
  const [formCustomHex, setFormCustomHex] = useState<string>('#8b5cf6');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const canManage = userRole === 'admin' || userRole === 'manager';
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const loadAnnouncement = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const data = await getPageAnnouncement(pageKey);
      setAnnouncement(data);
      const parsed = parseAnnouncements(data);
      setItems(parsed);
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [pageKey]);

  useEffect(() => {
    loadAnnouncement();
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAnnouncement(true);
      }
    }, 15 * 60 * 1000);
    return () => clearInterval(intervalId);
  }, [loadAnnouncement]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await loadAnnouncement(false);
    setIsRefreshing(false);
    toast.success('تم تحديث التوجيهات والتنبيهات بنجاح');
  };

  const handleOpenAdd = () => {
    setEditingItemId(null);
    setFormTitle('');
    setFormMessage('');
    setFormColorKey(allowMultiple ? 'purple' : 'info');
    setFormCustomHex('#8b5cf6');
    setIsEditing(true);
  };

  const handleOpenEditItem = (item: MultiAnnouncementItem) => {
    setEditingItemId(item.id);
    setFormTitle(item.title || '');
    setFormMessage(item.message || '');
    setFormColorKey(item.colorKey || 'info');
    setFormCustomHex(item.customHex || '#8b5cf6');
    setIsEditing(true);
  };

  const persistList = async (nextItems: MultiAnnouncementItem[]) => {
    if (nextItems.length === 0) {
      const ok = await deletePageAnnouncement(pageKey);
      if (ok) {
        setAnnouncement(null);
        setItems([]);
      }
      return ok;
    }

    const baseType: 'info' | 'warning' | 'alert' | 'success' =
      nextItems[0].colorKey === 'alert' ||
      nextItems[0].colorKey === 'warning' ||
      nextItems[0].colorKey === 'success' ||
      nextItems[0].colorKey === 'info'
        ? nextItems[0].colorKey
        : 'info';

    const serializedMessage =
      allowMultiple || nextItems.length > 1 || nextItems[0].colorKey === 'purple' || nextItems[0].colorKey === 'pink' || nextItems[0].colorKey === 'cyan' || nextItems[0].colorKey === 'custom' || nextItems[0].title
        ? `${MULTI_PREFIX}${JSON.stringify(nextItems)}`
        : nextItems[0].message;

    const payload: PageAnnouncement = {
      page_key: pageKey,
      page_label: pageLabel,
      message: serializedMessage,
      type: baseType,
      is_active: true,
    };

    const res = await savePageAnnouncement(payload, userName);
    if (res.success) {
      setAnnouncement({
        ...payload,
        updated_by: userName,
        updated_at: new Date().toISOString(),
      });
      setItems(nextItems);
      return true;
    }
    toast.error(res.error || 'حدث خطأ أثناء حفظ التنبيه');
    return false;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMessage.trim()) {
      toast.error('يرجى كتابة نص الإعلان أو التنبيه أولاً');
      return;
    }

    setIsSaving(true);
    const nowIso = new Date().toISOString();
    let nextItems: MultiAnnouncementItem[];

    if (!allowMultiple) {
      nextItems = [
        {
          id: editingItemId || `ann-${Date.now()}`,
          title: formTitle.trim() || undefined,
          message: formMessage.trim(),
          colorKey: formColorKey,
          customHex: formColorKey === 'custom' ? formCustomHex : undefined,
          updated_by: userName,
          updated_at: nowIso,
        },
      ];
    } else if (editingItemId) {
      nextItems = items.map((it) =>
        it.id === editingItemId
          ? {
              ...it,
              title: formTitle.trim() || undefined,
              message: formMessage.trim(),
              colorKey: formColorKey,
              customHex: formColorKey === 'custom' ? formCustomHex : undefined,
              updated_by: userName,
              updated_at: nowIso,
            }
          : it
      );
    } else {
      const created: MultiAnnouncementItem = {
        id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: formTitle.trim() || undefined,
        message: formMessage.trim(),
        colorKey: formColorKey,
        customHex: formColorKey === 'custom' ? formCustomHex : undefined,
        updated_by: userName,
        updated_at: nowIso,
      };
      nextItems = [created, ...items];
    }

    const ok = await persistList(nextItems);
    setIsSaving(false);

    if (ok) {
      setIsEditing(false);
      setIsCollapsed(false);
      toast.success(editingItemId ? '✅ تم تحديث الإعلان بنجاح!' : `📢 تم نشر الإعلان لصفحة "${pageLabel}" بنجاح!`);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الإعلان؟')) return;
    const nextItems = items.filter((it) => it.id !== id);
    const ok = await persistList(nextItems);
    if (ok) {
      toast.success('🗑️ تم حذف الإعلان بنجاح');
    }
  };

  const toggleCollapseSingle = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    try {
      localStorage.setItem(`announcement_collapsed_${pageKey}`, String(next));
    } catch {}
  };

  const toggleCollapseItem = (id: string) => {
    setCollapsedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) return null;

  // Empty state
  if (items.length === 0) {
    if (!canManage) return null;
    return (
      <div className="mb-6 flex items-center gap-2" dir="rtl">
        <button
          onClick={handleOpenAdd}
          className="flex-1 py-2.5 px-4 rounded-2xl bg-white/[0.02] hover:bg-purple-500/[0.06] border border-dashed border-white/10 hover:border-purple-500/40 flex items-center justify-between text-xs text-muted hover:text-purple-300 transition-all group cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Megaphone size={16} className="text-muted group-hover:text-purple-400 transition-colors" />
            <span>
              إضافة إعلان أو توجيهات إدارية لصفحة <strong className="text-white font-bold">{pageLabel}</strong> (يظهر للفريق بالأعلى)
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-bold text-purple-400 group-hover:translate-x-[-2px] transition-transform">
            <Plus size={14} />
            <span>{allowMultiple ? 'إضافة إعلان' : 'كتابة تنبيه'}</span>
          </div>
        </button>
        <button
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          className="p-2.5 rounded-2xl bg-white/[0.02] hover:bg-white/10 border border-white/10 text-muted hover:text-white transition-all shrink-0 cursor-pointer"
          title="تحديث التنبيهات يدوياً"
        >
          <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-purple-400' : ''} />
        </button>
        {isEditing && renderEditModal()}
      </div>
    );
  }

  return (
    <div className="mb-6 space-y-3" dir="rtl">
      {items.map((item, idx) => {
        const isCustom = item.colorKey === 'custom';
        const preset = !isCustom ? COLOR_PRESETS[item.colorKey] || COLOR_PRESETS.info : null;
        const customHex = item.customHex || '#8b5cf6';
        const itemCollapsed = allowMultiple ? !!collapsedMap[item.id] : isCollapsed;

        const customContainerStyle = isCustom
          ? {
              background: `linear-gradient(135deg, ${customHex}30 0%, rgba(15,23,42,0.82) 100%)`,
              borderColor: `${customHex}75`,
              boxShadow: `0 0 26px ${customHex}33`,
            }
          : undefined;

        return (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            style={customContainerStyle}
            className={`relative overflow-hidden rounded-2xl border backdrop-blur-xl transition-all ${
              preset ? `${preset.bg} ${preset.glow}` : 'text-white'
            }`}
          >
            {/* Header Bar */}
            <div className="px-5 py-3 flex items-center justify-between gap-3 border-b border-white/[0.05]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-1.5 rounded-xl bg-white/5 border border-white/10 shadow-sm shrink-0">
                  {getIconForColor(item.colorKey, item.customHex)}
                </div>
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span
                    style={isCustom ? { color: customHex } : undefined}
                    className={`text-xs font-black tracking-wide ${preset ? preset.titleColor : ''} flex items-center gap-1.5`}
                  >
                    <Sparkles size={13} />
                    <span>{item.title ? item.title : `توجيهات إدارية — ${pageLabel}`}</span>
                  </span>
                  <span
                    style={
                      isCustom
                        ? { backgroundColor: `${customHex}28`, borderColor: `${customHex}66`, color: '#ffffff' }
                        : undefined
                    }
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${preset ? preset.badge : ''}`}
                  >
                    {preset ? preset.badgeText : 'لون مخصص'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canManage && (
                  <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
                    {allowMultiple && idx === 0 && (
                      <button
                        onClick={handleOpenAdd}
                        className="px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/40 text-violet-200 hover:text-white transition-all text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        title="إضافة إعلان جديد آخر"
                      >
                        <Plus size={13} />
                        <span>إعلان جديد</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenEditItem(item)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-muted hover:text-white transition-all text-xs flex items-center gap-1 cursor-pointer"
                      title="تعديل نص ولون الإعلان"
                    >
                      <Edit3 size={13} />
                      <span className="hidden sm:inline text-[11px] font-bold">تعديل</span>
                    </button>
                    <button
                      onClick={() => handleDeleteItem(item.id)}
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 hover:border-rose-500/30 text-rose-400 transition-all text-xs flex items-center gap-1 cursor-pointer"
                      title="حذف الإعلان"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}

                {idx === 0 && (
                  <button
                    onClick={handleManualRefresh}
                    disabled={isRefreshing}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-muted hover:text-white transition-colors cursor-pointer"
                    title="تحديث التنبيهات يدوياً"
                  >
                    <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-purple-400' : ''} />
                  </button>
                )}

                <button
                  onClick={() => (allowMultiple ? toggleCollapseItem(item.id) : toggleCollapseSingle())}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-muted hover:text-white transition-colors cursor-pointer"
                  title={itemCollapsed ? 'عرض التنبيه كاملاً' : 'طي التنبيه'}
                >
                  {itemCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
                </button>
              </div>
            </div>

            {/* Content */}
            <AnimatePresence>
              {!itemCollapsed && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="px-6 py-4"
                >
                  <div className="text-sm font-medium text-white/95 leading-relaxed whitespace-pre-wrap select-text">
                    {item.message}
                  </div>

                  <div className="mt-3 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] text-muted/70 flex-wrap gap-2">
                    <span>
                      ✍️ كتبه: <strong className="text-white/80 font-bold">{item.updated_by || announcement?.updated_by || 'المانجر'}</strong>
                    </span>
                    {(item.updated_at || announcement?.updated_at) && (
                      <span className="font-mono text-[10px]">
                        ⏱️ آخر تحديث:{' '}
                        {new Date(item.updated_at || announcement?.updated_at || '').toLocaleDateString('ar-EG', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}

      {isEditing && renderEditModal()}
    </div>
  );

  function renderEditModal() {
    const colorOptions: Array<{ id: ColorKey; label: string; btnStyle: string }> = [
      { id: 'purple', label: 'بنفسجي 🟣', btnStyle: COLOR_PRESETS.purple.btnStyle },
      { id: 'alert', label: 'أحمر 🔴', btnStyle: COLOR_PRESETS.alert.btnStyle },
      { id: 'warning', label: 'أصفر 🟡', btnStyle: COLOR_PRESETS.warning.btnStyle },
      { id: 'info', label: 'أزرق 🔵', btnStyle: COLOR_PRESETS.info.btnStyle },
      { id: 'success', label: 'أخضر 🟢', btnStyle: COLOR_PRESETS.success.btnStyle },
      { id: 'pink', label: 'وردي 🩷', btnStyle: COLOR_PRESETS.pink.btnStyle },
      { id: 'cyan', label: 'سماوي 🩵', btnStyle: COLOR_PRESETS.cyan.btnStyle },
      { id: 'custom', label: 'لون مخصص 🎨', btnStyle: 'border-white/40 text-white bg-white/10' },
    ];

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn" dir="rtl">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-[#0f172a] border border-white/15 rounded-3xl p-6 md:p-8 max-w-xl w-full shadow-2xl relative text-white space-y-5"
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
                <Megaphone size={20} />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">
                  {editingItemId ? `تعديل إعلان — ${pageLabel}` : `إضافة إعلان جديد — ${pageLabel}`}
                </h3>
                <p className="text-xs text-muted">
                  {allowMultiple ? 'يمكنك إضافة أكثر من إعلان وتخصيص لون كل إعلان بشكل مستقل' : 'سيظهر هذا التنبيه لجميع أعضاء الفريق في هذه الصفحة فوراً'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsEditing(false)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-muted hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {/* Optional title in multi mode */}
            {allowMultiple && (
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5">عنوان الإعلان (اختياري):</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={`مثال: تعليمات المونتاج / موعد تسليم المراجعات...`}
                  className="w-full bg-[#090d16] border border-white/15 focus:border-purple-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30 transition-all"
                />
              </div>
            )}

            {/* Color selector */}
            <div>
              <label className="block text-xs font-bold text-muted mb-2">لون الإعلان:</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {colorOptions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFormColorKey(c.id)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      formColorKey === c.id
                        ? `${c.btnStyle} shadow-lg ring-1 ring-white/25 scale-[1.02]`
                        : 'border-white/10 bg-white/5 text-muted hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {formColorKey === 'custom' && (
                <div className="mt-3 flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <Palette size={16} className="text-purple-300 shrink-0" />
                  <span className="text-xs font-bold text-slate-300">اختر اللون المخصص:</span>
                  <input
                    type="color"
                    value={formCustomHex}
                    onChange={(e) => setFormCustomHex(e.target.value)}
                    className="w-10 h-8 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-400">{formCustomHex}</span>
                </div>
              )}
            </div>

            {/* Message input */}
            <div>
              <label className="block text-xs font-bold text-muted mb-2">نص الإعلان أو التوجيهات:</label>
              <textarea
                value={formMessage}
                onChange={(e) => setFormMessage(e.target.value)}
                placeholder="اكتب التنبيه أو التوجيهات لأعضاء الفريق في هذه الصفحة (يدعم السطور المتعددة والإيموجي)..."
                rows={4}
                className="w-full bg-[#090d16] border border-white/15 focus:border-purple-500 rounded-2xl p-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30 transition-all resize-none leading-relaxed"
                autoFocus
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-muted hover:text-white text-xs font-bold transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black shadow-lg shadow-purple-500/25 transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {isSaving ? 'جاري الحفظ...' : editingItemId ? 'حفظ التعديلات ✅' : 'نشر الإعلان الآن 🚀'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }
};
