export const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Sachet',
  'Inhaler',
] as const;

export const PACKAGING_UNITS = [
  'Per Tab/Cap',
  'Per Blister/Banig',
  'Per Box',
  'Per Bottle',
] as const;

export const DOSAGE_PRESET_CHIPS = [
  '1 tab once daily',
  '1 tab every 8h',
  '1 tab after dinner',
  '1 tab every morning',
] as const;

export const PRESCRIPTION_REJECTION_REASONS = [
  'Illegible reseta',
  'Out of stock',
  'PDEA S-2 Controlled (Excluded — FDA Adv. 2019-154)',
] as const;

export const CHAT_QUICK_REPLIES = [
  'Generic equivalent available',
  'Bring original reseta & ID',
  'Take after meals',
  'Ready for rider pickup',
] as const;
