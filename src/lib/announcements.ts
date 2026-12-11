import { supabase } from './supabase';

export interface PageAnnouncement {
  id?: string;
  page_key: string;
  page_label?: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  is_active: boolean;
  updated_by?: string;
  updated_at?: string;
  created_at?: string;
}

const DASHBOARD_DATA_KEY = 'page_announcements';

/**
 * Fetch announcement for a specific page key.
 * Tries the dedicated 'page_announcements' table first; if not present, falls back to 'dashboard_data'.
 */
export async function getPageAnnouncement(pageKey: string): Promise<PageAnnouncement | null> {
  if (!pageKey) return null;

  try {
    // 1. Try dedicated table 'page_announcements'
    const { data, error } = await supabase
      .from('page_announcements')
      .select('*')
      .eq('page_key', pageKey)
      .eq('is_active', true)
      .maybeSingle();

    if (!error && data) {
      return data as PageAnnouncement;
    }
  } catch {
    // Fallback to dashboard_data
  }

  try {
    // 2. Fallback to 'dashboard_data' table
    const { data: dbData } = await supabase
      .from('dashboard_data')
      .select('*')
      .eq('key', DASHBOARD_DATA_KEY)
      .eq('field', pageKey)
      .maybeSingle();

    if (dbData && dbData.value) {
      const parsed = typeof dbData.value === 'string' ? JSON.parse(dbData.value) : dbData.value;
      if (parsed && parsed.is_active !== false) {
        return parsed as PageAnnouncement;
      }
    }
  } catch (err) {
    console.warn('Error reading page announcement fallback:', err);
  }

  // 3. Check local storage cache
  try {
    const local = localStorage.getItem(`announcement_${pageKey}`);
    if (local) {
      const parsed = JSON.parse(local);
      if (parsed && parsed.is_active !== false) return parsed;
    }
  } catch {}

  return null;
}

/**
 * Save or update announcement for a page.
 */
export async function savePageAnnouncement(
  announcement: PageAnnouncement,
  userName: string
): Promise<{ success: boolean; error?: string }> {
  const payload: PageAnnouncement = {
    ...announcement,
    updated_by: userName || 'المانجر',
    updated_at: new Date().toISOString(),
    is_active: true
  };

  // Cache locally
  try {
    localStorage.setItem(`announcement_${announcement.page_key}`, JSON.stringify(payload));
  } catch {}

  let saved = false;

  // 1. Try dedicated table
  try {
    const { error } = await supabase
      .from('page_announcements')
      .upsert([payload], { onConflict: 'page_key' });

    if (!error) saved = true;
  } catch {
    // Dedicated table might not exist yet
  }

  // 2. Always persist to dashboard_data as well to guarantee universal persistence
  try {
    await supabase.from('dashboard_data').upsert([
      {
        key: DASHBOARD_DATA_KEY,
        field: announcement.page_key,
        value: JSON.stringify(payload),
        updated_by: userName,
        updated_at: new Date().toISOString()
      }
    ], { onConflict: 'key,field' });
    saved = true;
  } catch (err: any) {
    console.error('Error saving to dashboard_data fallback:', err);
    if (!saved) return { success: false, error: err?.message || 'فشل في حفظ التنبيه' };
  }

  return { success: true };
}

/**
 * Delete (or deactivate) an announcement for a page.
 */
export async function deletePageAnnouncement(pageKey: string): Promise<boolean> {
  // Clear local cache
  try {
    localStorage.removeItem(`announcement_${pageKey}`);
  } catch {}

  // 1. Try dedicated table
  try {
    await supabase
      .from('page_announcements')
      .delete()
      .eq('page_key', pageKey);
  } catch {}

  // 2. Also remove from dashboard_data fallback
  try {
    await supabase
      .from('dashboard_data')
      .delete()
      .eq('key', DASHBOARD_DATA_KEY)
      .eq('field', pageKey);
  } catch {}

  return true;
}

// ─── Global Announcement (Shows across all pages & tabs) ──────────────────────
export type AnnouncementColor = 'blue' | 'purple' | 'rose' | 'emerald' | 'amber' | 'cyan' | 'sunset';

export interface AnnouncementMediaItem {
  url: string;
  caption?: string;
}

