// Prices and dates for the 2027–28 school year, decided on 8/12/2026.
// Nothing is charged before the company exists and Stripe is in its name:
// until then the app only collects pre-registrations (/preregister).

export const TRIAL_ENDS = "2027-06-30"; // same as FREE_LAUNCH.endsOn in launch.ts
export const REGISTRATION_OPENS = "2027-07-01";
// Accounts created up to this day are founding members.
export const FOUNDING_UNTIL = "2027-06-30";

export const PRICES = {
  one: { month: "3,99", year: "29", foundingYear: "19" },
  family: { month: "4,99", year: "39", foundingYear: "29" },
  // Per student per school year. Primary schools get the book; secondary schools get Buddy.
  school: { primary: "25", secondary: "15", foundingDiscount: 30 },
  book: "12–15",
} as const;

export const FOUNDING_SCHOOL_SPOTS = 5;

// A school licence for 2027–28 runs to the end of the summer after it.
export const SCHOOL_LICENCE_UNTIL = "2028-08-31";

// Lessons open to everyone after the free period: one from each module
// (decided 8/12/2026). The rest need a subscription or a school licence.
export const FREE_LESSONS: readonly number[] = [1, 7];

export function isFreeLesson(id: number | string): boolean {
  return FREE_LESSONS.includes(Number(id));
}

export function isFoundingMember(createdAt: string | null | undefined): boolean {
  if (!createdAt) return false;
  return new Date(createdAt) <= new Date(`${FOUNDING_UNTIL}T23:59:59`);
}
