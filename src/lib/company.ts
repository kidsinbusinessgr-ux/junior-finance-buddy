// Legal details shown in /privacy and /terms. Fill them in once the company
// exists (name, ΑΦΜ, ΓΕΜΗ, address). Empty fields are simply not shown, so the
// pages never show placeholders.
export const COMPANY = {
  legalName: "", // e.g. «Kids in Business Ι.Κ.Ε.»
  vatNumber: "", // Α.Φ.Μ.
  gemiNumber: "", // αριθμός Γ.Ε.ΜΗ.
  address: "", // street, number, postcode, city
};

// Turn on only once billing is enabled for the Gemini API key used on Vercel.
// On the paid tier Google does not use prompts to improve its models; on the
// free tier it may. /privacy and /terms change their wording to match.
export const GEMINI_PAID_TIER = false;

export function companyLine(): string {
  const parts = [
    COMPANY.legalName,
    COMPANY.vatNumber && `Α.Φ.Μ. ${COMPANY.vatNumber}`,
    COMPANY.gemiNumber && `Γ.Ε.ΜΗ. ${COMPANY.gemiNumber}`,
    COMPANY.address && `έδρα: ${COMPANY.address}`,
  ].filter(Boolean);
  return parts.join(", ");
}
