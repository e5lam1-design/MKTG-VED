/**
 * Verified teacher code (P-code) -> studio branch mapping used to auto-populate
 * empty `branch` values when transferring OP / stage tasks into Marag3at or Tagme3at.
 */
export const TEACHER_BRANCH_BY_CODE: Record<string, 'اسكندرية' | 'القاهرة'> = {
  P0026: 'اسكندرية',
  P0032: 'اسكندرية',
  P0034: 'اسكندرية',
  P0056: 'اسكندرية',
  P0062: 'اسكندرية',
  P0067: 'اسكندرية',
  P0074: 'اسكندرية',
  P0078: 'اسكندرية',
  P0079: 'اسكندرية',
  P0082: 'اسكندرية',
  P0083: 'اسكندرية',
  P0084: 'اسكندرية',
  P0091: 'اسكندرية',
  P0093: 'اسكندرية',
  P0109: 'اسكندرية',
  P0114: 'القاهرة',
  P0126: 'اسكندرية',
  P0130: 'اسكندرية',
  P0132: 'اسكندرية',
  P0136: 'اسكندرية',
  P0138: 'اسكندرية',
  P0141: 'اسكندرية',
  P0143: 'القاهرة',
  P0144: 'القاهرة',
  P0147: 'اسكندرية',
  P0148: 'اسكندرية',
  P0149: 'اسكندرية',
  P0153: 'اسكندرية',
  P0155: 'اسكندرية',
  P0156: 'اسكندرية',
  P0158: 'اسكندرية',
  P0159: 'اسكندرية',
  P0161: 'القاهرة',
  P0163: 'القاهرة',
  P0165: 'القاهرة',
  P0171: 'القاهرة',
  P0172: 'القاهرة',
  P0174: 'اسكندرية',
  P0175: 'القاهرة',
  P0184: 'القاهرة',
  P0185: 'القاهرة',
  P0186: 'القاهرة',
  P0187: 'القاهرة',
  P0188: 'اسكندرية',
  P0189: 'اسكندرية',
  P0190: 'اسكندرية',
  P0191: 'القاهرة',
  P0192: 'القاهرة',
  P0193: 'اسكندرية',
  P0194: 'اسكندرية',
  P0196: 'القاهرة',
  P0197: 'القاهرة',
  P0198: 'القاهرة',
};

const isCleanBranch = (val?: string | null): boolean => {
  const s = String(val || '').trim();
  return Boolean(
    s &&
    s !== '---' &&
    s !== 'الفرع' &&
    s !== 'غير محدد' &&
    !s.includes('يوتيوب') &&
    !s.includes('تجميعة')
  );
};

/**
 * Resolves a teacher's studio branch (`اسكندرية` | `القاهرة`) from an explicit value,
 * existing rows in memory, or the verified `TEACHER_BRANCH_BY_CODE` lookup table.
 */
export function resolveTeacherBranch(
  explicitBranch?: string | null,
  lessonText?: string | null,
  existingRows?: Array<{ name?: string; branch?: string }>
): string {
  if (isCleanBranch(explicitBranch)) {
    return String(explicitBranch).trim();
  }

  const text = String(lessonText || '');
  const match = text.match(/\b(P\d{3,5})\b/i);
  if (!match) return '';
  const code = match[1].toUpperCase();

  if (Array.isArray(existingRows)) {
    for (const row of existingRows) {
      if (isCleanBranch(row?.branch) && String(row?.name || '').toUpperCase().includes(code)) {
        return String(row.branch).trim();
      }
    }
  }

  return TEACHER_BRANCH_BY_CODE[code] || '';
}
