export type MarketRxClass = 'OTC' | 'Rx' | 'Controlled';
export type MarketAvailability = 'In PH market' | 'Hospital / special order' | 'Restricted (in-person only)';

export interface WorldMedicineEntry {
  id: string;
  genericName: string;
  commonBrands: string[];
  category: string;
  strengths: string;
  form: string;
  rxClass: MarketRxClass;
  marketStatus: MarketAvailability;
  note: string;
}

export const MEDICINE_CATEGORIES = [
  'All',
  'Pain & Fever',
  'Heart & Blood Pressure',
  'Diabetes',
  'Antibiotics',
  'Respiratory & Asthma',
  'Allergy',
  'Digestive / GI',
  'Mental Health & Neurology',
  'Vitamins & Minerals',
  'Thyroid & Endocrine',
  'Emergency & Vaccines',
  'Skin & Eye Care',
] as const;

/**
 * Curated WHO Essential Medicines / PNDF-informed reference index.
 * NOTE: This is a compact starter directory for the frontend UI — full global
 * coverage (100,000+ products) should connect to an FDA PH / WHO / RxNorm API.
 */
export const WORLD_MEDICINE_CATALOG: readonly WorldMedicineEntry[] = [
  // Pain & Fever
  { id: 'w-para', genericName: 'Paracetamol', commonBrands: ['Biogesic', 'Tempra', 'Tylenol', 'Panadol'], category: 'Pain & Fever', strengths: '250mg, 500mg, 1000mg', form: 'Tablet / Syrup', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Fever reducer and mild-to-moderate pain reliever.' },
  { id: 'w-ibu', genericName: 'Ibuprofen', commonBrands: ['Advil', 'Medicol', 'Alaxan'], category: 'Pain & Fever', strengths: '200mg, 400mg, 600mg', form: 'Tablet / Capsule / Suspension', rxClass: 'OTC', marketStatus: 'In PH market', note: 'NSAID for inflammation, pain, and fever.' },
  { id: 'w-mef', genericName: 'Mefenamic Acid', commonBrands: ['Ponstan', 'Dolfenal'], category: 'Pain & Fever', strengths: '250mg, 500mg', form: 'Capsule / Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Short-term relief of mild-to-moderate pain.' },
  { id: 'w-nap', genericName: 'Naproxen Sodium', commonBrands: ['Flanax', 'Aleve'], category: 'Pain & Fever', strengths: '275mg, 550mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Longer-acting anti-inflammatory analgesic.' },
  { id: 'w-cel', genericName: 'Celecoxib', commonBrands: ['Celebrex'], category: 'Pain & Fever', strengths: '100mg, 200mg', form: 'Capsule', rxClass: 'Rx', marketStatus: 'In PH market', note: 'COX-2 inhibitor for arthritis and acute pain.' },
  { id: 'w-tram', genericName: 'Tramadol', commonBrands: ['Ultram', 'Tramal'], category: 'Pain & Fever', strengths: '50mg, 100mg', form: 'Capsule / Tablet', rxClass: 'Controlled', marketStatus: 'Restricted (in-person only)', note: 'Controlled analgesic — excluded from online ordering per PDEA/FDA rules.' },

  // Heart & Blood Pressure
  { id: 'w-amlo', genericName: 'Amlodipine', commonBrands: ['Norvasc', 'Amlodin'], category: 'Heart & Blood Pressure', strengths: '5mg, 10mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Calcium channel blocker for hypertension and angina.' },
  { id: 'w-los', genericName: 'Losartan', commonBrands: ['Cozaar', 'Lifezar'], category: 'Heart & Blood Pressure', strengths: '50mg, 100mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'ARB for blood pressure control and kidney protection.' },
  { id: 'w-ator', genericName: 'Atorvastatin', commonBrands: ['Lipitor', 'Avastor'], category: 'Heart & Blood Pressure', strengths: '10mg, 20mg, 40mg, 80mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Statin used to lower cholesterol and cardiovascular risk.' },
  { id: 'w-rosu', genericName: 'Rosuvastatin', commonBrands: ['Crestor'], category: 'Heart & Blood Pressure', strengths: '5mg, 10mg, 20mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'High-potency lipid-lowering therapy.' },
  { id: 'w-meto', genericName: 'Metoprolol', commonBrands: ['Betaloc', 'Neobloc'], category: 'Heart & Blood Pressure', strengths: '50mg, 100mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Beta-blocker for hypertension, heart rate, and angina.' },
  { id: 'w-clop', genericName: 'Clopidogrel', commonBrands: ['Plavix'], category: 'Heart & Blood Pressure', strengths: '75mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Antiplatelet agent prescribed after heart events.' },
  { id: 'w-asp', genericName: 'Aspirin (Low-dose)', commonBrands: ['Aspilet', 'Cor-80'], category: 'Heart & Blood Pressure', strengths: '80mg, 100mg', form: 'Tablet', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Low-dose antiplatelet; confirm daily use with doctor.' },
  { id: 'w-furo', genericName: 'Furosemide', commonBrands: ['Lasix'], category: 'Heart & Blood Pressure', strengths: '20mg, 40mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Loop diuretic for edema and heart failure.' },

  // Diabetes
  { id: 'w-metf', genericName: 'Metformin', commonBrands: ['Glucophage', 'Formet'], category: 'Diabetes', strengths: '500mg, 850mg, 1000mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'First-line oral therapy for type 2 diabetes.' },
  { id: 'w-glic', genericName: 'Gliclazide', commonBrands: ['Diamicron'], category: 'Diabetes', strengths: '30mg, 60mg, 80mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Sulfonylurea supporting blood glucose control.' },
  { id: 'w-empa', genericName: 'Empagliflozin', commonBrands: ['Jardiance'], category: 'Diabetes', strengths: '10mg, 25mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'SGLT2 inhibitor for diabetes and heart/kidney protection.' },
  { id: 'w-insu', genericName: 'Insulin Glargine', commonBrands: ['Lantus', 'Basaglar'], category: 'Diabetes', strengths: '100 units/mL', form: 'Injection Pen', rxClass: 'Rx', marketStatus: 'Hospital / special order', note: 'Cold-chain basal insulin; confirm refrigerated availability.' },

  // Antibiotics
  { id: 'w-amox', genericName: 'Amoxicillin', commonBrands: ['Himox', 'Amoxil'], category: 'Antibiotics', strengths: '250mg, 500mg', form: 'Capsule / Suspension', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Penicillin antibiotic — valid prescription strictly required.' },
  { id: 'w-coam', genericName: 'Amoxicillin + Clavulanic Acid', commonBrands: ['Augmentin', 'Co-Amoxiclav'], category: 'Antibiotics', strengths: '625mg, 1g', form: 'Tablet / Suspension', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Broad-spectrum antibiotic for bacterial infections.' },
  { id: 'w-azit', genericName: 'Azithromycin', commonBrands: ['Zithromax'], category: 'Antibiotics', strengths: '250mg, 500mg', form: 'Tablet / Suspension', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Macrolide antibiotic; complete full prescribed course.' },
  { id: 'w-cefu', genericName: 'Cefuroxime', commonBrands: ['Zinnat'], category: 'Antibiotics', strengths: '250mg, 500mg', form: 'Tablet / Suspension', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Second-generation cephalosporin antibiotic.' },
  { id: 'w-cipr', genericName: 'Ciprofloxacin', commonBrands: ['Cipro'], category: 'Antibiotics', strengths: '500mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Fluoroquinolone antibiotic — prescription required.' },
  { id: 'w-doxy', genericName: 'Doxycycline', commonBrands: ['Vibramycin'], category: 'Antibiotics', strengths: '100mg', form: 'Capsule', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Tetracycline antibiotic for selected infections.' },

  // Respiratory & Asthma
  { id: 'w-salb', genericName: 'Salbutamol', commonBrands: ['Ventolin', 'Asmalin'], category: 'Respiratory & Asthma', strengths: '100mcg/dose, 2mg/5mL', form: 'Inhaler / Nebule', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Fast-acting bronchodilator for asthma relief.' },
  { id: 'w-bude', genericName: 'Budesonide + Formoterol', commonBrands: ['Symbicort'], category: 'Respiratory & Asthma', strengths: '160/4.5mcg', form: 'Inhaler', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Maintenance and reliever therapy for asthma/COPD.' },
  { id: 'w-mont', genericName: 'Montelukast', commonBrands: ['Singulair'], category: 'Respiratory & Asthma', strengths: '4mg, 5mg, 10mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Leukotriene modifier for asthma and allergic rhinitis.' },
  { id: 'w-carbo', genericName: 'Carbocisteine', commonBrands: ['Solmux'], category: 'Respiratory & Asthma', strengths: '500mg', form: 'Capsule / Syrup', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Mucolytic for productive cough with phlegm.' },

  // Allergy
  { id: 'w-cet', genericName: 'Cetirizine', commonBrands: ['Zyrtec', 'Virlix', 'Alnix'], category: 'Allergy', strengths: '10mg', form: 'Tablet / Syrup', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Second-generation antihistamine for allergies and hives.' },
  { id: 'w-lora', genericName: 'Loratadine', commonBrands: ['Claritin', 'Allerta'], category: 'Allergy', strengths: '10mg', form: 'Tablet / Syrup', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Non-drowsy daily allergy relief.' },
  { id: 'w-diph', genericName: 'Diphenhydramine', commonBrands: ['Benadryl'], category: 'Allergy', strengths: '25mg, 50mg', form: 'Capsule / Syrup', rxClass: 'OTC', marketStatus: 'In PH market', note: 'First-generation antihistamine; may cause drowsiness.' },

  // Digestive / GI
  { id: 'w-omep', genericName: 'Omeprazole', commonBrands: ['Losec', 'Omepron'], category: 'Digestive / GI', strengths: '20mg, 40mg', form: 'Capsule', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Proton pump inhibitor for GERD and acid reflux.' },
  { id: 'w-lope', genericName: 'Loperamide', commonBrands: ['Diatabs', 'Imodium'], category: 'Digestive / GI', strengths: '2mg', form: 'Capsule / Tablet', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Short-term symptomatic relief of acute diarrhea.' },
  { id: 'w-ors', genericName: 'Oral Rehydration Salts (ORS)', commonBrands: ['Hydrite', 'Oresol'], category: 'Digestive / GI', strengths: 'WHO reduced-osmolarity', form: 'Powder Sachet', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Essential electrolyte replacement for dehydration.' },
  { id: 'w-anta', genericName: 'Aluminum + Magnesium Hydroxide', commonBrands: ['Kremil-S', 'Maalox'], category: 'Digestive / GI', strengths: 'Standard chewable', form: 'Tablet / Suspension', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Fast-acting antacid for hyperacidity and heartburn.' },

  // Mental Health & Neurology
  { id: 'w-esc', genericName: 'Escitalopram', commonBrands: ['Lexapro'], category: 'Mental Health & Neurology', strengths: '10mg, 20mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'SSRI prescribed for anxiety and depressive disorders.' },
  { id: 'w-diaz', genericName: 'Diazepam', commonBrands: ['Valium'], category: 'Mental Health & Neurology', strengths: '5mg, 10mg', form: 'Tablet', rxClass: 'Controlled', marketStatus: 'Restricted (in-person only)', note: 'PDEA S-2 controlled drug — strictly excluded from online ordering.' },
  { id: 'w-leve', genericName: 'Levetiracetam', commonBrands: ['Keppra'], category: 'Mental Health & Neurology', strengths: '250mg, 500mg, 1000mg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'Hospital / special order', note: 'Anti-seizure medication; confirm ongoing stock early.' },

  // Vitamins & Minerals
  { id: 'w-vitc', genericName: 'Ascorbic Acid (Vitamin C)', commonBrands: ['Ceelin', 'Poten-Cee'], category: 'Vitamins & Minerals', strengths: '500mg', form: 'Tablet / Syrup', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Dietary vitamin C supplement.' },
  { id: 'w-ferr', genericName: 'Ferrous Sulfate', commonBrands: ['Iberet', 'Sangobion'], category: 'Vitamins & Minerals', strengths: '325mg', form: 'Tablet / Capsule', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Iron supplement for anemia prevention/treatment.' },
  { id: 'w-zinc', genericName: 'Zinc Sulfate', commonBrands: ['Zinconia', 'E-Zinc'], category: 'Vitamins & Minerals', strengths: '20mg', form: 'Tablet / Syrup', rxClass: 'OTC', marketStatus: 'In PH market', note: 'Supportive therapy for pediatric acute diarrhea.' },

  // Thyroid & Endocrine
  { id: 'w-levo', genericName: 'Levothyroxine', commonBrands: ['Euthyrox', 'Eltroxin'], category: 'Thyroid & Endocrine', strengths: '25mcg, 50mcg, 100mcg', form: 'Tablet', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Thyroid hormone replacement taken consistently.' },

  // Emergency & Vaccines
  { id: 'w-anti', genericName: 'Purified Cobra Antivenom (PCAV)', commonBrands: ['RITM PCAV'], category: 'Emergency & Vaccines', strengths: 'Hospital vial', form: 'IV Injection', rxClass: 'Rx', marketStatus: 'Hospital / special order', note: 'Emergency hospital biologic — call nearest accredited facility immediately.' },
  { id: 'w-rabv', genericName: 'Rabies Vaccine (PVRV / PCECV)', commonBrands: ['Verorab', 'Rabipur'], category: 'Emergency & Vaccines', strengths: '2.5 IU/dose', form: 'IM/ID Injection', rxClass: 'Rx', marketStatus: 'Hospital / special order', note: 'Administered at Animal Bite Treatment Centers & hospitals.' },
  { id: 'w-epin', genericName: 'Epinephrine (Adrenaline)', commonBrands: ['EpiPen'], category: 'Emergency & Vaccines', strengths: '0.3mg/0.3mL', form: 'Auto-injector / Ampule', rxClass: 'Rx', marketStatus: 'Hospital / special order', note: 'First-line emergency treatment for severe anaphylaxis.' },

  // Skin & Eye Care
  { id: 'w-mupi', genericName: 'Mupirocin', commonBrands: ['Bactroban'], category: 'Skin & Eye Care', strengths: '2%', form: 'Ointment / Cream', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Topical antibiotic for minor bacterial skin infections.' },
  { id: 'w-tobr', genericName: 'Tobramycin Eye Drops', commonBrands: ['Tobrex'], category: 'Skin & Eye Care', strengths: '0.3%', form: 'Ophthalmic Solution', rxClass: 'Rx', marketStatus: 'In PH market', note: 'Antibiotic eye drops for bacterial conjunctivitis.' },
];