export interface AnnouncementViewEntry {
  id?: number;
  announcement_id: string;
  user_id: string;
  user_name: string;
  viewed_at: string;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface PollVoterInfo {
  optionId: string;
  voterName?: string;
  votedAt?: string;
}

export interface PollData {
  question: string;
  options: PollOption[];
  voters: Record<string, PollVoterInfo>;
  totalVotes: number;
  createdAt?: string;
}

export interface SuggestionEntry {
  id: string;
  user_id?: string;
  user_name: string;
  response: string;
  created_at: string;
}

export interface QaData {
  question: string;
  totalResponses?: number;
  suggestions?: SuggestionEntry[];
  createdAt?: string;
}

export interface GlobalAnnouncement {
  id: string;
  title?: string;
  message: string;
  imageUrl?: string;
  media?: AnnouncementMediaItem[];
  slideIntervalSec?: number;
  gifLoopsPerSlide?: 1 | 2 | 3;
  color: AnnouncementColor;
  is_active: boolean;
  is_poll?: boolean;
  poll_data?: PollData;
  is_qa?: boolean;
  qa_data?: QaData;
  updated_by?: string;
  updated_at?: string;
  created_at?: string;
}

const GLOBAL_KEY = '__global__';
const MULTI_GLOBAL_PREFIX = '__MULTI_GLOBAL_V1__:';
const ANNOUNCEMENTS_MEDIA_BUCKET = 'announcements-media';

function normalizeMedia(media?: AnnouncementMediaItem[], imageUrl?: string): AnnouncementMediaItem[] {
  const list: AnnouncementMediaItem[] = [];
  if (Array.isArray(media)) {
    for (const item of media) {
      if (item && typeof item.url === 'string' && item.url.trim()) {
        list.push({
          url: item.url.trim(),
          caption: typeof item.caption === 'string' && item.caption.trim() ? item.caption.trim() : undefined
        });
      }
    }
  }
  if (list.length === 0 && typeof imageUrl === 'string' && imageUrl.trim()) {
    list.push({ url: imageUrl.trim() });
  }
  return list;
}

function normalizePollData(raw: any): PollData {
  const rawOptions = Array.isArray(raw?.options) ? raw.options : [];
  const voters = typeof raw?.voters === 'object' && raw.voters ? raw.voters : {};

  const options: PollOption[] = rawOptions.map((opt: any, idx: number) => {
    const optId = String(opt.id || `opt_${idx + 1}`);
    const votesCount = Object.values(voters).filter((v: any) => v && v.optionId === optId).length;
    return {
      id: optId,
      text: opt.text || '',
      votes: typeof opt.votes === 'number' && opt.votes > votesCount ? opt.votes : votesCount
    };
  });

  const totalVotes = Object.keys(voters).length > 0
    ? Object.keys(voters).length
    : options.reduce((sum, o) => sum + (o.votes || 0), 0);

  return {
    question: raw?.question || '',
    options,
    voters,
    totalVotes,
    createdAt: raw?.createdAt
  };
}

function parseGlobalMessage(rawMessage: string): {
  message: string;
  imageUrl?: string;
  media?: AnnouncementMediaItem[];
  slideIntervalSec?: number;
  is_poll: boolean;
  poll_data?: PollData;
  is_qa?: boolean;
  qa_data?: QaData;
} {
  if (typeof rawMessage === 'string' && rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage);
      const media = normalizeMedia(parsed.media, parsed.imageUrl || parsed.image_url);
      const primaryImg = media[0]?.url || parsed.imageUrl || parsed.image_url || undefined;
      const slideIntervalSec = typeof parsed.slideIntervalSec === 'number' && parsed.slideIntervalSec >= 2
        ? parsed.slideIntervalSec
        : 5;

      // 1. Q&A / Suggestions mode
      if (parsed && (parsed.__is_qa__ === true || parsed.is_qa === true)) {
        const rawSuggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
        return {
          message: parsed.question || '',
          imageUrl: primaryImg,
          media,
          slideIntervalSec,
          is_poll: false,
          is_qa: true,
          qa_data: {
            question: parsed.question || '',
            totalResponses: typeof parsed.totalResponses === 'number' ? parsed.totalResponses : rawSuggestions.length,
            suggestions: rawSuggestions,
            createdAt: parsed.createdAt
          }
        };
      }

      // 2. Poll mode
      if (parsed && (parsed.__is_poll__ === true || parsed.is_poll === true)) {
        return {
          message: parsed.question || '',
          imageUrl: primaryImg,
          media,
          slideIntervalSec,
          is_poll: true,
          poll_data: normalizePollData(parsed)
        };
      }

      // 3. Rich text announcement with image/media
      if (parsed && (parsed.__is_rich__ === true || parsed.is_rich === true || parsed.imageUrl || parsed.image_url || Array.isArray(parsed.media))) {
        return {
          message: parsed.text || parsed.message || '',
          imageUrl: primaryImg,
          media,
          slideIntervalSec,
          is_poll: false,
          is_qa: false
        };
      }
    } catch {}
  }

  return {
    message: rawMessage || '',
    is_poll: false,
    is_qa: false
  };
}

