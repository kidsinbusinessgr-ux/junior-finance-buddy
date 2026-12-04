// "Γίνε CEO": the numbers of the company game. Same values as the SQL in
// supabase/migrations/20261205120000_ceo_phase1.sql; change both together.

/** KidsCoins of share capital needed to found a company (earned in the lessons). */
export const FOUNDING_CAPITAL = 300;
/** Founding costs taken from the capital: ΓΕΜΗ 30 + λογιστής 20. */
export const FOUNDING_COSTS = 50;
/** Monthly fixed costs. */
export const MONTHLY_COSTS = { rent: 40, power: 15, accountant: 15 };
export const VAT_RATE = 0.24;
export const PROFIT_TAX_RATE = 0.22;
