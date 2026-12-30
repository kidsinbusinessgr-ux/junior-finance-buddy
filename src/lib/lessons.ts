// The lessons in the order a child takes them. Lesson 13 (loans and scams) was
// added later and belongs to the first module, so it comes after lesson 6; the
// ids stay as they are, because the saved progress uses them.
//
// A new lesson also needs its XP in jfb_lesson_max_xp (supabase/migrations).
export const LESSON_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 13, 7, 8, 9, 10, 11, 12];

export const TOTAL_LESSONS = LESSON_ORDER.length;

export function nextLesson(id: number): number | null {
  const i = LESSON_ORDER.indexOf(id);
  return i < 0 ? null : (LESSON_ORDER[i + 1] ?? null);
}