function parseGlobalRowToList(row: any): GlobalAnnouncement[] {
  if (!row || row.is_active === false) return [];

  const rawMsg = typeof row.message === 'string' ? row.message : '';

  // Multi-announcement format (__MULTI_GLOBAL_V1__:JSON)
  if (rawMsg.startsWith(MULTI_GLOBAL_PREFIX)) {
    try {
      const payload = JSON.parse(rawMsg.slice(MULTI_GLOBAL_PREFIX.length));
      const items = Array.isArray(payload) ? payload : Array.isArray(payload?.items) ? payload.items : [];
      return items
        .filter((it: any) => it && it.is_active !== false)
        .map((it: any, idx: number): GlobalAnnouncement => {
          const media = normalizeMedia(it.media, it.imageUrl || it.image_url);
          const isPoll = it.is_poll === true && !!it.poll_data;
          const isQa = it.is_qa === true && !!it.qa_data;
          return {
            id: String(it.id || (idx === 0 ? GLOBAL_KEY : `ga_${Date.now()}_${idx}`)),
            title: it.title || (isQa ? '💡 سؤال ومقترحات الفريق' : isPoll ? '🗳️ استطلاع رأي' : '📢 إشعار عام'),
            message: it.message || (isQa ? it.qa_data?.question : isPoll ? it.poll_data?.question : '') || '',
            imageUrl: media[0]?.url || it.imageUrl || undefined,
            media,
            slideIntervalSec: typeof it.slideIntervalSec === 'number' && it.slideIntervalSec >= 2 ? it.slideIntervalSec : 5,
            gifLoopsPerSlide: it.gifLoopsPerSlide === 1 || it.gifLoopsPerSlide === 2 || it.gifLoopsPerSlide === 3 ? it.gifLoopsPerSlide : 2,
            color: (it.color as AnnouncementColor) || 'purple',
            is_active: true,
            is_poll: isPoll,
            poll_data: isPoll ? normalizePollData(it.poll_data) : undefined,
            is_qa: isQa,
            qa_data: isQa
              ? {
                  question: it.qa_data.question || it.message || '',
                  totalResponses: typeof it.qa_data.totalResponses === 'number'
                    ? it.qa_data.totalResponses
                    : (Array.isArray(it.qa_data.suggestions) ? it.qa_data.suggestions.length : 0),
                  suggestions: Array.isArray(it.qa_data.suggestions) ? it.qa_data.suggestions : [],
                  createdAt: it.qa_data.createdAt
                }
              : undefined,
            updated_by: it.updated_by || row.updated_by,
            updated_at: it.updated_at || row.updated_at,
            created_at: it.created_at || row.created_at
          };
        });
    } catch (err) {
      console.warn('Error parsing multi global announcements:', err);
    }
  }

  // Legacy single global announcement -> return as 1-item array with id '__global__'
  const parsed = parseGlobalMessage(rawMsg);
  const media = normalizeMedia(parsed.media, row.image_url || row.imageUrl || parsed.imageUrl);
  const hasContent = !!(parsed.message || parsed.poll_data?.question || parsed.qa_data?.question || media.length > 0);
  if (!hasContent) return [];

  return [
    {
      id: GLOBAL_KEY,
      title: row.page_label || row.title || (parsed.is_qa ? '💡 سؤال ومقترحات الفريق' : parsed.is_poll ? '🗳️ استطلاع رأي' : '📢 إشعار عام'),
      message: parsed.message,
      imageUrl: media[0]?.url || undefined,
      media,
      slideIntervalSec: parsed.slideIntervalSec || 5,
      color: (row.type as AnnouncementColor) || row.color || 'purple',
      is_active: true,
      is_poll: parsed.is_poll,
      poll_data: parsed.poll_data,
      is_qa: parsed.is_qa,
      qa_data: parsed.qa_data,
      updated_by: row.updated_by,
      updated_at: row.updated_at,
      created_at: row.created_at
    }
  ];
}

