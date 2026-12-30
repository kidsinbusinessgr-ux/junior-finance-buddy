// The lessons in the order a child takes them. Lessons 13 (loans and scams)
// and 14 (investing) were added later and belong to the first module, so they
// come after lesson 6; the ids stay as they are, because the saved progress
// uses them.
//
// A new lesson also needs its XP in jfb_lesson_max_xp (supabase/migrations).
export const LESSON_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 13, 14, 7, 8, 9, 10, 11, 12];

export const TOTAL_LESSONS = LESSON_ORDER.length;

export function nextLesson(id: number): number | null {
  const i = LESSON_ORDER.indexOf(id);
  return i < 0 ? null : (LESSON_ORDER[i + 1] ?? null);
}
