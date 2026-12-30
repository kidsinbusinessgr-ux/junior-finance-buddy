// Legal details shown in /privacy and /terms. Fill them in once the company
// exists (name, ΑΦΜ, ΓΕΜΗ, address). Empty fields are simply not shown, so the
// pages never show placeholders.
export const COMPANY = {
  legalName: "", // e.g. «Kids in Business Ι.Κ.Ε.»
  vatNumber: "", // Α.Φ.Μ.
  gemiNumber: "", // αριθμός Γ.Ε.ΜΗ.
  address: "", // street, number, postcode, city
};

// The person responsible for the data (GDPR art. 13) while there is no company.
// Once COMPANY.legalName is set, the company takes over.
export const CONTROLLER = {
  name: "Σταυρούλα Αρνιθενού",
  email: "info@kidsinbusiness.gr",
};

/** Who is responsible for the data, for the privacy pages. */
export function controllerName(): string {
  if (COMPANY.legalName) return `η ${COMPANY.legalName}`;
  return `η ${CONTROLLER.name} (Kids in Business)`;
}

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