/**
 * Fetch ALL active global announcements (supports both legacy single and multi-announcement format).
 */
export async function getGlobalAnnouncements(): Promise<GlobalAnnouncement[]> {
  try {
    const { data, error } = await supabase
      .from('page_announcements')
      .select('*')
      .eq('page_key', GLOBAL_KEY)
      .eq('is_active', true)
      .maybeSingle();

    if (!error && data) {
      return parseGlobalRowToList(data);
    }
  } catch (err) {
    console.warn('Error reading global announcements:', err);
  }

  // Fallback to localStorage
  try {
    const local = localStorage.getItem(`announcement_${GLOBAL_KEY}`);
    if (local) {
      const parsed = JSON.parse(local);
      return parseGlobalRowToList(parsed);
    }
  } catch {}

  return [];
}

/**
 * Backwards-compatible helper: fetch the first/primary global announcement.
 */
export async function getGlobalAnnouncement(): Promise<GlobalAnnouncement | null> {
  const list = await getGlobalAnnouncements();
  return list[0] || null;
}

/**
 * Save the complete array of global announcements using __MULTI_GLOBAL_V1__: prefix.
 */
export async function saveGlobalAnnouncements(
  items: GlobalAnnouncement[],
  userName: string
): Promise<{ success: boolean; error?: string }> {
  if (!items || items.length === 0) {
    await deleteGlobalAnnouncement();
    return { success: true };
  }

  const now = new Date().toISOString();
  const normalized: GlobalAnnouncement[] = items.map((item, idx) => {
    const media = normalizeMedia(item.media, item.imageUrl);
    return {
      ...item,
      id: item.id || `ann_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      media,
      imageUrl: media[0]?.url || undefined,
      slideIntervalSec: typeof item.slideIntervalSec === 'number' && item.slideIntervalSec >= 2 ? item.slideIntervalSec : 5,
      gifLoopsPerSlide: item.gifLoopsPerSlide === 1 || item.gifLoopsPerSlide === 2 || item.gifLoopsPerSlide === 3 ? item.gifLoopsPerSlide : 2,
      color: item.color || 'purple',
      is_active: true,
      updated_by: item.updated_by || userName || 'المانجر',
      updated_at: item.updated_at || now
    };
  });

  const primary = normalized[0];
  const messageToSave = MULTI_GLOBAL_PREFIX + JSON.stringify({ items: normalized });

  const payload: any = {
    page_key: GLOBAL_KEY,
    page_label: primary.title || '📢 إشعار عام',
    message: messageToSave,
    image_url: primary.media?.[0]?.url || primary.imageUrl || null,
    type: primary.color || 'purple',
    is_active: true,
    updated_by: userName || 'المانجر',
    updated_at: now
  };

  try {
    localStorage.setItem(`announcement_${GLOBAL_KEY}`, JSON.stringify(payload));
  } catch {}

  try {
    const { error } = await supabase
      .from('page_announcements')
      .upsert([payload], { onConflict: 'page_key' });

    if (error) throw error;
  } catch (err: any) {
    console.error('Error saving global announcements:', err);
    return { success: false, error: err?.message || 'فشل في حفظ الإشعارات العامة' };
  }

  return { success: true };
}

/**
 * Backwards-compatible helper: save or update the primary global announcement.
 */
export async function saveGlobalAnnouncement(
  announcement: {
    id?: string;
    title?: string;
    message: string;
    imageUrl?: string;
    media?: AnnouncementMediaItem[];
    slideIntervalSec?: number;
    gifLoopsPerSlide?: 1 | 2 | 3;
    color: AnnouncementColor;
    is_poll?: boolean;
    poll_data?: PollData;
    is_qa?: boolean;
    qa_data?: QaData;
  },
  userName: string
): Promise<{ success: boolean; error?: string }> {
  const existing = await getGlobalAnnouncements();
  const targetId =
    announcement.id ||
    existing[0]?.id ||
    `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const media = normalizeMedia(announcement.media, announcement.imageUrl);
  const updatedItem: GlobalAnnouncement = {
    id: targetId,
    title: announcement.title,
    message: announcement.message.trim(),
    imageUrl: media[0]?.url || undefined,
    media,
    slideIntervalSec: announcement.slideIntervalSec || 5,
    gifLoopsPerSlide: announcement.gifLoopsPerSlide === 1 || announcement.gifLoopsPerSlide === 2 || announcement.gifLoopsPerSlide === 3 ? announcement.gifLoopsPerSlide : 2,
    color: announcement.color || 'purple',
    is_active: true,
    is_poll: announcement.is_poll,
    poll_data: announcement.poll_data,
    is_qa: announcement.is_qa,
    qa_data: announcement.qa_data,
    updated_by: userName || 'المانجر',
    updated_at: new Date().toISOString()
  };

  const idx = existing.findIndex(a => a.id === targetId);
  const nextList = idx >= 0
    ? existing.map((a, i) => (i === idx ? updatedItem : a))
    : [updatedItem, ...existing];

  return saveGlobalAnnouncements(nextList, userName);
}

/**
 * Upload an image or animated GIF directly to Supabase Storage bucket 'announcements-media'.
 * Preserves GIF animations and PNG transparency without canvas re-encoding.
 */
export async function uploadAnnouncementMedia(file: File): Promise<{ url?: string; error?: string }> {
  if (!file || !file.type.startsWith('image/')) {
    return { error: 'يرجى اختيار ملف صورة أو GIF صالح (PNG, JPG, WebP, GIF)' };
  }

  const MAX_BYTES = 15 * 1024 * 1024; // 15 MB
  if (file.size > MAX_BYTES) {
    return { error: 'حجم الملف كبير جداً (الحد الأقصى 15 ميجابايت)' };
  }

  try {
    const ext = (file.name.split('.').pop() || file.type.split('/')[1] || 'png')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'png';
    const filePath = `global/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(ANNOUNCEMENTS_MEDIA_BUCKET)
      .upload(filePath, file, {
        contentType: file.type,
        cacheControl: '31536000',
        upsert: false
      });

    if (uploadError) {
      return { error: uploadError.message || 'فشل رفع الصورة إلى التخزين السحابي' };
    }

    const { data: pubData } = supabase.storage
      .from(ANNOUNCEMENTS_MEDIA_BUCKET)
      .getPublicUrl(filePath);

    if (!pubData?.publicUrl) {
      return { error: 'تم الرفع ولكن تعذر الحصول على الرابط العام للصورة' };
    }

    return { url: pubData.publicUrl };
  } catch (err: any) {
    return { error: err?.message || 'حدث خطأ أثناء رفع الصورة' };
  }
}

/**
 * Record a unique view for a logged-in user on a specific global announcement.
 */
export async function recordAnnouncementView(
  announcementId: string,
  userId: string,
  userName: string
): Promise<void> {
  if (!announcementId || !userId || userId === 'anon') return;
  try {
    await supabase
      .from('global_announcement_views')
      .upsert(
        [
          {
            announcement_id: announcementId,
            user_id: String(userId).trim(),
            user_name: userName || 'مستخدم',
            viewed_at: new Date().toISOString()
          }
        ],
        { onConflict: 'announcement_id,user_id', ignoreDuplicates: true }
      );
  } catch (err) {
    console.warn('Error recording announcement view:', err);
  }
}

/**
 * Fetch view lists grouped by announcement_id.
 * IMPORTANT: Only call this for admin users!
 */
export async function getAnnouncementViewsMap(
  announcementIds: string[]
): Promise<Record<string, AnnouncementViewEntry[]>> {
  const result: Record<string, AnnouncementViewEntry[]> = {};
  if (!announcementIds || announcementIds.length === 0) return result;

  try {
    let query = supabase
      .from('global_announcement_views')
      .select('id, announcement_id, user_id, user_name, viewed_at');

    query =
      announcementIds.length === 1
        ? query.eq('announcement_id', announcementIds[0])
        : query.in('announcement_id', announcementIds);

    const { data, error } = await query.order('viewed_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        const key = String(row.announcement_id);
        if (!result[key]) result[key] = [];
        result[key].push({
          id: row.id,
          announcement_id: key,
          user_id: String(row.user_id),
          user_name: row.user_name || 'مستخدم',
          viewed_at: row.viewed_at
        });
      }
    }
  } catch (err) {
    console.warn('Error fetching announcement views:', err);
  }

  return result;
}

/**
 * Cast a vote on a global poll.
 * Strictly guarantees that each user can vote ONLY ONCE per poll.
 */
export async function castPollVote(
  optionId: string,
  userKey: string,
  userName: string,
  announcementId?: string
): Promise<{ success: boolean; pollData?: PollData; error?: string }> {
  try {
    const list = await getGlobalAnnouncements();
    const targetIdx = announcementId
      ? list.findIndex(a => a.id === announcementId)
      : list.findIndex(a => a.is_poll && a.poll_data);

    if (targetIdx < 0) {
      return { success: false, error: 'التصويت غير متاح أو تم حذفه' };
    }

    const latest = list[targetIdx];
    if (!latest || !latest.is_poll || !latest.poll_data) {
      return { success: false, error: 'التصويت غير متاح أو تم حذفه' };
    }

    const poll = { ...latest.poll_data };
    const voters = { ...(poll.voters || {}) };
    const cleanKey = String(userKey).trim().toLowerCase();

    const existing = Object.keys(voters).some(k => k.toLowerCase() === cleanKey);
    if (existing) {
      return {
        success: false,
        error: 'لقد قمت بالتصويت بالفعل مسبقاً! كل عضو له صوت واحد فقط.',
        pollData: poll
      };
    }

    voters[cleanKey] = {
      optionId,
      voterName: userName || 'عضو بالفريق',
      votedAt: new Date().toISOString()
    };

    const updatedOptions = poll.options.map(opt => {
      const count = Object.values(voters).filter(v => v.optionId === opt.id).length;
      return { ...opt, votes: count };
    });

    const totalVotes = Object.keys(voters).length;
    const updatedPollData: PollData = {
      ...poll,
      options: updatedOptions,
      voters,
      totalVotes
    };

    const nextList = list.map((item, idx) =>
      idx === targetIdx ? { ...item, poll_data: updatedPollData } : item
    );

    const res = await saveGlobalAnnouncements(nextList, latest.updated_by || userName);
    if (!res.success) {
      return { success: false, error: res.error || 'فشل في حفظ التصويت' };
    }

    return { success: true, pollData: updatedPollData };
  } catch (err: any) {
    console.error('Error casting vote:', err);
    return { success: false, error: err.message || 'حدث خطأ أثناء إرسال صوتك' };
  }
}

/**
 * Reset all votes in a global poll (Admin / Manager only).
 */
export async function resetPollVotes(
  userName: string,
  announcementId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const list = await getGlobalAnnouncements();
    const targetIdx = announcementId
      ? list.findIndex(a => a.id === announcementId)
      : list.findIndex(a => a.is_poll && a.poll_data);

    if (targetIdx < 0) {
      return { success: false, error: 'لا يوجد استطلاع رأي نشط لتصفيره' };
    }

    const latest = list[targetIdx];
    if (!latest || !latest.is_poll || !latest.poll_data) {
      return { success: false, error: 'لا يوجد استطلاع رأي نشط لتصفيره' };
    }

    const updatedPollData: PollData = {
      ...latest.poll_data,
      options: latest.poll_data.options.map(o => ({ ...o, votes: 0 })),
      voters: {},
      totalVotes: 0
    };

    const nextList = list.map((item, idx) =>
      idx === targetIdx ? { ...item, poll_data: updatedPollData } : item
    );

    return await saveGlobalAnnouncements(nextList, userName);
  } catch (err: any) {
    return { success: false, error: err.message || 'حدث خطأ أثناء تصفير الأصوات' };
  }
}

/**
 * Delete (or deactivate) all global announcements.
 */
export async function deleteGlobalAnnouncement(): Promise<boolean> {
  try {
    localStorage.removeItem(`announcement_${GLOBAL_KEY}`);
  } catch {}

  try {
    const { error } = await supabase
      .from('page_announcements')
      .delete()
      .eq('page_key', GLOBAL_KEY);

    if (error) {
      await supabase
        .from('page_announcements')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('page_key', GLOBAL_KEY);
    }
  } catch (err) {
    console.warn('Error deleting global announcement:', err);
  }

  return true;
}

/**
 * Submit an answer / suggestion to a global broadcast Q&A.
 * Saves directly into the dedicated Supabase table 'broadcast_suggestions'
 * and updates qa_data inside page_announcements for real-time sync.
 */
export async function submitBroadcastSuggestion(
  response: string,
  userKey: string,
  userName: string,
  announcementId: string = GLOBAL_KEY
): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanResponse = response.trim();
    if (!cleanResponse) {
      return { success: false, error: 'يرجى كتابة اقتراحك أو إجابتك أولاً' };
    }

    const list = await getGlobalAnnouncements();
    const targetIdx = list.findIndex(a => a.id === announcementId);
    const latest = targetIdx >= 0 ? list[targetIdx] : list.find(a => a.is_qa);
    const effectiveBroadcastId = latest?.id || announcementId || GLOBAL_KEY;
    const questionText = (latest?.is_qa && latest.qa_data?.question) || latest?.message || '';

    // 1. Insert into Supabase table 'broadcast_suggestions'
    try {
      await supabase
        .from('broadcast_suggestions')
        .insert([
          {
            broadcast_id: effectiveBroadcastId,
            question: questionText,
            user_id: userKey,
            user_name: userName || 'عضو بالفريق',
            response: cleanResponse
          }
        ]);
    } catch (insertErr) {
      console.warn('Failed to insert into broadcast_suggestions table:', insertErr);
    }

    // 2. Also mirror into qa_data.suggestions for 0ms cross-client sync
    if (latest && latest.is_qa && latest.qa_data) {
      const existing = latest.qa_data.suggestions || [];
      const newEntry: SuggestionEntry = {
        id: `sug_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        user_id: userKey,
        user_name: userName || 'عضو بالفريق',
        response: cleanResponse,
        created_at: new Date().toISOString()
      };

      const updatedSuggestions = [newEntry, ...existing];
      const updatedQaData: QaData = {
        ...latest.qa_data,
        suggestions: updatedSuggestions,
        totalResponses: (latest.qa_data.totalResponses || existing.length) + 1
      };

      const nextList = list.map(item =>
        item.id === latest.id ? { ...item, qa_data: updatedQaData } : item
      );

      await saveGlobalAnnouncements(nextList, latest.updated_by || userName);
    }

    return { success: true };
  } catch (err: any) {
    console.error('Error submitting broadcast suggestion:', err);
    return { success: false, error: err.message || 'حدث خطأ أثناء إرسال اقتراحك' };
  }
}

/**
 * Fetch all submitted suggestions for a specific broadcast.
 * Reads from Supabase table 'broadcast_suggestions' with fallback to qa_data.
 */
export async function fetchBroadcastSuggestions(broadcastId: string = GLOBAL_KEY): Promise<SuggestionEntry[]> {
  try {
    const { data, error } = await supabase
      .from('broadcast_suggestions')
      .select('*')
      .eq('broadcast_id', broadcastId)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map((d: any) => ({
        id: String(d.id),
        user_id: d.user_id,
        user_name: d.user_name || 'مستخدم',
        response: d.response || '',
        created_at: d.created_at || new Date().toISOString()
      }));
    }
  } catch (err) {
    console.warn('Error fetching from broadcast_suggestions table:', err);
  }

  // Fallback to qa_data inside matching announcement
  try {
    const list = await getGlobalAnnouncements();
    const match = list.find(a => a.id === broadcastId) || list.find(a => a.is_qa);
    if (match?.is_qa && match.qa_data?.suggestions) {
      return match.qa_data.suggestions;
    }
  } catch {}

  return [];
}

/**
 * Delete a specific suggestion (Admin / Manager only).
 */
export async function deleteBroadcastSuggestion(
  suggestionId: string,
  announcementId: string = GLOBAL_KEY
): Promise<boolean> {
  try {
    await supabase
      .from('broadcast_suggestions')
      .delete()
      .eq('id', suggestionId);
  } catch {}

  // Also remove from qa_data if present
  try {
    const list = await getGlobalAnnouncements();
    const targetIdx = list.findIndex(a => a.id === announcementId);
    if (targetIdx >= 0) {
      const latest = list[targetIdx];
      if (latest?.is_qa && latest.qa_data?.suggestions) {
        const filtered = latest.qa_data.suggestions.filter(s => s.id !== suggestionId);
        const nextList = list.map((item, idx) =>
          idx === targetIdx
            ? {
                ...item,
                qa_data: {
                  ...latest.qa_data!,
                  suggestions: filtered,
                  totalResponses: Math.max(0, (latest.qa_data!.totalResponses || 1) - 1)
                }
              }
            : item
        );
        await saveGlobalAnnouncements(nextList, latest.updated_by || 'المانجر');
      }
    }
  } catch {}

  return true;
}
