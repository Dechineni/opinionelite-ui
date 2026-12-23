// FILE: src/lib/prescreenLibrary.ts
// A small, curated Prescreen Question Library.
// You can grow this over time (or later generate it from an Excel import).

export type LibraryControlType = "TEXT" | "RADIO" | "CHECKBOX";

export type LibraryProfileKey =
  | "health"
  | "tech"
  | "gaming"
  | "travel"
  | "hobbies"
  | "auto"
  | "personal"
  | "work";

export type LibraryOption = {
  label: string;
  value?: string;
};

export type LibraryTextConfig = {
  minLength?: number;
  maxLength?: number | null;
  textType?: "EMAIL" | "CONTACTNO" | "ZIPCODE" | "CUSTOM";
};

export type LibraryQuestion = {
  /** Stable key inside the library (not a DB id) */
  key: string;
  title: string;
  question: string;
  controlType: LibraryControlType;
  options?: LibraryOption[];
  text?: LibraryTextConfig;
};

export type LibraryProfile = {
  key: LibraryProfileKey;
  name: string;
};

export const LIBRARY_PROFILES: LibraryProfile[] = [
  { key: "travel", name: "Travel Profile" },
  { key: "gaming", name: "Gaming Profile" },
  { key: "tech", name: "Technical Profile" },
  { key: "health", name: "Health Profile" },
  { key: "hobbies", name: "Hobbies & Interests" },
  { key: "auto", name: "Auto Profile" },
  { key: "personal", name: "Personal Profile" },
  { key: "work", name: "Work Profile" },
];

// NOTE: Start small; add more questions as you finalize the library.
// The Health questions below mirror the structure shown in your Excel screenshot.
// Built from Cint's Standard Qualifications (ENG-US): wording, answers and single/multi choice match Cint,
// so these questions map to Cint targeting. Questions Cint doesn't have are kept as they were.
export const LIBRARY_QUESTIONS: Record<LibraryProfileKey, LibraryQuestion[]> = {
  "health": [
    {
      "key": "health_addiction_1",
      "title": "AILMENTS_ADDICTION",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to addiction?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Alcoholism"
        },
        {
          "label": "Drug addiction"
        },
        {
          "label": "Gambling addiction"
        },
        {
          "label": "Other addiction"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "health_vision_hearing_1",
      "title": "AILMENTS_VISION_HEARING",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Vision / Hearing impairments?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Cataracts"
        },
        {
          "label": "Dry eyes"
        },
        {
          "label": "Glaucoma"
        },
        {
          "label": "Hearing loss"
        },
        {
          "label": "Macular degeneration"
        },
        {
          "label": "Macular edema"
        },
        {
          "label": "Wear contacts"
        },
        {
          "label": "Wear eyeglasses"
        },
        {
          "label": "Other vision condition"
        },
        {
          "label": "Other hearing condition"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "health_respiratory_1",
      "title": "AILMENTS_RESPIRATORY",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Allergy / Asthma / Respiratory?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Allergies"
        },
        {
          "label": "Asthma"
        },
        {
          "label": "Chronic obstructive pulmonary disease (COPD)"
        },
        {
          "label": "Cystic Fibrosis"
        },
        {
          "label": "Idiopathic Pulmonary Fibrosis (IPF)"
        },
        {
          "label": "Pulmonary Arterial Hypertension (PAH)"
        },
        {
          "label": "Other Allergy, Asthma, or Respiratory Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_sleep_1",
      "title": "AILMENTS_SLEEP",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Sleep Disorders?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Insomnia"
        },
        {
          "label": "Narcolepsy"
        },
        {
          "label": "Sleep Apnea"
        },
        {
          "label": "Other Sleep Disorder"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_arthritis_1",
      "title": "AILMENTS_ARTHRITIS",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Arthritis / Joint Ailments?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Osteo Arthritis (Large Joint)"
        },
        {
          "label": "Psoriatic Arthritis"
        },
        {
          "label": "Rheumatoid Arthritis"
        },
        {
          "label": "Other Arthritis or Joint Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_skin_1",
      "title": "AILMENTS_SKIN",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Skin / Dermatologic?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Acne"
        },
        {
          "label": "Baldness / Hair Loss"
        },
        {
          "label": "Eczema"
        },
        {
          "label": "Hyperhidrosis"
        },
        {
          "label": "Psoriasis"
        },
        {
          "label": "Rosacea"
        },
        {
          "label": "Shingles"
        },
        {
          "label": "Other Skin or Dermatologic Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_pain_1",
      "title": "AILMENTS_PAIN",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Pain (e.g. Fibromyalgia, Gout)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Ankylosing Spondylitis"
        },
        {
          "label": "Back Pain"
        },
        {
          "label": "Fibromyalgia"
        },
        {
          "label": "Gout"
        },
        {
          "label": "Neuropathy"
        },
        {
          "label": "Other Pain Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_1",
      "title": "AILMENTS",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following ailments or medical conditions? (Please select all that apply.)",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Addiction"
        },
        {
          "label": "Allergy / Asthma / Respiratory"
        },
        {
          "label": "Arthritis / Joint Ailments"
        },
        {
          "label": "Autoimmune / Blood"
        },
        {
          "label": "Cancer"
        },
        {
          "label": "Cardiovascular / Heart"
        },
        {
          "label": "Dental"
        },
        {
          "label": "Diabetes / Thyroid / Obesity"
        },
        {
          "label": "Gastric / Digestive / Urinary (e.g. Crohn's, Heartburn, Kidney Disease)"
        },
        {
          "label": "Male / Female Health (e.g. ED, Low T, Menopause, Osteoporosis)"
        },
        {
          "label": "Mental Health (e.g. Anxiety, ADD/ADHD, Depression)"
        },
        {
          "label": "Neurologic / Nervous (e.g. Migraines, MS, Stroke)"
        },
        {
          "label": "Pain (e.g. Fibromyalgia, Gout)"
        },
        {
          "label": "Skin / Dermatologic"
        },
        {
          "label": "Sleep Disorders"
        },
        {
          "label": "Vision / Hearing Impairments"
        },
        {
          "label": "None of the Above"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "health_autoimmune_1",
      "title": "AILMENTS_AUTOIMMUNE",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Autoimmune / Blood?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "AIDS / HIV"
        },
        {
          "label": "Anemia"
        },
        {
          "label": "Hemophilia"
        },
        {
          "label": "Hepatitis C"
        },
        {
          "label": "Lupus"
        },
        {
          "label": "Other Autoimmune Condition"
        },
        {
          "label": "Other Blood Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_neuro_1",
      "title": "AILMENTS_NEURO",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Neurologic / Nervous (e.g. Migraines, MS, Stroke)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Alzheimer's Disease"
        },
        {
          "label": "Autism"
        },
        {
          "label": "Epilepsy"
        },
        {
          "label": "Migraines"
        },
        {
          "label": "Multiple Sclerosis"
        },
        {
          "label": "Muscular Dystrophy"
        },
        {
          "label": "Parkinson's Disease"
        },
        {
          "label": "Seizures"
        },
        {
          "label": "Stroke"
        },
        {
          "label": "Other Neurologic or Nervous Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_cancer_1",
      "title": "AILMENTS_CANCER",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Cancer?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Breast Cancer"
        },
        {
          "label": "Cervical Cancer"
        },
        {
          "label": "Colorectal Cancer"
        },
        {
          "label": "Kidney (Renal) Cancer"
        },
        {
          "label": "Leukemia Cancer"
        },
        {
          "label": "Lung Cancer"
        },
        {
          "label": "Multiple Myeloma Cancer"
        },
        {
          "label": "Non-Hodgkin's Lymphoma Cancer"
        },
        {
          "label": "Ovarian Cancer"
        },
        {
          "label": "Prostate Cancer"
        },
        {
          "label": "Skin Cancer"
        },
        {
          "label": "Thyroid Cancer"
        },
        {
          "label": "Uterine Cancer"
        },
        {
          "label": "Other Cancer"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_cardiovascular_1",
      "title": "AILMENTS_CARDIOVASCULAR",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Cardiovascular / Heart?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Arrhythmia (e.g. Atrial Fibrillation/Afib)"
        },
        {
          "label": "Atherosclerosis"
        },
        {
          "label": "Congestive / Chronic Heart Failure (CHF)"
        },
        {
          "label": "Coronary Artery Disease (CAD)"
        },
        {
          "label": "Deep Vein Thrombosis (DVT)"
        },
        {
          "label": "Dyslipidemia"
        },
        {
          "label": "Heart Attack"
        },
        {
          "label": "High Cholesterol"
        },
        {
          "label": "Hypertension / High Blood Pressure"
        },
        {
          "label": "Peripheral Arterial Disease (PAD)"
        },
        {
          "label": "Other Cardiovascular or Heart Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_mental_health_1",
      "title": "AILMENTS_MENTAL_HEALTH",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Mental Health (e.g. Anxiety, ADD/ADHD, Depression)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "ADD / ADHD"
        },
        {
          "label": "Anxiety"
        },
        {
          "label": "Bipolar Disorder"
        },
        {
          "label": "Depression"
        },
        {
          "label": "Schizophrenia"
        },
        {
          "label": "Other Mental Health Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_dental_1",
      "title": "AILMENTS_DENTAL",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Dental?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Canker/Cold Sores"
        },
        {
          "label": "Cosmetic / Orthodontic Condition"
        },
        {
          "label": "Gum (Periodontal) Disease"
        },
        {
          "label": "Tooth Decay"
        },
        {
          "label": "Tooth Sensitivity"
        },
        {
          "label": "Other Dental Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_male_female_1",
      "title": "AILMENTS_MALE_FEMALE",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Male / Female Health (e.g. ED, Low T, Menopause, Osteoporosis)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Endometriosis"
        },
        {
          "label": "Enlarged Prostate / BPH"
        },
        {
          "label": "Erectile Dysfunction (ED)"
        },
        {
          "label": "Hypogonadism (Low Testosterone, Low LH, Low FSH)"
        },
        {
          "label": "Infertility"
        },
        {
          "label": "Menopause"
        },
        {
          "label": "Osteoporosis"
        },
        {
          "label": "Uterine Fibroids"
        },
        {
          "label": "Other Male or Female Health Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_gastric_1",
      "title": "AILMENTS_GASTRIC",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Gastric / Digestive / Urinary (e.g. Crohn's, Heartburn, Kidney Disease)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Celiac Disease"
        },
        {
          "label": "Constipation"
        },
        {
          "label": "Crohn's Disease"
        },
        {
          "label": "GERD / Acid Reflux"
        },
        {
          "label": "Heartburn"
        },
        {
          "label": "Incontinence"
        },
        {
          "label": "Irritable Bowel Syndrome (IBS)"
        },
        {
          "label": "Kidney Disease"
        },
        {
          "label": "Overactive Bladder / Urge Incontinence"
        },
        {
          "label": "Ulcerative Colitis"
        },
        {
          "label": "Ulcers"
        },
        {
          "label": "Other Gastric, Digestive, or Urinary Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "health_diabetes_1",
      "title": "AILMENTS_DIABETES",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Diabetes / Thyroid / Obesity?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Type 1 Diabetes"
        },
        {
          "label": "Type 2 Diabetes"
        },
        {
          "label": "Hypothyroidism"
        },
        {
          "label": "Hyperthyroidism"
        },
        {
          "label": "Obesity"
        },
        {
          "label": "Other Diabetes or Thyroid Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137449",
      "title": "AILMENTS_2_ADDICTION",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to addiction?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Alcoholism"
        },
        {
          "label": "Drug addiction"
        },
        {
          "label": "Gambling addiction"
        },
        {
          "label": "Other Addiction"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137450",
      "title": "AILMENTS_2_VISION_HEARING",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Vision / Hearing Impairments?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Cataracts"
        },
        {
          "label": "Dry Eyes"
        },
        {
          "label": "Glaucoma"
        },
        {
          "label": "Hearing Loss"
        },
        {
          "label": "Macular Degeneration"
        },
        {
          "label": "Macular Edema"
        },
        {
          "label": "Wear Contacts"
        },
        {
          "label": "Wear Eyeglasses"
        },
        {
          "label": "Other Vision Condition"
        },
        {
          "label": "Other Hearing Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137451",
      "title": "AILMENTS_2_RESPIRATORY",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Allergy / Asthma / Respiratory?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Allergies"
        },
        {
          "label": "Asthma"
        },
        {
          "label": "COPD"
        },
        {
          "label": "Cystic Fibrosis"
        },
        {
          "label": "Idiopathic Pulmonary Fibrosis (IPF)"
        },
        {
          "label": "Pulmonary Arterial Hypertension (PAH)"
        },
        {
          "label": "Other Allergy, Asthma, or Respiratory Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137452",
      "title": "AILMENTS_2_SLEEP",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Sleep Disorders?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Insomnia"
        },
        {
          "label": "Narcolepsy"
        },
        {
          "label": "Sleep Apnea"
        },
        {
          "label": "Other Sleep Disorder"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137453",
      "title": "AILMENTS_2_ARTHRITIS",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Arthritis / Joint Ailments?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Osteo Arthritis (Large Joint)"
        },
        {
          "label": "Psoriatic Arthritis"
        },
        {
          "label": "Rheumatoid Arthritis"
        },
        {
          "label": "Other Arthritis or Joint Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137454",
      "title": "AILMENTS_2_SKIN",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Skin / Dermatologic?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Acne"
        },
        {
          "label": "Baldness / Hair Loss"
        },
        {
          "label": "Eczema"
        },
        {
          "label": "Hyperhidrosis"
        },
        {
          "label": "Psoriasis"
        },
        {
          "label": "Rosacea"
        },
        {
          "label": "Shingles"
        },
        {
          "label": "Other Skin or Dermatologic Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137455",
      "title": "AILMENTS_2_PAIN",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Pain (e.g. Fibromyalgia, Gout)?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Ankylosing Spondylitis"
        },
        {
          "label": "Back Pain"
        },
        {
          "label": "Fibromyalgia"
        },
        {
          "label": "Gout"
        },
        {
          "label": "Neuropathy"
        },
        {
          "label": "Other Pain Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137456",
      "title": "AILMENTS_1",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following ailments or medical conditions? (Please select all that apply.)",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Addiction"
        },
        {
          "label": "Allergy / Asthma / Respiratory"
        },
        {
          "label": "Arthritis / Joint Ailments"
        },
        {
          "label": "Autoimmune / Blood"
        },
        {
          "label": "Cancer"
        },
        {
          "label": "Cardiovascular / Heart"
        },
        {
          "label": "Dental"
        },
        {
          "label": "Diabetes / Thyroid / Obesity"
        },
        {
          "label": "Gastric / Digestive / Urinary (e.g. Crohn's, Heartburn, Kidney Disease)"
        },
        {
          "label": "Male / Female Health (e.g. ED, Low T, Menopause, Osteoporosis)"
        },
        {
          "label": "Mental Health (e.g. Anxiety, ADD/ADHD, Depression)"
        },
        {
          "label": "Neurologic / Nervous (e.g. Migraines, MS, Stroke)"
        },
        {
          "label": "Pain (e.g. Fibromyalgia, Gout)"
        },
        {
          "label": "Skin / Dermatologic"
        },
        {
          "label": "Sleep Disorders"
        },
        {
          "label": "Vision / Hearing Impairments"
        },
        {
          "label": "None of the above"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "cint_137457",
      "title": "AILMENTS_2_AUTOIMMUNE",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Autoimmune / Blood?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "AIDS / HIV"
        },
        {
          "label": "Anemia"
        },
        {
          "label": "Hemophilia"
        },
        {
          "label": "Hepatitis C"
        },
        {
          "label": "Lupus"
        },
        {
          "label": "Other Autoimmune Condition"
        },
        {
          "label": "Other Blood Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137458",
      "title": "AILMENTS_2_NEURO",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Neurologic / Nervous (e.g. Migraines, MS, Stroke)?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Alzheimer's Disease"
        },
        {
          "label": "Autism"
        },
        {
          "label": "Epilepsy"
        },
        {
          "label": "Migraines"
        },
        {
          "label": "Multiple Sclerosis"
        },
        {
          "label": "Muscular Dystrophy"
        },
        {
          "label": "Parkinson's Disease"
        },
        {
          "label": "Seizures"
        },
        {
          "label": "Stroke"
        },
        {
          "label": "Other Neurologic or Nervous Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137459",
      "title": "AILMENTS_2_CANCER",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Cancer?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Breast Cancer"
        },
        {
          "label": "Cervical Cancer"
        },
        {
          "label": "Colorectal Cancer"
        },
        {
          "label": "Kidney (Renal) Cancer"
        },
        {
          "label": "Leukemia Cancer"
        },
        {
          "label": "Lung Cancer"
        },
        {
          "label": "Multiple Myeloma Cancer"
        },
        {
          "label": "Non-Hodgkin's Lymphoma Cancer"
        },
        {
          "label": "Ovarian Cancer"
        },
        {
          "label": "Prostate Cancer"
        },
        {
          "label": "Skin Cancer"
        },
        {
          "label": "Thyroid Cancer"
        },
        {
          "label": "Uterine Cancer"
        },
        {
          "label": "Other Cancer"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137460",
      "title": "AILMENTS_2_CARDIOVASCULAR",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Cardiovascular / Heart?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Arrhythmia (e.g. Atrial Fibrillation/Afib)"
        },
        {
          "label": "Atherosclerosis"
        },
        {
          "label": "Congestive / Chronic Heart Failure (CHF)"
        },
        {
          "label": "Coronary Artery Disease (CAD)"
        },
        {
          "label": "Deep Vein Thrombosis (DVT)"
        },
        {
          "label": "Dyslipidemia"
        },
        {
          "label": "Heart Attack"
        },
        {
          "label": "High Cholesterol"
        },
        {
          "label": "Hypertension / High Blood Pressure"
        },
        {
          "label": "Peripheral Arterial Disease (PAD)"
        },
        {
          "label": "Other Cardiovascular or Heart Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137461",
      "title": "AILMENTS_2_MENTAL_HEALTH",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Mental Health (e.g. Anxiety, ADD/ADHD, Depression)?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "ADD / ADHD"
        },
        {
          "label": "Anxiety"
        },
        {
          "label": "Bipolar Disorder"
        },
        {
          "label": "Depression"
        },
        {
          "label": "Schizophrenia"
        },
        {
          "label": "Other Mental Health Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137462",
      "title": "AILMENTS_2_DENTAL",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Dental?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Canker/Cold Sores"
        },
        {
          "label": "Cosmetic / Orthodontic Condition"
        },
        {
          "label": "Gum (Periodontal) Disease"
        },
        {
          "label": "Tooth Decay"
        },
        {
          "label": "Tooth Sensitivity"
        },
        {
          "label": "Other Dental Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137463",
      "title": "AILMENTS_2_MALE_FEMALE",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Male / Female Health (e.g. ED, Low T, Menopause, Osteoporosis)?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Endometriosis"
        },
        {
          "label": "Enlarged Prostate / BPH"
        },
        {
          "label": "Erectile Dysfunction (ED)"
        },
        {
          "label": "Hypogonadism (Low Testosterone, Low LH, Low FSH)"
        },
        {
          "label": "Infertility"
        },
        {
          "label": "Menopause"
        },
        {
          "label": "Osteoporosis"
        },
        {
          "label": "Uterine Fibroids"
        },
        {
          "label": "Other Male or Female Health Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137464",
      "title": "AILMENTS_2_GASTRIC",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Gastric / Digestive / Urinary (e.g. Crohn's, Heartburn, Kidney Disease)?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Celiac Disease"
        },
        {
          "label": "Constipation"
        },
        {
          "label": "Crohn's Disease"
        },
        {
          "label": "GERD / Acid Reflux"
        },
        {
          "label": "Heartburn"
        },
        {
          "label": "Incontinence"
        },
        {
          "label": "Irritable Bowel Syndrome (IBS)"
        },
        {
          "label": "Kidney Disease"
        },
        {
          "label": "Overactive Bladder / Urge Incontinence"
        },
        {
          "label": "Ulcerative Colitis"
        },
        {
          "label": "Ulcers"
        },
        {
          "label": "Other Gastric, Digestive, or Urinary Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_137465",
      "title": "AILMENTS_2_DIABETES",
      "question": "Have you, or someone for whom you provide care, been diagnosed with any of the following medical conditions related to Diabetes / Thyroid / Obesity?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Type 1 Diabetes"
        },
        {
          "label": "Type 2 Diabetes"
        },
        {
          "label": "Hypothyroidism"
        },
        {
          "label": "Hyperthyroidism"
        },
        {
          "label": "Obesity"
        },
        {
          "label": "Other Diabetes or Thyroid Condition"
        },
        {
          "label": "None of the Above"
        }
      ]
    }
  ],
  "travel": [
    {
      "key": "standard_travel_purpose_1",
      "title": "STANDARD_TRAVEL_PURPOSE",
      "question": "For which purposes do you travel by plane?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Business"
        },
        {
          "label": "Leisure"
        },
        {
          "label": "Both Business and Leisure"
        },
        {
          "label": "Neither, I don't travel by plane"
        }
      ]
    },
    {
      "key": "standard_travel_flights_types_1",
      "title": "STANDARD_TRAVEL_FLIGHTS",
      "question": "When you fly, which types of flights do you take?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Domestic"
        },
        {
          "label": "International"
        },
        {
          "label": "Both Domestic and International"
        },
        {
          "label": "Neither, I don't travel by plane"
        }
      ]
    },
    {
      "key": "standard_travel_domestic_1",
      "title": "STANDARD_TRAVEL_DOMESTIC",
      "question": "Which  domestic airlines have you flown with during the last 12 months?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "AirTran"
        },
        {
          "label": "Alaska Airlines"
        },
        {
          "label": "American Airlines"
        },
        {
          "label": "Continental Airlines"
        },
        {
          "label": "Delta Airlines"
        },
        {
          "label": "Jet Blue"
        },
        {
          "label": "Northwest Airlines"
        },
        {
          "label": "Southwest Airlines"
        },
        {
          "label": "United Airlines"
        },
        {
          "label": "US Airways"
        },
        {
          "label": "Virgin Atlantic"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't travel by plane"
        }
      ]
    },
    {
      "key": "standard_travel_international_1",
      "title": "STANDARD_TRAVEL_INTERNATIONAL",
      "question": "Which international airlines have you flown with during the last 12 months?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "None of the above"
        },
        {
          "label": "Aegean Aviation"
        },
        {
          "label": "Aer Lingus"
        },
        {
          "label": "Aero Asia"
        },
        {
          "label": "Aeroflot"
        },
        {
          "label": "Aerolineas Argentinas"
        },
        {
          "label": "Aeromexico"
        },
        {
          "label": "Air Algerie"
        },
        {
          "label": "Air Berlin"
        },
        {
          "label": "Air Canada"
        },
        {
          "label": "Air China"
        },
        {
          "label": "Air Europa"
        },
        {
          "label": "Air France"
        },
        {
          "label": "Air India"
        },
        {
          "label": "Air New Zealand"
        },
        {
          "label": "Air One"
        },
        {
          "label": "Air Asia"
        },
        {
          "label": "All Nippon"
        },
        {
          "label": "Austrian Airlines Group"
        },
        {
          "label": "British Airways"
        },
        {
          "label": "Cathay Pacific"
        },
        {
          "label": "China Airlines"
        },
        {
          "label": "Easy Jet"
        },
        {
          "label": "Egypt Air"
        },
        {
          "label": "El Al"
        },
        {
          "label": "Emirates"
        },
        {
          "label": "EVA Air"
        },
        {
          "label": "Finnair Group"
        },
        {
          "label": "Japan Airlines"
        },
        {
          "label": "Kenya Airways"
        },
        {
          "label": "Kingfisher Red"
        },
        {
          "label": "KLM"
        },
        {
          "label": "Korean Air"
        },
        {
          "label": "LAN Airlines"
        },
        {
          "label": "Lufthansa"
        },
        {
          "label": "Mexican de Aviacion"
        },
        {
          "label": "Mexicana"
        },
        {
          "label": "Norwegian"
        },
        {
          "label": "Olympic Airlines"
        },
        {
          "label": "Philippine Airlines"
        },
        {
          "label": "Qantas Airways"
        },
        {
          "label": "Royal Jordanian"
        },
        {
          "label": "Ryanair"
        },
        {
          "label": "Saudi Arabian Airlines"
        },
        {
          "label": "Scandinavian Airlines (SAS)"
        },
        {
          "label": "Singapore Airlines"
        },
        {
          "label": "Skywest Airlines"
        },
        {
          "label": "South African Airways"
        },
        {
          "label": "Swissair"
        },
        {
          "label": "Tunisair"
        },
        {
          "label": "Volaris"
        },
        {
          "label": "Other"
        }
      ]
    },
    {
      "key": "standard_travel_countries_1",
      "title": "STANDARD_TRAVEL_COUNTRIES",
      "question": "Which of the following countries/regions have you travelled to in the last 12 months?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "North America"
        },
        {
          "label": "Central America"
        },
        {
          "label": "South America"
        },
        {
          "label": "Asia"
        },
        {
          "label": "Australia or the rest of Oceania"
        },
        {
          "label": "Europe"
        },
        {
          "label": "Middle East"
        },
        {
          "label": "I haven't traveled abroad in the last 12 months"
        },
        {
          "label": "Africa"
        }
      ]
    },
    {
      "key": "standard_travel_hotels_1",
      "title": "STANDARD_TRAVEL_HOTELS",
      "question": "Of these hotel chains, which one(s) have you stayed at during the last 12 months?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "1 star hotel"
        },
        {
          "label": "2 star hotel"
        },
        {
          "label": "3 star hotel"
        },
        {
          "label": "4 star hotel"
        },
        {
          "label": "5 star hotel"
        },
        {
          "label": "Bed and Breakfast"
        },
        {
          "label": "I haven't stayed at a hotel in the last 12 months"
        },
        {
          "label": "Other"
        },
        {
          "label": "Better than a 5 star hotel"
        }
      ]
    },
    {
      "key": "standard_travel_decisions_1",
      "title": "STANDARD_TRAVEL_DECISIONS",
      "question": "Which of the following best describes what role you play when making traveling decisions for you and your household?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "I am the sole decision-maker in airline and travel choices"
        },
        {
          "label": "I am joint decision maker or at least have some influence on the airline and travel choices"
        },
        {
          "label": "Someone else makes the airline and travel choices"
        },
        {
          "label": "I don't travel"
        }
      ]
    },
    {
      "key": "cint_30282",
      "title": "Standard_Travel_DM",
      "question": "Which of the following best describes what role you play when making traveling decisions for you and your household?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "I am the sole decision-maker in airline and travel choices"
        },
        {
          "label": "I am joint decision maker or at least have some influence on the airline and travel choices"
        },
        {
          "label": "Someone else makes the airline and travel choices"
        },
        {
          "label": "I don’t travel"
        }
      ]
    }
  ],
  "gaming": [
    {
      "key": "standard_gaming_platforms_1",
      "title": "STANDARD_GAMING_PLATFORM",
      "question": "Which gaming platforms do you regularly use?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Microsoft Xbox One"
        },
        {
          "label": "Nintendo Switch"
        },
        {
          "label": "Sony PlayStation 4"
        },
        {
          "label": "Windows based desktop/laptop"
        },
        {
          "label": "Apple based desktop/laptop"
        },
        {
          "label": "Apple based mobile device (iPod/iPad/iPhone)"
        },
        {
          "label": "Microsoft Xbox"
        },
        {
          "label": "Microsoft Xbox 360"
        },
        {
          "label": "Nintendo DS/Lite"
        },
        {
          "label": "Nintendo DSI/DSI XL"
        },
        {
          "label": "Nintendo 3DS"
        },
        {
          "label": "Nintendo Game Boy Advance/SP"
        },
        {
          "label": "Nintendo Game Boy/Color"
        },
        {
          "label": "Nintendo 64"
        },
        {
          "label": "Nintendo GameCube"
        },
        {
          "label": "Nintendo Wii"
        },
        {
          "label": "Sega Dreamcast"
        },
        {
          "label": "Sony PlayStation"
        },
        {
          "label": "Sony PlayStation 2"
        },
        {
          "label": "Sony PlayStation 3/Slim"
        },
        {
          "label": "Sony PSP"
        },
        {
          "label": "Sony PSP Go"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_types_1",
      "title": "STANDARD_GAMING_TYPES",
      "question": "What kind(s) of video/computer games do you play?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "First Person Shooter/Action (e.g. Call of Duty)"
        },
        {
          "label": "Third Person Shooter/Action (e.g. Gears of War)"
        },
        {
          "label": "3rd Person Adventure (e.g. Super Mario Galaxy)"
        },
        {
          "label": "Point & Click Adventure (e.g. Myst)"
        },
        {
          "label": "Life Simulations (e.g. The Sims)"
        },
        {
          "label": "Music and Dance (e.g. Rockband)"
        },
        {
          "label": "Sports (e.g. FIFA)"
        },
        {
          "label": "Real Time Strategy/RTS (e.g. Command & Conquer)"
        },
        {
          "label": "Role Playing Game/RPG (e.g. Final Fantasy)"
        },
        {
          "label": "Massively Multiplayer Online/MMO (e.g. Warcraft)"
        },
        {
          "label": "Vehicle Racing (e.g. Need for Speed)"
        },
        {
          "label": "Flight Simulation (e.g. MS Flight Simulator)"
        },
        {
          "label": "Fighting (e.g. Street Fighter)"
        },
        {
          "label": "Puzzle (e.g. Professor Layton)"
        },
        {
          "label": "Party Games (e.g. Wii Sports)"
        },
        {
          "label": "Casual (e.g. Facebook games)"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_time_1",
      "title": "STANDARD_GAMING_TIME",
      "question": "How many hours per week do you spend playing video/computer games?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than 1 hour"
        },
        {
          "label": "1-3 hours"
        },
        {
          "label": "4-10 hours"
        },
        {
          "label": "11-15 hours"
        },
        {
          "label": "16-20 hours"
        },
        {
          "label": "21-25 hours"
        },
        {
          "label": "More than 25 hours"
        },
        {
          "label": "None"
        }
      ]
    },
    {
      "key": "standard_gaming_play_1",
      "title": "STANDARD_GAMING_PLAY",
      "question": "How do you play video/computer games?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Alone"
        },
        {
          "label": "With others in the same room/house"
        },
        {
          "label": "With others through an Internet connection"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_devices_1",
      "title": "STANDARD_GAMING_DEVICES",
      "question": "Which of the following devices do you use to play games?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Games Console"
        },
        {
          "label": "Computer or Laptop"
        },
        {
          "label": "Portable Gaming Device"
        },
        {
          "label": "Cellphone/Smartphone or other Handheld Organizer"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_purchases_1",
      "title": "STANDARD_GAMING_PURCHASES",
      "question": "On average, how many computer/video games a month do you purchase?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than 1 game"
        },
        {
          "label": "1-2 games"
        },
        {
          "label": "3-5 games"
        },
        {
          "label": "6-8 games"
        },
        {
          "label": "9-10 games"
        },
        {
          "label": "More than 10 games"
        },
        {
          "label": "I don't buy any video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_live_1",
      "title": "STANDARD_GAMING_LIVE",
      "question": "Do you play video games with others online? (e.g. Xbox Live or World of Warcraft)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No, I don't"
        }
      ]
    }
  ],
  "tech": [
    {
      "key": "standard_early_adopter_1",
      "title": "STANDARD_EARLY_ADOPTER",
      "question": "Would you consider yourself to be an early adopter of new technology (the first to buy new gadgets/electronics/etc)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "standard_cell_plan_1",
      "title": "STANDARD_CELL_PLAN",
      "question": "What type of mobile phone plan do you have?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Pre-paid"
        },
        {
          "label": "Contract"
        },
        {
          "label": "I don't have a mobile phone"
        },
        {
          "label": "I don't know"
        }
      ]
    },
    {
      "key": "standard_smart_phone_1",
      "title": "STANDARD_SMART_PHONE",
      "question": "Do you use a smart phone?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes, for business"
        },
        {
          "label": "Yes, for personal"
        },
        {
          "label": "Yes, for both"
        },
        {
          "label": "I don't own a smartphone"
        }
      ]
    },
    {
      "key": "standard_internet_type_1",
      "title": "STANDARD_INTERNET_TYPE",
      "question": "What kind of internet connection(s) do you use at home?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Modem/Dial-up"
        },
        {
          "label": "DSL"
        },
        {
          "label": "Cable"
        },
        {
          "label": "Satellite"
        },
        {
          "label": "Wireless"
        },
        {
          "label": "I have no internet connection at home"
        }
      ]
    },
    {
      "key": "standard_movie_download_1",
      "title": "STANDARD_MOVIE_DOWNLOAD",
      "question": "Do you have access to download movies through gaming console, digital receiver, Blu-ray/DVD player or similar devices?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        },
        {
          "label": "I don't know"
        }
      ]
    },
    {
      "key": "standard_television_frequency_1",
      "title": "STANDARD_TELEVISION_FREQUENCY",
      "question": "On average, how many hours of television do you watch per week?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "5 hours or less"
        },
        {
          "label": "6 to 10 hours"
        },
        {
          "label": "11 to 20 hours"
        },
        {
          "label": "More than 20 hours"
        },
        {
          "label": "I don't watch TV"
        }
      ]
    },
    {
      "key": "standard_radio_frequency_1",
      "title": "STANDARD_RADIO_FREQUENCY",
      "question": "On average, how many hours of radio do you listen to per week?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "5 hours or less"
        },
        {
          "label": "6 to 10 hours"
        },
        {
          "label": "11 to 20 hours"
        },
        {
          "label": "More than 20 hours"
        },
        {
          "label": "I don't listen to radio"
        }
      ]
    },
    {
      "key": "standard_publications_1",
      "title": "STANDARD_PUBLICATIONS",
      "question": "Which types of publications do you read?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Newspaper"
        },
        {
          "label": "Arts & crafts magazines"
        },
        {
          "label": "Automotive magazines"
        },
        {
          "label": "Computers & Electronics magazines"
        },
        {
          "label": "Cooking & Food magazines"
        },
        {
          "label": "Entertainment & TV magazines"
        },
        {
          "label": "Fashion, Style or Beauty magazines"
        },
        {
          "label": "Financial & Business magazines"
        },
        {
          "label": "Health, Fitness or Sports magazines"
        },
        {
          "label": "House & Gardening magazines"
        },
        {
          "label": "Music magazines"
        },
        {
          "label": "Science, Nature or Medical magazines"
        },
        {
          "label": "Technology magazines"
        },
        {
          "label": "Teen magazines"
        },
        {
          "label": "Travel magazines"
        },
        {
          "label": "Other weekly/monthly magazines"
        },
        {
          "label": "I don't read newspapers or magazines"
        }
      ]
    },
    {
      "key": "standard_smoking_1",
      "title": "STANDARD_SMOKING",
      "question": "Do you smoke?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "No, I don't smoke but use a vape/electronic cigarettes"
        },
        {
          "label": "Yes, I smoke"
        },
        {
          "label": "Yes, I smoke now and then"
        },
        {
          "label": "Yes, I smoke but I'm planning to quit"
        },
        {
          "label": "No, I don't smoke"
        },
        {
          "label": "No, I don’t smoke, but use other tobacco products"
        }
      ]
    },
    {
      "key": "standard_cigarette_frequency_1",
      "title": "STANDARD_CIGARETTE_FREQUENCY",
      "question": "On average, how many cigarettes do you smoke in a day?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "1 to 3 cigarettes"
        },
        {
          "label": "4 to 6 cigarettes"
        },
        {
          "label": "7 to 10 cigarettes"
        },
        {
          "label": "More than 10 cigarettes"
        },
        {
          "label": "I don't smoke cigarettes"
        },
        {
          "label": "Less than one a day"
        }
      ]
    },
    {
      "key": "standard_smoking_quit_type_1",
      "title": "STANDARD_SMOKING_QUIT_TYPE",
      "question": "Have you tried to quit smoking using any of these products/methods?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Acupuncture"
        },
        {
          "label": "Buproprion"
        },
        {
          "label": "Chamomille"
        },
        {
          "label": "Chantix/Champix"
        },
        {
          "label": "Cold Turkey"
        },
        {
          "label": "Inhalers"
        },
        {
          "label": "Kava"
        },
        {
          "label": "Nicoderm CQ"
        },
        {
          "label": "Nicotine Anonymous"
        },
        {
          "label": "Nicotine gum"
        },
        {
          "label": "Nicotine lozenge"
        },
        {
          "label": "Nicotine Patch"
        },
        {
          "label": "Nicotine replacement therapy"
        },
        {
          "label": "Smoking cessation"
        },
        {
          "label": "Transdermal patch"
        },
        {
          "label": "Wellbutrin"
        },
        {
          "label": "Other products/methods"
        },
        {
          "label": "I don't smoke/haven't tried to quit"
        }
      ]
    },
    {
      "key": "standard_eyewear_1",
      "title": "STANDARD_EYEWEAR",
      "question": "Do you use glasses or contact lenses?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Glasses"
        },
        {
          "label": "Contact lenses"
        },
        {
          "label": "Both Glasses and Contact lenses"
        },
        {
          "label": "I don't use Glasses/Contact lenses"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_hotel_type_1",
      "title": "STANDARD_HOTEL_TYPE",
      "question": "Of these hotel chains, which one(s) have you stayed at during the last 12 months?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "1 star hotel"
        },
        {
          "label": "2 star hotel"
        },
        {
          "label": "3 star hotel"
        },
        {
          "label": "4 star hotel"
        },
        {
          "label": "5 star hotel"
        },
        {
          "label": "Bed and Breakfast"
        },
        {
          "label": "I have not stayed at a hotel in the last 12 months"
        },
        {
          "label": "Other"
        },
        {
          "label": "Better than a 5 star hotel"
        }
      ]
    },
    {
      "key": "standard_countries_visited_1",
      "title": "STANDARD_COUNTRIES_VISITED",
      "question": "Which of the following countries/regions have you travelled to in the last 12 months?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "North America"
        },
        {
          "label": "Central America"
        },
        {
          "label": "South America"
        },
        {
          "label": "Asia"
        },
        {
          "label": "Australia or the rest of Oceania"
        },
        {
          "label": "Europe"
        },
        {
          "label": "Middle East"
        },
        {
          "label": "I haven't traveled abroad in the last 12 months"
        },
        {
          "label": "Africa"
        }
      ]
    },
    {
      "key": "standard_international_airlines_1",
      "title": "STANDARD_INTERNATIONAL_AIRLINES",
      "question": "Which international airlines have you flown with during the last 12 months?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "None of the above"
        },
        {
          "label": "Aegean Aviation"
        },
        {
          "label": "Aer Lingus"
        },
        {
          "label": "Aero Asia"
        },
        {
          "label": "Aeroflot"
        },
        {
          "label": "Aerolineas Argentinas"
        },
        {
          "label": "Aeromexico"
        },
        {
          "label": "Air Algerie"
        },
        {
          "label": "Air Berlin"
        },
        {
          "label": "Air Canada"
        },
        {
          "label": "Air China"
        },
        {
          "label": "Air Europa"
        },
        {
          "label": "Air France"
        },
        {
          "label": "Air India"
        },
        {
          "label": "Air New Zealand"
        },
        {
          "label": "Air One"
        },
        {
          "label": "AirAsia"
        },
        {
          "label": "All Nippon"
        },
        {
          "label": "Austrian Airlines Group"
        },
        {
          "label": "British Airways"
        },
        {
          "label": "Cathay Pacific"
        },
        {
          "label": "China Airlines"
        },
        {
          "label": "easyJet"
        },
        {
          "label": "EgyptAir"
        },
        {
          "label": "El Al"
        },
        {
          "label": "Emirates"
        },
        {
          "label": "EVA Air"
        },
        {
          "label": "Finnair Group"
        },
        {
          "label": "Japan Airlines"
        },
        {
          "label": "Kenya Airways"
        },
        {
          "label": "Kingfisher Red"
        },
        {
          "label": "KLM"
        },
        {
          "label": "Korean Air"
        },
        {
          "label": "LAN Airlines"
        },
        {
          "label": "Lufthansa"
        },
        {
          "label": "Mexican de Aviacion"
        },
        {
          "label": "Mexicana"
        },
        {
          "label": "Norwegian"
        },
        {
          "label": "Olympic Airlines"
        },
        {
          "label": "Philippine Airlines"
        },
        {
          "label": "Qantas Airways"
        },
        {
          "label": "Royal Jordanian"
        },
        {
          "label": "Ryanair"
        },
        {
          "label": "Saudi Arabian Airlines"
        },
        {
          "label": "Scandinavian Airlines (SAS)"
        },
        {
          "label": "Singapore Airlines"
        },
        {
          "label": "Skywest Airlines"
        },
        {
          "label": "South African Airways"
        },
        {
          "label": "Swissair"
        },
        {
          "label": "Tunisair"
        },
        {
          "label": "Volaris"
        },
        {
          "label": "Other"
        }
      ]
    },
    {
      "key": "standard_gaming_type_1",
      "title": "STANDARD_GAMING_TYPE",
      "question": "What kind(s) of video/computer games do you play?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "First Person Shooter/Action (e.g. Call of Duty)"
        },
        {
          "label": "3rd Person Shooter/Action (e.g. Gears of War)"
        },
        {
          "label": "3rd Person Adventure (e.g. Super Mario Galaxy)"
        },
        {
          "label": "Point & Click Adventure (e.g. Myst)"
        },
        {
          "label": "Life Simulations (e.g. The Sims)"
        },
        {
          "label": "Music and Dance (e.g. Rockband)"
        },
        {
          "label": "Sports (e.g. FIFA)"
        },
        {
          "label": "Real Time Strategy/RTS (e.g. Command & Conquer)"
        },
        {
          "label": "Role Playing Game/RPG (e.g. Final Fantasy)"
        },
        {
          "label": "Massively Multiplayer Online/MMO (e.g. Warcraft)"
        },
        {
          "label": "Vehicle Racing (e.g. Need for Speed)"
        },
        {
          "label": "Flight Simulation (e.g. MS Flight Simulator)"
        },
        {
          "label": "Fighting (e.g. Street Fighter)"
        },
        {
          "label": "Puzzle (e.g. Professor Layton)"
        },
        {
          "label": "Party Games (e.g. Wii Sports)"
        },
        {
          "label": "Casual (e.g. Facebook games)"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_hours_1",
      "title": "STANDARD_GAMING_HOURS",
      "question": "How many hours per week do you spend playing video/computer games?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than 1 hour"
        },
        {
          "label": "1 to 3 hours"
        },
        {
          "label": "4 to 10 hours"
        },
        {
          "label": "11 to 15 hours"
        },
        {
          "label": "16 to 20 hours"
        },
        {
          "label": "21 to 25 hours"
        },
        {
          "label": "More than 25 hours"
        },
        {
          "label": "None"
        }
      ]
    },
    {
      "key": "standard_gaming_partners_1",
      "title": "STANDARD_GAMING_PARTNERS",
      "question": "How do you play video/computer games?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Alone"
        },
        {
          "label": "With others in the same room/house"
        },
        {
          "label": "With others through an Internet connection"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_platforms_1_2",
      "title": "STANDARD_GAMING_PLATFORMS",
      "question": "Which gaming platforms do you regularly use?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Microsoft Xbox One"
        },
        {
          "label": "Nintendo Switch"
        },
        {
          "label": "Sony PlayStation 4"
        },
        {
          "label": "Windows based desktop/laptop"
        },
        {
          "label": "Apple based desktop/laptop"
        },
        {
          "label": "Apple based mobile device (iPod/iPad/iPhone)"
        },
        {
          "label": "Microsoft Xbox"
        },
        {
          "label": "Microsoft Xbox 360"
        },
        {
          "label": "Nintendo DS/Lite"
        },
        {
          "label": "Nintendo DSI/DSI XL"
        },
        {
          "label": "Nintendo 3DS"
        },
        {
          "label": "Nintendo Game Boy Advance/SP"
        },
        {
          "label": "Nintendo Game Boy/Color"
        },
        {
          "label": "Nintendo 64"
        },
        {
          "label": "Nintendo GameCube"
        },
        {
          "label": "Nintendo Wii"
        },
        {
          "label": "Sega Dreamcast"
        },
        {
          "label": "Sony PlayStation"
        },
        {
          "label": "Sony PlayStation 2"
        },
        {
          "label": "Sony PlayStation 3/Slim"
        },
        {
          "label": "Sony PSP"
        },
        {
          "label": "Sony PSP Go"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_devices_1_2",
      "title": "STANDARD_GAMING_DEVICE",
      "question": "Which of the following devices do you use to play games?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Games Console"
        },
        {
          "label": "Computer or Laptop"
        },
        {
          "label": "Portable Gaming Device"
        },
        {
          "label": "Cellphone/Smartphone or other Handheld Organizer"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't play video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_purchase_1",
      "title": "STANDARD_GAMING_PURCHASE",
      "question": "On average, how many computer/video games a month do you purchase?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than 1 game"
        },
        {
          "label": "1 to 2 games"
        },
        {
          "label": "3 to 5 games"
        },
        {
          "label": "6 to 8 games"
        },
        {
          "label": "9 to 10 games"
        },
        {
          "label": "More than 10 games"
        },
        {
          "label": "I don't buy any video/computer games"
        }
      ]
    },
    {
      "key": "standard_gaming_online_1",
      "title": "STANDARD_GAMING_ONLINE",
      "question": "Do you play video games with others online? (e.g. Xbox Live or World of Warcraft)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No, I don't"
        }
      ]
    },
    {
      "key": "standard_flight_purpose_1",
      "title": "STANDARD_FLIGHT_PURPOSE",
      "question": "For which purposes do you travel by plane?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Business"
        },
        {
          "label": "Leisure"
        },
        {
          "label": "Both, Leisure and Business"
        },
        {
          "label": "Neither, I don't travel by plane"
        }
      ]
    },
    {
      "key": "standard_flight_destination_1",
      "title": "STANDARD_FLIGHT_DESTINATION",
      "question": "When you fly, which types of flights do you take?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Domestic"
        },
        {
          "label": "International"
        },
        {
          "label": "Both domestic and international"
        },
        {
          "label": "Neither, I don't travel by plane"
        }
      ]
    },
    {
      "key": "standard_domestic_airlines_1",
      "title": "STANDARD_DOMESTIC_AIRLINES",
      "question": "Which domestic airlines have you flown with during the last 12 months?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "AirTran"
        },
        {
          "label": "Alaska Airlines"
        },
        {
          "label": "American Airlines"
        },
        {
          "label": "Continental Airlines"
        },
        {
          "label": "Delta Air Lines"
        },
        {
          "label": "Jet Blue"
        },
        {
          "label": "Northwest Airlines"
        },
        {
          "label": "Southwest Airlines"
        },
        {
          "label": "United Airlines"
        },
        {
          "label": "US Airways"
        },
        {
          "label": "Virgin Atlantic"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't travel by plane"
        }
      ]
    },
    {
      "key": "cint_6259",
      "title": "Standard_Internet_Frequency",
      "question": "How often do you go online on a computer (desktop, laptop, netbook, or tablet)? This includes access to the Internet from home, work, or elsewhere (including weekdays and weekends).",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Several times a day"
        },
        {
          "label": "At least daily"
        },
        {
          "label": "At least weekly"
        },
        {
          "label": "At least monthly"
        },
        {
          "label": "Less than monthly"
        },
        {
          "label": "Never"
        }
      ]
    }
  ],
  "hobbies": [
    {
      "key": "standard_hobbies_1",
      "title": "STANDARD_HOBBIES",
      "question": "What are your hobbies and interests?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Arts and crafts"
        },
        {
          "label": "Boating"
        },
        {
          "label": "Camping"
        },
        {
          "label": "Cooking"
        },
        {
          "label": "Extreme sports"
        },
        {
          "label": "Golf"
        },
        {
          "label": "Health and fitness"
        },
        {
          "label": "Gardening"
        },
        {
          "label": "Horses"
        },
        {
          "label": "Hunting/Fishing"
        },
        {
          "label": "Interior decorating/Renovating"
        },
        {
          "label": "Motor caravaning"
        },
        {
          "label": "Participating in athletics"
        },
        {
          "label": "Playing music"
        },
        {
          "label": "Playing video/computer games"
        },
        {
          "label": "Reading"
        },
        {
          "label": "Skiing"
        },
        {
          "label": "Technology/Computers"
        },
        {
          "label": "Travel"
        },
        {
          "label": "Watching sports on TV"
        },
        {
          "label": "Other"
        }
      ]
    },
    {
      "key": "standard_movie_frequency_1",
      "title": "STANDARD_MOVIE_FREQUENCY",
      "question": "How often do you go to the movie theater?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than once a month"
        },
        {
          "label": "One time per month"
        },
        {
          "label": "Two times per month"
        },
        {
          "label": "Three times per month"
        },
        {
          "label": "Four times per month"
        },
        {
          "label": "Five or more times per month"
        },
        {
          "label": "I don't go to movie theaters"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_movie_genre_1",
      "title": "STANDARD_MOVIE_GENRE",
      "question": "What kinds of movies do you watch when you go to the movie theater?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Action"
        },
        {
          "label": "Animated"
        },
        {
          "label": "Children's films"
        },
        {
          "label": "Comedy"
        },
        {
          "label": "Documentary"
        },
        {
          "label": "Drama"
        },
        {
          "label": "Dramedy"
        },
        {
          "label": "Foreign/Artistic/Cultural"
        },
        {
          "label": "Horror"
        },
        {
          "label": "Musicals"
        },
        {
          "label": "Mystery"
        },
        {
          "label": "Science Fiction"
        },
        {
          "label": "Thriller"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't go to movie theaters"
        }
      ]
    },
    {
      "key": "standard_movie_home_watching_1",
      "title": "STANDARD_MOVIE_HOME_WATCHING",
      "question": "How frequently do you rent or download movies for home viewing (on average)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than once a month"
        },
        {
          "label": "One time per month"
        },
        {
          "label": "Two times per month"
        },
        {
          "label": "Three times per month"
        },
        {
          "label": "Four times per month"
        },
        {
          "label": "Five or more times per month"
        },
        {
          "label": "I don't rent or download movies"
        }
      ]
    },
    {
      "key": "standard_exercise_hours_1",
      "title": "STANDARD_EXERCISE_HOURS",
      "question": "How many hours a week do you exercise/participate in sports?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than one hour per week"
        },
        {
          "label": "1 to 2 hours per week"
        },
        {
          "label": "3 to 4 hours per week"
        },
        {
          "label": "5 to 6 hours per week"
        },
        {
          "label": "7 to 8 hours per week"
        },
        {
          "label": "9 to 10 hours per week"
        },
        {
          "label": "11 hours or more per week"
        },
        {
          "label": "I don't exercise/participate in any sports"
        }
      ]
    },
    {
      "key": "standard_sports_1",
      "title": "STANDARD_SPORTS",
      "question": "What sports do you regularly participate in?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Archery"
        },
        {
          "label": "Badminton"
        },
        {
          "label": "Baseball"
        },
        {
          "label": "Basketball"
        },
        {
          "label": "Bicycling"
        },
        {
          "label": "Canoeing or Kayaking"
        },
        {
          "label": "Cricket"
        },
        {
          "label": "Fishing"
        },
        {
          "label": "Football"
        },
        {
          "label": "Golf"
        },
        {
          "label": "Hiking"
        },
        {
          "label": "Hockey - field"
        },
        {
          "label": "Hockey - ice"
        },
        {
          "label": "Hunting"
        },
        {
          "label": "Jogging"
        },
        {
          "label": "Raquetball"
        },
        {
          "label": "Rock Climbing"
        },
        {
          "label": "Rowing"
        },
        {
          "label": "Rugby"
        },
        {
          "label": "Sailing"
        },
        {
          "label": "Skate boarding"
        },
        {
          "label": "Skiing - cross country"
        },
        {
          "label": "Skiing - downhill"
        },
        {
          "label": "Snowboarding"
        },
        {
          "label": "Soccer"
        },
        {
          "label": "Squash"
        },
        {
          "label": "Swimming"
        },
        {
          "label": "Tennis"
        },
        {
          "label": "Wrestling"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't participate regularly in sports"
        }
      ]
    },
    {
      "key": "standard_gambling_1",
      "title": "STANDARD_GAMBLING",
      "question": "What kind of gambling do you participate in?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Online sports betting"
        },
        {
          "label": "Online lottery/scratchcard"
        },
        {
          "label": "Online poker/casino gaming"
        },
        {
          "label": "Offline sports betting"
        },
        {
          "label": "Offline lottery/scratchcard"
        },
        {
          "label": "Bingo"
        },
        {
          "label": "Casino poker/BlackJack/Roulette/etc"
        },
        {
          "label": "Casino Slot Machines"
        },
        {
          "label": "Horse Track Betting"
        },
        {
          "label": "Car Race Betting"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't gamble at all"
        }
      ]
    },
    {
      "key": "standard_electronics_1",
      "title": "STANDARD_ELECTRONICS",
      "question": "Which of the following electronic products do you own?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Smart home device (e.g. Alexa, Google Home, Nest)"
        },
        {
          "label": "Blu-ray/DVD player"
        },
        {
          "label": "Flat Screen TV"
        },
        {
          "label": "3D TV"
        },
        {
          "label": "Portable game console (e.g. Sony PSP GO)"
        },
        {
          "label": "Stationary game console (e.g. Nintendo Wii)"
        },
        {
          "label": "Video Camera/Camcorder"
        },
        {
          "label": "Digital Camera"
        },
        {
          "label": "Digital SLR Camera"
        },
        {
          "label": "PC/Mac stationary or desktop"
        },
        {
          "label": "PC/Mac laptop or portable"
        },
        {
          "label": "Cell Phone"
        },
        {
          "label": "Cordless Phone"
        },
        {
          "label": "MP3 player/iPod"
        },
        {
          "label": "Projector"
        },
        {
          "label": "Scanner"
        },
        {
          "label": "Cable TV/Satellite TV"
        },
        {
          "label": "Digital TV receiver"
        },
        {
          "label": "Printer"
        },
        {
          "label": "Multi-purpose printer (fax, printer, phone, etc.)"
        },
        {
          "label": "Home Network/Wireless Internet"
        },
        {
          "label": "Surround System/Home Cinema"
        },
        {
          "label": "Digital Media Receiver (e.g. Apple TV, Vudu)"
        },
        {
          "label": "Tablet (e.g. iPad)"
        },
        {
          "label": "E-book reader (e.g. Kindle)"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_purchase_category_1",
      "title": "STANDARD_PURCHASE_CATEGORY",
      "question": "Which of the following categories have you purchased in the past 12 months?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Accessories"
        },
        {
          "label": "Beauty and Cosmetics"
        },
        {
          "label": "Children's Apparel"
        },
        {
          "label": "Electronics and Tech Accessories"
        },
        {
          "label": "Footwear"
        },
        {
          "label": "Gifts"
        },
        {
          "label": "Handbags"
        },
        {
          "label": "Housewares"
        },
        {
          "label": "Jewelry"
        },
        {
          "label": "Junior's Apparel"
        },
        {
          "label": "Luggage and Travel"
        },
        {
          "label": "Men's Apparel"
        },
        {
          "label": "Sporting Goods"
        },
        {
          "label": "Underwear"
        },
        {
          "label": "Women's Apparel"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_diet_1",
      "title": "STANDARD_DIET",
      "question": "Do you adhere to one or more of the following diets or dietary restrictions?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Gluten-free diet"
        },
        {
          "label": "Halal"
        },
        {
          "label": "Kosher"
        },
        {
          "label": "Low carb"
        },
        {
          "label": "Low fat"
        },
        {
          "label": "Organic and/or no processed food diet"
        },
        {
          "label": "Other weight loss diet"
        },
        {
          "label": "Vegan diet"
        },
        {
          "label": "Vegetarian diet"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "cint_105014",
      "title": "STANDARD_GROCERY_STORES_US",
      "question": "Which of the following grocery stores do you regularly shop at?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Aldi"
        },
        {
          "label": "Albertsons"
        },
        {
          "label": "Costco"
        },
        {
          "label": "Food Lion"
        },
        {
          "label": "Giant"
        },
        {
          "label": "H-E-B"
        },
        {
          "label": "Kroger"
        },
        {
          "label": "Meijer"
        },
        {
          "label": "Publix"
        },
        {
          "label": "Safeway"
        },
        {
          "label": "Sam’s Club"
        },
        {
          "label": "Save-A-Lot"
        },
        {
          "label": "ShopRite"
        },
        {
          "label": "Sprouts Farmers market"
        },
        {
          "label": "Trader Joe’s"
        },
        {
          "label": "Vons"
        },
        {
          "label": "Walmart Supercenter"
        },
        {
          "label": "Whole Foods"
        },
        {
          "label": "Winn-Dixie"
        },
        {
          "label": "Other grocery store"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "cint_133831",
      "title": "Beverage_Regularity_Soft",
      "question": "Which of the following non-alcoholic beverages do you regularly consume?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Bottled Water"
        },
        {
          "label": "Coffee"
        },
        {
          "label": "Juice"
        },
        {
          "label": "Soft Drinks"
        },
        {
          "label": "Tea"
        },
        {
          "label": "Other"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "cint_133844",
      "title": "Beverage_Regularity_Alcohol",
      "question": "Which of the following alcoholic beverages do you regularly consume?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Beer"
        },
        {
          "label": "Champagne"
        },
        {
          "label": "Liquor"
        },
        {
          "label": "Wine"
        },
        {
          "label": "Other"
        },
        {
          "label": "I do not consume alcohol"
        },
        {
          "label": "None of the above"
        }
      ]
    }
  ],
  "auto": [
    {
      "key": "standard_car_use_1",
      "title": "STANDARD_CAR_USE",
      "question": "Do you drive a car regularly?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes, I own a car/cars"
        },
        {
          "label": "Yes, I have access to a car/cars"
        },
        {
          "label": "Yes, I lease/have a company car"
        },
        {
          "label": "No, I don't have access to a car"
        }
      ]
    },
    {
      "key": "standard_auto_decision_maker_1",
      "title": "STANDARD_AUTO_DECISION_MAKER",
      "question": "Are you the primary decision maker in your household for automotive-related purchases?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "I contribute equally in automotive decisions"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "standard_auto_brands_1",
      "title": "STANDARD_AUTO_BRANDS",
      "question": "If you own/lease a car(s), which brand(s) are they?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Acura"
        },
        {
          "label": "Alfa Romeo"
        },
        {
          "label": "Aston Martin"
        },
        {
          "label": "Audi"
        },
        {
          "label": "Bentley"
        },
        {
          "label": "BMW"
        },
        {
          "label": "Buick"
        },
        {
          "label": "Cadillac"
        },
        {
          "label": "Chevrolet"
        },
        {
          "label": "Chrysler"
        },
        {
          "label": "Dodge"
        },
        {
          "label": "Ferrari"
        },
        {
          "label": "Fiat"
        },
        {
          "label": "Ford"
        },
        {
          "label": "Genesis"
        },
        {
          "label": "GMC"
        },
        {
          "label": "Honda"
        },
        {
          "label": "Hummer"
        },
        {
          "label": "Hyundai"
        },
        {
          "label": "Infiniti"
        },
        {
          "label": "Isuzu"
        },
        {
          "label": "Jaguar"
        },
        {
          "label": "Jeep"
        },
        {
          "label": "Kia"
        },
        {
          "label": "Lamborghini"
        },
        {
          "label": "Land Rover"
        },
        {
          "label": "Lexus"
        },
        {
          "label": "Lincoln"
        },
        {
          "label": "Maserati"
        },
        {
          "label": "Mazda"
        },
        {
          "label": "McLaren"
        },
        {
          "label": "Mercedes"
        },
        {
          "label": "Mercury"
        },
        {
          "label": "MG"
        },
        {
          "label": "Mini"
        },
        {
          "label": "Mitsubishi"
        },
        {
          "label": "Nissan"
        },
        {
          "label": "Pontiac"
        },
        {
          "label": "Porsche"
        },
        {
          "label": "Ram"
        },
        {
          "label": "Rolls Royce"
        },
        {
          "label": "Rover"
        },
        {
          "label": "Saab"
        },
        {
          "label": "Saturn"
        },
        {
          "label": "Scion"
        },
        {
          "label": "Smart"
        },
        {
          "label": "Subaru"
        },
        {
          "label": "Suzuki"
        },
        {
          "label": "Tesla"
        },
        {
          "label": "Toyota"
        },
        {
          "label": "Volkswagen"
        },
        {
          "label": "Volvo"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't own/lease a car"
        }
      ]
    },
    {
      "key": "standard_auto_type_1",
      "title": "STANDARD_AUTO_TYPE",
      "question": "How would you describe the vehicle(s) you own/lease?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Micro/City Car (e.g. Smart Fortwo)"
        },
        {
          "label": "Sub Compact (e.g. Toyota Yaris)"
        },
        {
          "label": "Compact Sedan/Stationwagon/Hatch (e.g. VW Golf)"
        },
        {
          "label": "Mid Size (e.g. Mazda 6)"
        },
        {
          "label": "Full size Sedan/Stationwagon/Hatch (e.g. Toyota Avalon)"
        },
        {
          "label": "Luxury/Prestige (e.g. BMW/Mercedes)"
        },
        {
          "label": "Hybrid/Electric/Biogas (e.g. Toyota Prius)"
        },
        {
          "label": "Sports/Performance Car (e.g. Audi TT)"
        },
        {
          "label": "MPV/Minivan (e.g. Dodge Caravan)"
        },
        {
          "label": "SUV/Cross Over/4x4 (e.g. Honda CR-V)"
        },
        {
          "label": "Pick up (e.g. Ford F-150)"
        },
        {
          "label": "Van (e.g. Ford E-Series)"
        },
        {
          "label": "RV/Motor Home or Camper Van"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't own/lease a car"
        }
      ]
    },
    {
      "key": "standard_auto_manufacture_date_1",
      "title": "STANDARD_AUTO_MANUFACTURE_DATE",
      "question": "What year was your main vehicle (owned or leased) manufactured?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Before 1995"
        },
        {
          "label": "1995"
        },
        {
          "label": "1996"
        },
        {
          "label": "1997"
        },
        {
          "label": "1998"
        },
        {
          "label": "1999"
        },
        {
          "label": "2000"
        },
        {
          "label": "2001"
        },
        {
          "label": "2002"
        },
        {
          "label": "2003"
        },
        {
          "label": "2004"
        },
        {
          "label": "2005"
        },
        {
          "label": "2006"
        },
        {
          "label": "2007"
        },
        {
          "label": "2008"
        },
        {
          "label": "2009"
        },
        {
          "label": "2010"
        },
        {
          "label": "2011"
        },
        {
          "label": "2012"
        },
        {
          "label": "2013"
        },
        {
          "label": "2014"
        },
        {
          "label": "2015"
        },
        {
          "label": "2016"
        },
        {
          "label": "2017"
        },
        {
          "label": "2018"
        },
        {
          "label": "2019"
        },
        {
          "label": "2020"
        },
        {
          "label": "I don't own/lease a car"
        }
      ]
    },
    {
      "key": "standard_auto_purchase_date_1",
      "title": "STANDARD_AUTO_PURCHASE_DATE",
      "question": "In which year did you purchase/lease your main vehicle?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Before 1995"
        },
        {
          "label": "I don't own/lease a car"
        },
        {
          "label": "1995"
        },
        {
          "label": "1996"
        },
        {
          "label": "1997"
        },
        {
          "label": "1998"
        },
        {
          "label": "1999"
        },
        {
          "label": "2000"
        },
        {
          "label": "2001"
        },
        {
          "label": "2002"
        },
        {
          "label": "2003"
        },
        {
          "label": "2004"
        },
        {
          "label": "2005"
        },
        {
          "label": "2006"
        },
        {
          "label": "2007"
        },
        {
          "label": "2008"
        },
        {
          "label": "2009"
        },
        {
          "label": "2010"
        },
        {
          "label": "2011"
        },
        {
          "label": "2012"
        },
        {
          "label": "2013"
        },
        {
          "label": "2014"
        },
        {
          "label": "2015"
        },
        {
          "label": "2016"
        },
        {
          "label": "2017"
        },
        {
          "label": "2018"
        },
        {
          "label": "2019"
        },
        {
          "label": "2020"
        },
        {
          "label": "2021"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_auto_purchase_type_1",
      "title": "STANDARD_AUTO_PURCHASE_TYPE",
      "question": "Did you purchase/lease your primary vehicle new or used?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "New"
        },
        {
          "label": "Used"
        },
        {
          "label": "I don't own/lease a car"
        }
      ]
    },
    {
      "key": "standard_auto_motorcycle_1",
      "title": "STANDARD_AUTO_MOTORCYCLE",
      "question": "Do you own a motorcycle?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "standard_car_model_us_1",
      "title": "STANDARD_CAR_MODEL_US",
      "question": "Please select the model of the car you own.",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Acura ILX"
        },
        {
          "label": "Acura MDX"
        },
        {
          "label": "Acura NSX"
        },
        {
          "label": "Acura RDX"
        },
        {
          "label": "Acura Rl Sedan"
        },
        {
          "label": "Acura RLX Sedan"
        },
        {
          "label": "Acura RSX Coupe"
        },
        {
          "label": "Acura Tl Sedan"
        },
        {
          "label": "Acura TLX Sedan"
        },
        {
          "label": "Acura TSX Sedan"
        },
        {
          "label": "Alfa Romeo 4C"
        },
        {
          "label": "Alfa Romeo Guilia"
        },
        {
          "label": "Audi A3 Wagon/5-Door"
        },
        {
          "label": "Audi A4 Coupe/Convertible"
        },
        {
          "label": "Audi A4 Sedan"
        },
        {
          "label": "Audi A5/S5 Sedan"
        },
        {
          "label": "Audi A6 Sedan"
        },
        {
          "label": "Audi A7/S7 Sedan"
        },
        {
          "label": "Audi A8 Sedan"
        },
        {
          "label": "Audi Q3"
        },
        {
          "label": "Audi Q5"
        },
        {
          "label": "Audi Q7"
        },
        {
          "label": "Audi Q8"
        },
        {
          "label": "Audi R8"
        },
        {
          "label": "Audi TT"
        },
        {
          "label": "BMW 2-Series"
        },
        {
          "label": "BMW 3-Series Convertible"
        },
        {
          "label": "BMW 3-Series Coupe"
        },
        {
          "label": "BMW 3-Series Sedan"
        },
        {
          "label": "BMW 3-Series Wagon"
        },
        {
          "label": "BMW 4-Series"
        },
        {
          "label": "BMW 5-Series Sedan"
        },
        {
          "label": "BMW 5-Series Wagon"
        },
        {
          "label": "BMW 6-Series"
        },
        {
          "label": "BMW 7-Series Sedan"
        },
        {
          "label": "BMW i3"
        },
        {
          "label": "BMW i8"
        },
        {
          "label": "BMW X2"
        },
        {
          "label": "BMW X3"
        },
        {
          "label": "BMW X4"
        },
        {
          "label": "BMW X5"
        },
        {
          "label": "BMW X6"
        },
        {
          "label": "Buick Cascada"
        },
        {
          "label": "Buick Enclave"
        },
        {
          "label": "Buick Encore"
        },
        {
          "label": "Buick Evision"
        },
        {
          "label": "Buick Lacrosse Sedan"
        },
        {
          "label": "Buick Lesabre Sedan"
        },
        {
          "label": "Buick Lucerne Sedan"
        },
        {
          "label": "Buick Regal"
        },
        {
          "label": "Buick Rendezvous"
        },
        {
          "label": "Buick Terraza"
        },
        {
          "label": "Buick Verano"
        },
        {
          "label": "Cadilac XTS"
        },
        {
          "label": "Cadillac ATS"
        },
        {
          "label": "Cadillac CT6"
        },
        {
          "label": "Cadillac CTS Coupe"
        },
        {
          "label": "Cadillac CTS Sedan"
        },
        {
          "label": "Cadillac Deville Sedan"
        },
        {
          "label": "Cadillac DTS Sedan"
        },
        {
          "label": "Cadillac ELR"
        },
        {
          "label": "Cadillac Escalade"
        },
        {
          "label": "Cadillac Escalade ESV"
        },
        {
          "label": "Cadillac Escalade Ext"
        },
        {
          "label": "Cadillac SRX"
        },
        {
          "label": "Cadillac STS Sedan"
        },
        {
          "label": "Cadillac XT5"
        },
        {
          "label": "Chevrolet Avalanche Crew Cab"
        },
        {
          "label": "Chevrolet Aveo Sedan"
        },
        {
          "label": "Chevrolet Aveo Wagon/5-Door"
        },
        {
          "label": "Chevrolet Bolt"
        },
        {
          "label": "Chevrolet Camaro"
        },
        {
          "label": "Chevrolet Caprice"
        },
        {
          "label": "Chevrolet City Express"
        },
        {
          "label": "Chevrolet Cobalt Coupe"
        },
        {
          "label": "Chevrolet Cobalt Sedan"
        },
        {
          "label": "Chevrolet Colorado Crew Cab"
        },
        {
          "label": "Chevrolet Colorado Ext Cab"
        },
        {
          "label": "Chevrolet Colorado Reg Cab"
        },
        {
          "label": "Chevrolet Corvette"
        },
        {
          "label": "Chevrolet Equinox"
        },
        {
          "label": "Chevrolet Express Van"
        },
        {
          "label": "Chevrolet HHR"
        },
        {
          "label": "Chevrolet Impala Sedan"
        },
        {
          "label": "Chevrolet Malibu Sedan"
        },
        {
          "label": "Chevrolet Malibu Wagon/5-Door"
        },
        {
          "label": "Chevrolet Monte Carlo Coupe"
        },
        {
          "label": "Chevrolet Silverado Crew Cab"
        },
        {
          "label": "Chevrolet Silverado Ext Cab"
        },
        {
          "label": "Chevrolet Silverado Reg Cab"
        },
        {
          "label": "Chevrolet Sonic"
        },
        {
          "label": "Chevrolet Spark"
        },
        {
          "label": "Chevrolet SS"
        },
        {
          "label": "Chevrolet Suburban"
        },
        {
          "label": "Chevrolet Tahoe"
        },
        {
          "label": "Chevrolet Trailblazer"
        },
        {
          "label": "Chevrolet Trailblazer Ext"
        },
        {
          "label": "Chevrolet Traverse"
        },
        {
          "label": "Chevrolet Trax"
        },
        {
          "label": "Chevrolet Uplander"
        },
        {
          "label": "Chrysler 200"
        },
        {
          "label": "Chrysler 300/300M Sedan"
        },
        {
          "label": "Chrysler Aspen"
        },
        {
          "label": "Chrysler Pacifica"
        },
        {
          "label": "Chrysler PT Cruiser"
        },
        {
          "label": "Chrysler Sebring Convertible"
        },
        {
          "label": "Chrysler Sebring Sedan"
        },
        {
          "label": "Chrysler Town & Country"
        },
        {
          "label": "Dodge Avenger Sedan"
        },
        {
          "label": "Dodge Caliber Wagon/5-Door"
        },
        {
          "label": "Dodge Caravan"
        },
        {
          "label": "Dodge Challenger"
        },
        {
          "label": "Dodge Charger Sedan"
        },
        {
          "label": "Dodge Dakota Crew Cab"
        },
        {
          "label": "Dodge Dakota Ext Cab"
        },
        {
          "label": "Dodge Dart"
        },
        {
          "label": "Dodge Durango"
        },
        {
          "label": "Dodge Journey"
        },
        {
          "label": "Dodge Magnum Wagon/5-Door"
        },
        {
          "label": "Dodge Neon Coupe"
        },
        {
          "label": "Dodge Neon Sedan"
        },
        {
          "label": "Dodge Nitro"
        },
        {
          "label": "Dodge Ram Crew Cab"
        },
        {
          "label": "Dodge Ram Extended Cab"
        },
        {
          "label": "Dodge Ram Reg Cab"
        },
        {
          "label": "Dodge Viper"
        },
        {
          "label": "Fiat 500"
        },
        {
          "label": "Fiat 500L"
        },
        {
          "label": "Fiat 500X"
        },
        {
          "label": "Fiat Spider"
        },
        {
          "label": "Ford C-MAX"
        },
        {
          "label": "Ford E-Series Van"
        },
        {
          "label": "Ford EcoSport"
        },
        {
          "label": "Ford Edge"
        },
        {
          "label": "Ford Escape"
        },
        {
          "label": "Ford Excursion"
        },
        {
          "label": "Ford Expedition"
        },
        {
          "label": "Ford Explorer"
        },
        {
          "label": "Ford Explorer Sport Trac"
        },
        {
          "label": "Ford F Series Crew Cab"
        },
        {
          "label": "Ford F Series Ext Cab"
        },
        {
          "label": "Ford F Series Reg Cab"
        },
        {
          "label": "Ford Fiesta"
        },
        {
          "label": "Ford Five Hundred Sedan"
        },
        {
          "label": "Ford Flex"
        },
        {
          "label": "Ford Focus Coupe"
        },
        {
          "label": "Ford Focus Sedan"
        },
        {
          "label": "Ford Focus Wagon/5-Door"
        },
        {
          "label": "Ford Freestar"
        },
        {
          "label": "Ford Freestyle"
        },
        {
          "label": "Ford Fusion Sedan"
        },
        {
          "label": "Ford GT"
        },
        {
          "label": "Ford Ranger Crew Cab"
        },
        {
          "label": "Ford Ranger Ext Cab"
        },
        {
          "label": "Ford Ranger Reg Cab"
        },
        {
          "label": "Ford Taurus Sedan"
        },
        {
          "label": "Ford Transit"
        },
        {
          "label": "Ford Transit Connect"
        },
        {
          "label": "Genesis G70"
        },
        {
          "label": "Genesis G80"
        },
        {
          "label": "Genesis G90"
        },
        {
          "label": "GMC Acadia"
        },
        {
          "label": "GMC Canyon Crew Cab"
        },
        {
          "label": "GMC Canyon Ext Cab"
        },
        {
          "label": "GMC Envoy"
        },
        {
          "label": "GMC Envoy Denali"
        },
        {
          "label": "GMC Envoy Xl"
        },
        {
          "label": "GMC Savana"
        },
        {
          "label": "GMC Sierra Crew Cab"
        },
        {
          "label": "GMC Sierra Ext Cab"
        },
        {
          "label": "GMC Sierra Reg Cab"
        },
        {
          "label": "GMC Terrain"
        },
        {
          "label": "GMC Yukon"
        },
        {
          "label": "GMC Yukon Denali"
        },
        {
          "label": "GMC Yukon Denali Xl"
        },
        {
          "label": "GMC Yukon Xl"
        },
        {
          "label": "Honda Accord Coupe"
        },
        {
          "label": "Honda Accord Sedan"
        },
        {
          "label": "Honda Civic Coupe"
        },
        {
          "label": "Honda Civic Sedan"
        },
        {
          "label": "Honda Clarity"
        },
        {
          "label": "Honda CR-V"
        },
        {
          "label": "Honda CR-Z"
        },
        {
          "label": "Honda Crosstour"
        },
        {
          "label": "Honda Element"
        },
        {
          "label": "Honda Fit Wagon/5-Door"
        },
        {
          "label": "Honda HR-V"
        },
        {
          "label": "Honda Insight"
        },
        {
          "label": "Honda Odyssey"
        },
        {
          "label": "Honda Pilot"
        },
        {
          "label": "Honda Ridgeline Crew Cab"
        },
        {
          "label": "Hummer H1"
        },
        {
          "label": "Hummer H2 Sut"
        },
        {
          "label": "Hummer H2 SUV"
        },
        {
          "label": "Hummer H3"
        },
        {
          "label": "Hyundai Accent Coupe"
        },
        {
          "label": "Hyundai Accent Sedan"
        },
        {
          "label": "Hyundai Azera Sedan"
        },
        {
          "label": "Hyundai Elantra Sedan"
        },
        {
          "label": "Hyundai Entourage"
        },
        {
          "label": "Hyundai Equus"
        },
        {
          "label": "Hyundai Genesis Coupe"
        },
        {
          "label": "Hyundai Genesis Sedan"
        },
        {
          "label": "Hyundai Ioniq"
        },
        {
          "label": "Hyundai Kona"
        },
        {
          "label": "Hyundai Nexo"
        },
        {
          "label": "Hyundai Santa Fe"
        },
        {
          "label": "Hyundai Santa Fe Sport"
        },
        {
          "label": "Hyundai Sonata Sedan"
        },
        {
          "label": "Hyundai Tucson"
        },
        {
          "label": "Hyundai Veloster"
        },
        {
          "label": "Hyundai Veracruz"
        },
        {
          "label": "Infiniti FX35"
        },
        {
          "label": "Infiniti G35 Coupe"
        },
        {
          "label": "Infiniti G35 Sedan"
        },
        {
          "label": "Infiniti G37 Coupe"
        },
        {
          "label": "Infiniti G37 Sedan"
        },
        {
          "label": "Infiniti JX"
        },
        {
          "label": "Infiniti M35 Sedan"
        },
        {
          "label": "Infiniti Q50"
        },
        {
          "label": "Infiniti Q60"
        },
        {
          "label": "Infiniti Q70"
        },
        {
          "label": "Infiniti QX30"
        },
        {
          "label": "Infiniti QX50"
        },
        {
          "label": "Infiniti QX56"
        },
        {
          "label": "Infiniti QX60"
        },
        {
          "label": "Infiniti QX70"
        },
        {
          "label": "Infiniti QX80"
        },
        {
          "label": "Jaguar E-Pace"
        },
        {
          "label": "Jaguar F-Pace"
        },
        {
          "label": "Jaguar F-Type"
        },
        {
          "label": "Jaguar Vanden Plas Sedan"
        },
        {
          "label": "Jaguar XE"
        },
        {
          "label": "Jaguar XF"
        },
        {
          "label": "Jaguar XJ LWB Sedan"
        },
        {
          "label": "Jeep Cherokee"
        },
        {
          "label": "Jeep Commander"
        },
        {
          "label": "Jeep Compass"
        },
        {
          "label": "Jeep Grand Cherokee"
        },
        {
          "label": "Jeep Liberty"
        },
        {
          "label": "Jeep Patriot"
        },
        {
          "label": "Jeep Renegade"
        },
        {
          "label": "Jeep Wrangler"
        },
        {
          "label": "Kia Cadenza"
        },
        {
          "label": "Kia Forte"
        },
        {
          "label": "Kia K900"
        },
        {
          "label": "Kia Niro"
        },
        {
          "label": "Kia Optima Sedan"
        },
        {
          "label": "Kia Rio Sedan"
        },
        {
          "label": "Kia Rio Wagon/5-Door"
        },
        {
          "label": "Kia Rondo"
        },
        {
          "label": "Kia Sedona"
        },
        {
          "label": "Kia Sorento"
        },
        {
          "label": "Kia Soul"
        },
        {
          "label": "Kia Spectra Sedan"
        },
        {
          "label": "Kia Sportage"
        },
        {
          "label": "Kia Stinger"
        },
        {
          "label": "Land Rover Discovery"
        },
        {
          "label": "Land Rover Evoque"
        },
        {
          "label": "Land Rover LR3"
        },
        {
          "label": "Land Rover LR4"
        },
        {
          "label": "Land Rover Range Rover"
        },
        {
          "label": "Land Rover Range Rover Sport"
        },
        {
          "label": "Land Rover Velar"
        },
        {
          "label": "Lexus ES Sedan"
        },
        {
          "label": "Lexus GS Sedan"
        },
        {
          "label": "Lexus GX"
        },
        {
          "label": "Lexus IS Sedan"
        },
        {
          "label": "Lexus LC"
        },
        {
          "label": "Lexus LFA"
        },
        {
          "label": "Lexus LS"
        },
        {
          "label": "Lexus LX"
        },
        {
          "label": "Lexus NX"
        },
        {
          "label": "Lexus RC"
        },
        {
          "label": "Lexus RX"
        },
        {
          "label": "Lincoln Aviator"
        },
        {
          "label": "Lincoln Continental"
        },
        {
          "label": "Lincoln Corsair"
        },
        {
          "label": "Lincoln LS Sedan"
        },
        {
          "label": "Lincoln Mark LT"
        },
        {
          "label": "Lincoln MKC"
        },
        {
          "label": "Lincoln MKS Sedan"
        },
        {
          "label": "Lincoln MKT"
        },
        {
          "label": "Lincoln MKX"
        },
        {
          "label": "Lincoln MKZ Sedan"
        },
        {
          "label": "Lincoln Nautilus"
        },
        {
          "label": "Lincoln Navigator"
        },
        {
          "label": "Lincoln Town Car Sedan"
        },
        {
          "label": "Lincoln Zephyr Sedan"
        },
        {
          "label": "Maserati Ghibli Sedan"
        },
        {
          "label": "Maserati Gran Turismo Coupe"
        },
        {
          "label": "Maserati GT Sport Convertible"
        },
        {
          "label": "Maserati Levante"
        },
        {
          "label": "Maserati Quattroporte Sedan"
        },
        {
          "label": "Mazda 3 Sedan"
        },
        {
          "label": "Mazda 3 Wagon/5-Door"
        },
        {
          "label": "Mazda 5"
        },
        {
          "label": "Mazda 6 Sedan"
        },
        {
          "label": "Mazda B2300 Reg Cab"
        },
        {
          "label": "Mazda CX-3"
        },
        {
          "label": "Mazda CX-5"
        },
        {
          "label": "Mazda Cx-7"
        },
        {
          "label": "Mazda Cx-9"
        },
        {
          "label": "Mazda MX-5/Miata"
        },
        {
          "label": "Mazda Tribute"
        },
        {
          "label": "McLaren Sports Series"
        },
        {
          "label": "McLaren Super Series"
        },
        {
          "label": "Mercedes Benz GT/AMG GT"
        },
        {
          "label": "Mercedes Benz GT/AMG GT 4-Door Coupe"
        },
        {
          "label": "Mercedes Benz GT/AMG GT Convertible"
        },
        {
          "label": "Mercedes-Benz A-Class"
        },
        {
          "label": "Mercedes-Benz B-Class"
        },
        {
          "label": "Mercedes-Benz C-Class Convertible"
        },
        {
          "label": "Mercedes-Benz C-Class Sedan"
        },
        {
          "label": "Mercedes-Benz Cl-Class Coupe"
        },
        {
          "label": "Mercedes-Benz CLA"
        },
        {
          "label": "Mercedes-Benz Clk-Class Convertible"
        },
        {
          "label": "Mercedes-Benz Clk-Class Coupe"
        },
        {
          "label": "Mercedes-Benz CLS-Class Sedan"
        },
        {
          "label": "Mercedes-Benz E-Class Cabriolet"
        },
        {
          "label": "Mercedes-Benz E-Class Sedan"
        },
        {
          "label": "Mercedes-Benz E-Class Wagon"
        },
        {
          "label": "Mercedes-Benz G-Class"
        },
        {
          "label": "Mercedes-Benz GL-Class"
        },
        {
          "label": "Mercedes-Benz GLA"
        },
        {
          "label": "Mercedes-Benz GLC Coupe"
        },
        {
          "label": "Mercedes-Benz GLC/GLK"
        },
        {
          "label": "Mercedes-Benz GLE"
        },
        {
          "label": "Mercedes-Benz GLE Coupe"
        },
        {
          "label": "Mercedes-Benz GLS"
        },
        {
          "label": "Mercedes-Benz M-Class"
        },
        {
          "label": "Mercedes-Benz Maybach Sedan"
        },
        {
          "label": "Mercedes-Benz Metris"
        },
        {
          "label": "Mercedes-Benz R-Class"
        },
        {
          "label": "Mercedes-Benz S-Class Cabriolet"
        },
        {
          "label": "Mercedes-Benz S-Class Coupe"
        },
        {
          "label": "Mercedes-Benz S-Class Sedan"
        },
        {
          "label": "Mercedes-Benz SL"
        },
        {
          "label": "Mercedes-Benz SLC/SLK"
        },
        {
          "label": "Mercedes-Benz Sprinter"
        },
        {
          "label": "Mercury Grand Marquis Sedan"
        },
        {
          "label": "Mercury Mariner"
        },
        {
          "label": "Mercury Milan Sedan"
        },
        {
          "label": "Mercury Montego Sedan"
        },
        {
          "label": "Mercury Mountaineer"
        },
        {
          "label": "Mercury Sable Sedan"
        },
        {
          "label": "Mini Clubman"
        },
        {
          "label": "Mini Cooper Convertible"
        },
        {
          "label": "Mini Cooper Coupe"
        },
        {
          "label": "Mini Countryman"
        },
        {
          "label": "Mini Paceman"
        },
        {
          "label": "Mitsubishi Eclipse Cross"
        },
        {
          "label": "Mitsubishi Endeavor"
        },
        {
          "label": "Mitsubishi Galant Sedan"
        },
        {
          "label": "Mitsubishi Lancer Sedan"
        },
        {
          "label": "Mitsubishi Mirage/G4"
        },
        {
          "label": "Mitsubishi Outlander"
        },
        {
          "label": "Mitsubishi Outlander Sport"
        },
        {
          "label": "Nissan 350Z/370Z Coupe/Convertible"
        },
        {
          "label": "Nissan Altima Coupe"
        },
        {
          "label": "Nissan Altima Sedan"
        },
        {
          "label": "Nissan Armada"
        },
        {
          "label": "Nissan Frontier Crew Cab"
        },
        {
          "label": "Nissan Frontier Ext Cab"
        },
        {
          "label": "Nissan GT-R"
        },
        {
          "label": "Nissan Juke"
        },
        {
          "label": "Nissan Kicks"
        },
        {
          "label": "Nissan Leaf"
        },
        {
          "label": "Nissan Maxima Sedan"
        },
        {
          "label": "Nissan Murano"
        },
        {
          "label": "Nissan NV"
        },
        {
          "label": "Nissan NV200"
        },
        {
          "label": "Nissan Pathfinder"
        },
        {
          "label": "Nissan Quest"
        },
        {
          "label": "Nissan Rogue"
        },
        {
          "label": "Nissan Rogue Sport"
        },
        {
          "label": "Nissan Sentra Sedan"
        },
        {
          "label": "Nissan Titan Crew Cab"
        },
        {
          "label": "Nissan Titan Ext Cab"
        },
        {
          "label": "Nissan Versa Sedan"
        },
        {
          "label": "Nissan Versa Wagon/5-Door"
        },
        {
          "label": "Nissan Xterra"
        },
        {
          "label": "Pontiac G5 Coupe"
        },
        {
          "label": "Pontiac G6 Coupe/Convertible"
        },
        {
          "label": "Pontiac G6 Sedan"
        },
        {
          "label": "Pontiac G8 Sedan"
        },
        {
          "label": "Pontiac Grand Prix Sedan"
        },
        {
          "label": "Pontiac Torrent"
        },
        {
          "label": "Pontiac Vibe Wagon/5-Door"
        },
        {
          "label": "Porcsche Boxter"
        },
        {
          "label": "Porsche Cayenne"
        },
        {
          "label": "Porsche Cayman/718"
        },
        {
          "label": "Porsche Macan"
        },
        {
          "label": "Porsche Panamera"
        },
        {
          "label": "Porshe 911"
        },
        {
          "label": "Ram Pickup Crew Cab"
        },
        {
          "label": "Ram Pickup Extended Cab"
        },
        {
          "label": "Ram Pickup Regular Cab"
        },
        {
          "label": "Ram ProMaster"
        },
        {
          "label": "Ram ProMaster City"
        },
        {
          "label": "Saab 9-2X"
        },
        {
          "label": "Saab 9-3 Sedan"
        },
        {
          "label": "Saab 9-3 Wagon"
        },
        {
          "label": "Saab 9-5 Sedan"
        },
        {
          "label": "Saab 9-7X"
        },
        {
          "label": "Saab 904X"
        },
        {
          "label": "Saturn Aura Sedan"
        },
        {
          "label": "Saturn Ion Sedan"
        },
        {
          "label": "Saturn Outlook"
        },
        {
          "label": "Saturn Vue"
        },
        {
          "label": "Scion FR-S"
        },
        {
          "label": "Scion Tc Coupe"
        },
        {
          "label": "Scion Xa Wagon/5-Door"
        },
        {
          "label": "Scion Xb"
        },
        {
          "label": "Scion XD Wagon/5-Door"
        },
        {
          "label": "Subaru Ascent"
        },
        {
          "label": "Subaru B9 Tribeca"
        },
        {
          "label": "Subaru BRZ"
        },
        {
          "label": "Subaru Crosstrek"
        },
        {
          "label": "Subaru Forester"
        },
        {
          "label": "Subaru Impreza Sedan"
        },
        {
          "label": "Subaru Impreza Wagon/5-Door"
        },
        {
          "label": "Subaru Legacy Sedan"
        },
        {
          "label": "Subaru Legacy Wagon/5-Door"
        },
        {
          "label": "Subaru Outback Sport Wagon/5-Door"
        },
        {
          "label": "Subaru Outback Wagon/5-Door"
        },
        {
          "label": "Subaru WRX"
        },
        {
          "label": "Subaru WRX STi"
        },
        {
          "label": "Suzuki Aerio Wagon/5-Door"
        },
        {
          "label": "Suzuki Forenza Sedan"
        },
        {
          "label": "Suzuki Grand Vitara"
        },
        {
          "label": "Suzuki Sx4 Wagon/5-Door"
        },
        {
          "label": "Suzuki Xl7"
        },
        {
          "label": "Toyota 4Runner"
        },
        {
          "label": "Toyota 86"
        },
        {
          "label": "Toyota Avalon Sedan"
        },
        {
          "label": "Toyota C-HR"
        },
        {
          "label": "Toyota Camry Sedan"
        },
        {
          "label": "Toyota Corolla Hatchback"
        },
        {
          "label": "Toyota Corolla Sedan"
        },
        {
          "label": "Toyota Fj Cruiser"
        },
        {
          "label": "Toyota Highlander"
        },
        {
          "label": "Toyota Land Cruiser"
        },
        {
          "label": "Toyota Matrix Wagon/5-Door"
        },
        {
          "label": "Toyota Mirai"
        },
        {
          "label": "Toyota Prius c"
        },
        {
          "label": "Toyota Prius Wagon/5-Door"
        },
        {
          "label": "Toyota RAV4"
        },
        {
          "label": "Toyota Sequoia"
        },
        {
          "label": "Toyota Sienna"
        },
        {
          "label": "Toyota Solara Convertible"
        },
        {
          "label": "Toyota Solara Coupe"
        },
        {
          "label": "Toyota Tacoma Crew Cab"
        },
        {
          "label": "Toyota Tacoma Ext Cab"
        },
        {
          "label": "Toyota Tacoma Reg Cab"
        },
        {
          "label": "Toyota Tundra Crew Cab"
        },
        {
          "label": "Toyota Tundra Ext Cab"
        },
        {
          "label": "Toyota Tundra Reg Cab"
        },
        {
          "label": "Toyota Venza"
        },
        {
          "label": "Toyota Yaris Coupe"
        },
        {
          "label": "Toyota Yaris iA"
        },
        {
          "label": "Toyota Yaris Sedan"
        },
        {
          "label": "Volkswagen Arteon"
        },
        {
          "label": "Volkswagen Atlas"
        },
        {
          "label": "Volkswagen CC"
        },
        {
          "label": "Volkswagen EOS"
        },
        {
          "label": "Volkswagen Jetta Sedan"
        },
        {
          "label": "Volkswagen New Beetle Convertible"
        },
        {
          "label": "Volkswagen New Beetle Coupe"
        },
        {
          "label": "Volkswagen Passat Sedan"
        },
        {
          "label": "Volkswagen Tiguan"
        },
        {
          "label": "Volkswagen Tiguan Limited"
        },
        {
          "label": "Volkswagen Touareg"
        },
        {
          "label": "Volvo S40 Sedan"
        },
        {
          "label": "Volvo S60 Sedan"
        },
        {
          "label": "Volvo S80 Sedan"
        },
        {
          "label": "Volvo S90 Sedan"
        },
        {
          "label": "Volvo V60"
        },
        {
          "label": "Volvo V70"
        },
        {
          "label": "Volvo V90"
        },
        {
          "label": "Volvo XC40"
        },
        {
          "label": "Volvo XC60"
        },
        {
          "label": "Volvo XC70"
        },
        {
          "label": "Volvo XC90"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "cint_20613",
      "title": "STANDARD_AUTO_FUTURE_PURCHASE_20",
      "question": "When do you estimate that you will purchase/lease your next car?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "2020"
        },
        {
          "label": "2021"
        },
        {
          "label": "2022"
        },
        {
          "label": "2023"
        },
        {
          "label": "2024"
        },
        {
          "label": "Undecided/Don't know"
        }
      ]
    },
    {
      "key": "cint_28975",
      "title": "DRIVER_LICENSE",
      "question": "Do you possess a driver's license?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "cint_32355",
      "title": "STANDARD_AUTO_MAKER",
      "question": "When do you estimate that you will purchase/lease your next car?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "This year"
        },
        {
          "label": "Next year"
        },
        {
          "label": "Two years from now"
        },
        {
          "label": "Three years from now"
        },
        {
          "label": "Four years from now"
        },
        {
          "label": "Five years from now"
        },
        {
          "label": "Six years from now"
        },
        {
          "label": "Undecided/Don't know"
        }
      ]
    },
    {
      "key": "cint_105021",
      "title": "STANDARD_CAR_INSURANCE_US",
      "question": "Which of the following companies do you currently have car insurance with?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Allstate"
        },
        {
          "label": "American Family"
        },
        {
          "label": "Auto Club of Southern California (ACSC) (AAA)"
        },
        {
          "label": "Automobile Club Group (ACG) (AAA)"
        },
        {
          "label": "CSAA Insurance Group (AAA)"
        },
        {
          "label": "Erie Insurance"
        },
        {
          "label": "Farmers"
        },
        {
          "label": "Geico"
        },
        {
          "label": "Liberty Mutual"
        },
        {
          "label": "MAPFRE Insurance"
        },
        {
          "label": "Mercury"
        },
        {
          "label": "Nationwide"
        },
        {
          "label": "Progressive"
        },
        {
          "label": "Travelers"
        },
        {
          "label": "Safeco"
        },
        {
          "label": "State Farm"
        },
        {
          "label": "USAA"
        },
        {
          "label": "None of the above"
        }
      ]
    }
  ],
  "personal": [
    {
      "key": "standard_age_1",
      "title": "STANDARD_AGE",
      "question": "What is your age?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Under 18"
        },
        {
          "label": "18-24"
        },
        {
          "label": "25-34"
        },
        {
          "label": "35-44"
        },
        {
          "label": "45-54"
        },
        {
          "label": "55-64"
        },
        {
          "label": "65+"
        }
      ]
    },
    {
      "key": "standard_zipcode_1",
      "title": "STANDARD_ZIPCODE",
      "question": "What is your ZIP code / postal code?",
      "controlType": "TEXT",
      "text": {
        "minLength": 3,
        "maxLength": 10,
        "textType": "ZIPCODE"
      }
    },
    {
      "key": "standard_hispanic_1",
      "title": "STANDARD_HISPANIC",
      "question": "Are you of Hispanic, Latino, or Spanish origin?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "No , not of Hispanic, Latino, or Spanish origin"
        },
        {
          "label": "Yes, Mexican, Mexican American, Chicano"
        },
        {
          "label": "Yes, Cuban"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Argentina"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Colombia"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Ecuador"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** El Salvadore"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Guatemala"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Nicaragua"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Panama"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Peru"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Spain"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Venezuela"
        },
        {
          "label": "Yes, another Hispanic, Latino, or Spanish origin *** Other Country"
        },
        {
          "label": "Prefer not to answer"
        },
        {
          "label": "Yes, Puerto Rican"
        }
      ]
    },
    {
      "key": "standard_gender_1",
      "title": "STANDARD_GENDER",
      "question": "What is your gender?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Male"
        },
        {
          "label": "Female"
        }
      ]
    },
    {
      "key": "standard_hhi_1",
      "title": "STANDARD_HHI",
      "question": "What is your current annual household income before taxes?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than $14,999"
        },
        {
          "label": "$15,000 to $19,999"
        },
        {
          "label": "$20,000 to $24,999"
        },
        {
          "label": "$25,000 to $29,999"
        },
        {
          "label": "$30,000 to $34,999"
        },
        {
          "label": "$35,000 to $39,999"
        },
        {
          "label": "$40,000 to $44,999"
        },
        {
          "label": "$45,000 to $49,999"
        },
        {
          "label": "$50,000 to $54,999"
        },
        {
          "label": "$55,000 to $59,999"
        },
        {
          "label": "$60,000 to $64,999"
        },
        {
          "label": "$65,000 to $69,999"
        },
        {
          "label": "$70,000 to $74,999"
        },
        {
          "label": "$75,000 to $79,999"
        },
        {
          "label": "$80,000 to $84,999"
        },
        {
          "label": "$85,000 to $89,999"
        },
        {
          "label": "$90,000 to $94,999"
        },
        {
          "label": "$95,000 to $99,999"
        },
        {
          "label": "$100,000 to $124,999"
        },
        {
          "label": "$125,000 to $149,999"
        },
        {
          "label": "$150,000 to $174,999"
        },
        {
          "label": "$175,000 to $199,999"
        },
        {
          "label": "$200,000 to $249,999"
        },
        {
          "label": "$250,000 and above"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_education_v2_1",
      "title": "STANDARD_EDUCATION_v2",
      "question": "What is the highest level of education you have completed?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Some high school or less"
        },
        {
          "label": "High school graduate"
        },
        {
          "label": "Other post high school vocational training"
        },
        {
          "label": "Completed some college, but no degree"
        },
        {
          "label": "Associate's degree"
        },
        {
          "label": "Bachelor's degree"
        },
        {
          "label": "Master's or professional degree"
        },
        {
          "label": "Doctorate degree"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_hhi_us_1",
      "title": "STANDARD_HHI_US",
      "question": "How much total combined annual income do all members of your household earn before taxes?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than $5,000"
        },
        {
          "label": "$5,000 to $9,999"
        },
        {
          "label": "$10,000 to $14,999"
        },
        {
          "label": "$15,000 to $19,999"
        },
        {
          "label": "$20,000 to $24,999"
        },
        {
          "label": "$25,000 to $29,999"
        },
        {
          "label": "$30,000 to $34,999"
        },
        {
          "label": "$35,000 to $39,999"
        },
        {
          "label": "$40,000 to $44,999"
        },
        {
          "label": "$45,000 to $49,999"
        },
        {
          "label": "$50,000 to $54,999"
        },
        {
          "label": "$55,000 to $59,999"
        },
        {
          "label": "$60,000 to $64,999"
        },
        {
          "label": "$65,000 to $69,999"
        },
        {
          "label": "$70,000 to $74,999"
        },
        {
          "label": "$75,000 to $79,999"
        },
        {
          "label": "$80,000 to $84,999"
        },
        {
          "label": "$85,000 to $89,999"
        },
        {
          "label": "$90,000 to $94,999"
        },
        {
          "label": "$95,000 to $99,999"
        },
        {
          "label": "$100,000 to $124,999"
        },
        {
          "label": "$125,000 to $149,999"
        },
        {
          "label": "$150,000 to $174,999"
        },
        {
          "label": "$175,000 to $199,999"
        },
        {
          "label": "$200,000 to $249,999"
        },
        {
          "label": "$250,000 and above"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_job_title_1",
      "title": "STANDARD_JOB_TITLE",
      "question": "What is your job title, level or responsibility?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "C-Level (e.g. CEO, CFO), Owner, Partner, President"
        },
        {
          "label": "Vice President (EVP, SVP, AVP, VP)"
        },
        {
          "label": "Director (Group Director, Sr. Director, Director)"
        },
        {
          "label": "Manager (Group Manager, Sr. Manager, Manager, Program Manager)"
        },
        {
          "label": "Analyst"
        },
        {
          "label": "Assistant or Associate"
        },
        {
          "label": "Administrative (Clerical or Support Staff)"
        },
        {
          "label": "Consultant"
        },
        {
          "label": "Intern"
        },
        {
          "label": "Volunteer"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_state_1",
      "title": "STANDARD_STATE",
      "question": "What is your state?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "ALABAMA"
        },
        {
          "label": "ALASKA"
        },
        {
          "label": "American Samoa"
        },
        {
          "label": "ARIZONA"
        },
        {
          "label": "ARKANSAS"
        },
        {
          "label": "CALIFORNIA"
        },
        {
          "label": "COLORADO"
        },
        {
          "label": "CONNECTICUT"
        },
        {
          "label": "DELAWARE"
        },
        {
          "label": "DISTRICT OF COLUMBIA"
        },
        {
          "label": "Federated States of Micronesia"
        },
        {
          "label": "FLORIDA"
        },
        {
          "label": "GEORGIA"
        },
        {
          "label": "Guam"
        },
        {
          "label": "HAWAII"
        },
        {
          "label": "IDAHO"
        },
        {
          "label": "ILLINOIS"
        },
        {
          "label": "INDIANA"
        },
        {
          "label": "IOWA"
        },
        {
          "label": "KANSAS"
        },
        {
          "label": "KENTUCKY"
        },
        {
          "label": "LOUISIANA"
        },
        {
          "label": "MAINE"
        },
        {
          "label": "Marshall Islands"
        },
        {
          "label": "MARYLAND"
        },
        {
          "label": "MASSACHUSETTS"
        },
        {
          "label": "MICHIGAN"
        },
        {
          "label": "MINNESOTA"
        },
        {
          "label": "MISSISSIPPI"
        },
        {
          "label": "MISSOURI"
        },
        {
          "label": "MONTANA"
        },
        {
          "label": "NEBRASKA"
        },
        {
          "label": "NEVADA"
        },
        {
          "label": "NEW HAMPSHIRE"
        },
        {
          "label": "NEW JERSEY"
        },
        {
          "label": "NEW MEXICO"
        },
        {
          "label": "NEW YORK"
        },
        {
          "label": "NORTH CAROLINA"
        },
        {
          "label": "NORTH DAKOTA"
        },
        {
          "label": "Northern Mariana Islands"
        },
        {
          "label": "NOT APPLICABLE"
        },
        {
          "label": "NOT APPLICABLE"
        },
        {
          "label": "OHIO"
        },
        {
          "label": "OKLAHOMA"
        },
        {
          "label": "OREGON"
        },
        {
          "label": "Palau"
        },
        {
          "label": "PENNSYLVANIA"
        },
        {
          "label": "Puerto Rico"
        },
        {
          "label": "RHODE ISLAND"
        },
        {
          "label": "SOUTH CAROLINA"
        },
        {
          "label": "SOUTH DAKOTA"
        },
        {
          "label": "TENNESSEE"
        },
        {
          "label": "TEXAS"
        },
        {
          "label": "UTAH"
        },
        {
          "label": "VERMONT"
        },
        {
          "label": "Virgin Islands"
        },
        {
          "label": "VIRGINIA"
        },
        {
          "label": "WASHINGTON"
        },
        {
          "label": "WEST VIRGINIA"
        },
        {
          "label": "WISCONSIN"
        },
        {
          "label": "WYOMING"
        }
      ]
    },
    {
      "key": "standard_dma_1",
      "title": "STANDARD_DMA",
      "question": "What is your DMA?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "ABILENE-SWEETWATER"
        },
        {
          "label": "ALBANY, GA"
        },
        {
          "label": "ALBANY-SCHENECTADY-TROY"
        },
        {
          "label": "ALBUQUERQUE-SANTA FE"
        },
        {
          "label": "ALEXANDRIA, LA"
        },
        {
          "label": "ALPENA"
        },
        {
          "label": "AMARILLO"
        },
        {
          "label": "ANCHORAGE"
        },
        {
          "label": "ATLANTA"
        },
        {
          "label": "AUGUSTA-AIKEN"
        },
        {
          "label": "AUSTIN"
        },
        {
          "label": "BAKERSFIELD"
        },
        {
          "label": "BALTIMORE"
        },
        {
          "label": "BANGOR"
        },
        {
          "label": "BATON ROUGE"
        },
        {
          "label": "BEAUMONT-PORT ARTHUR"
        },
        {
          "label": "BEND, OR"
        },
        {
          "label": "BILLINGS"
        },
        {
          "label": "BILOXI-GULFPORT"
        },
        {
          "label": "BINGHAMTON"
        },
        {
          "label": "BIRMINGHAM (ANN AND TUSC)"
        },
        {
          "label": "BLUEFIELD-BECKLEY-OAK HILL"
        },
        {
          "label": "BOISE"
        },
        {
          "label": "BOSTON (MANCHESTER)"
        },
        {
          "label": "BOWLING GREEN"
        },
        {
          "label": "BUFFALO"
        },
        {
          "label": "BURLINGTON-PLATTSBURGH"
        },
        {
          "label": "BUTTE-BOZEMAN"
        },
        {
          "label": "CASPER-RIVERTON"
        },
        {
          "label": "CEDAR RAPIDS-WTRLO-IWC&DUB"
        },
        {
          "label": "CHAMPAIGN&SPRNGFLD-DECATUR"
        },
        {
          "label": "CHARLESTON, SC"
        },
        {
          "label": "CHARLESTON-HUNTINGTON"
        },
        {
          "label": "CHARLOTTE"
        },
        {
          "label": "CHARLOTTESVILLE"
        },
        {
          "label": "CHATTANOOGA"
        },
        {
          "label": "CHEYENNE-SCOTTSBLUF"
        },
        {
          "label": "CHICAGO"
        },
        {
          "label": "CHICO-REDDING"
        },
        {
          "label": "CINCINNATI"
        },
        {
          "label": "CLARKSBURG-WESTON"
        },
        {
          "label": "CLEVELAND-AKRON (CANTON)"
        },
        {
          "label": "COLORADO SPRINGS-PUEBLO"
        },
        {
          "label": "COLUMBIA, SC"
        },
        {
          "label": "COLUMBIA-JEFFERSON CITY"
        },
        {
          "label": "COLUMBUS, GA (OPELIKA, AL)"
        },
        {
          "label": "COLUMBUS, OH"
        },
        {
          "label": "COLUMBUS-TUPELO-W PNT-HSTN"
        },
        {
          "label": "CORPUS CHRISTI"
        },
        {
          "label": "DALLAS-FT. WORTH"
        },
        {
          "label": "DAVENPORT-R.ISLAND-MOLINE"
        },
        {
          "label": "DAYTON"
        },
        {
          "label": "DENVER"
        },
        {
          "label": "DES MOINES-AMES"
        },
        {
          "label": "DETROIT"
        },
        {
          "label": "DOTHAN"
        },
        {
          "label": "DULUTH-SUPERIOR"
        },
        {
          "label": "EL PASO (LAS CRUCES)"
        },
        {
          "label": "ELMIRA (CORNING)"
        },
        {
          "label": "ERIE"
        },
        {
          "label": "EUGENE"
        },
        {
          "label": "EUREKA"
        },
        {
          "label": "EVANSVILLE"
        },
        {
          "label": "FAIRBANKS"
        },
        {
          "label": "FARGO-VALLEY CITY"
        },
        {
          "label": "FLINT-SAGINAW-BAY CITY"
        },
        {
          "label": "FRESNO-VISALIA"
        },
        {
          "label": "FT. MYERS-NAPLES"
        },
        {
          "label": "FT. SMITH-FAY-SPRNGDL-RGRS"
        },
        {
          "label": "FT. WAYNE"
        },
        {
          "label": "GAINESVILLE"
        },
        {
          "label": "GLENDIVE"
        },
        {
          "label": "GRAND JUNCTION-MONTROSE"
        },
        {
          "label": "GRAND RAPIDS-KALMZOO-B.CRK"
        },
        {
          "label": "GREAT FALLS"
        },
        {
          "label": "GREEN BAY-APPLETON"
        },
        {
          "label": "GREENSBORO-H.POINT-W.SALEM"
        },
        {
          "label": "GREENVILLE-N.BERN-WASHNGTN"
        },
        {
          "label": "GREENVLL-SPART-ASHEVLL-AND"
        },
        {
          "label": "GREENWOOD-GREENVILLE"
        },
        {
          "label": "HARLINGEN-WSLCO-BRNSVL-MCA"
        },
        {
          "label": "HARRISBURG-LNCSTR-LEB-YORK"
        },
        {
          "label": "HARRISONBURG"
        },
        {
          "label": "HARTFORD & NEW HAVEN"
        },
        {
          "label": "HATTIESBURG-LAUREL"
        },
        {
          "label": "HELENA"
        },
        {
          "label": "HONOLULU"
        },
        {
          "label": "HOUSTON"
        },
        {
          "label": "HUNTSVILLE-DECATUR (FLOR)"
        },
        {
          "label": "IDAHO FALS-POCATLLO(JCKSN)"
        },
        {
          "label": "INDIANAPOLIS"
        },
        {
          "label": "JACKSON, MS"
        },
        {
          "label": "JACKSON, TN"
        },
        {
          "label": "JACKSONVILLE"
        },
        {
          "label": "JOHNSTOWN-ALTOONA-ST COLGE"
        },
        {
          "label": "JONESBORO"
        },
        {
          "label": "JOPLIN-PITTSBURG"
        },
        {
          "label": "JUNEAU"
        },
        {
          "label": "KANSAS CITY"
        },
        {
          "label": "KNOXVILLE"
        },
        {
          "label": "LA CROSSE-EAU CLAIRE"
        },
        {
          "label": "LAFAYETTE, IN"
        },
        {
          "label": "LAFAYETTE, LA"
        },
        {
          "label": "LAKE CHARLES"
        },
        {
          "label": "LANSING"
        },
        {
          "label": "LAREDO"
        },
        {
          "label": "LAS VEGAS"
        },
        {
          "label": "LEXINGTON"
        },
        {
          "label": "LIMA"
        },
        {
          "label": "LINCOLN & HASTINGS-KRNY"
        },
        {
          "label": "LITTLE ROCK-PINE BLUFF"
        },
        {
          "label": "LOS ANGELES"
        },
        {
          "label": "LOUISVILLE"
        },
        {
          "label": "LUBBOCK"
        },
        {
          "label": "MACON"
        },
        {
          "label": "MADISON"
        },
        {
          "label": "MANKATO"
        },
        {
          "label": "MARQUETTE"
        },
        {
          "label": "MEDFORD-KLAMATH FALLS"
        },
        {
          "label": "MEMPHIS"
        },
        {
          "label": "MERIDIAN"
        },
        {
          "label": "MIAMI-FT. LAUDERDALE"
        },
        {
          "label": "MILWAUKEE"
        },
        {
          "label": "MINNEAPOLIS-ST. PAUL"
        },
        {
          "label": "MINOT-BISMARCK-DICKINSON"
        },
        {
          "label": "MISSOULA"
        },
        {
          "label": "MOBILE-PENSACOLA (FT WALT)"
        },
        {
          "label": "MONROE-EL DORADO"
        },
        {
          "label": "MONTEREY-SALINAS"
        },
        {
          "label": "MONTGOMERY-SELMA"
        },
        {
          "label": "MYRTLE BEACH-FLORENCE"
        },
        {
          "label": "NASHVILLE"
        },
        {
          "label": "NEW ORLEANS"
        },
        {
          "label": "NEW YORK"
        },
        {
          "label": "NORFOLK-PORTSMTH-NEWPT NWS"
        },
        {
          "label": "NORTH PLATTE"
        },
        {
          "label": "ODESSA-MIDLAND"
        },
        {
          "label": "OKLAHOMA CITY"
        },
        {
          "label": "OMAHA"
        },
        {
          "label": "ORLANDO-DAYTONA BCH-MELBRN"
        },
        {
          "label": "OTTUMWA-KIRKSVILLE"
        },
        {
          "label": "PADUCAH-CAPE GIRARD-HARSBG"
        },
        {
          "label": "PALM SPRINGS"
        },
        {
          "label": "PANAMA CITY"
        },
        {
          "label": "PARKERSBURG"
        },
        {
          "label": "PEORIA-BLOOMINGTON"
        },
        {
          "label": "PHILADELPHIA"
        },
        {
          "label": "PHOENIX (PRESCOTT)"
        },
        {
          "label": "PITTSBURGH"
        },
        {
          "label": "PORTLAND, OR"
        },
        {
          "label": "PORTLAND-AUBURN"
        },
        {
          "label": "PRESQUE ISLE"
        },
        {
          "label": "PROVIDENCE-NEW BEDFORD"
        },
        {
          "label": "QUINCY-HANNIBAL-KEOKUK"
        },
        {
          "label": "RALEIGH-DURHAM (FAYETVLLE)"
        },
        {
          "label": "RAPID CITY"
        },
        {
          "label": "RENO"
        },
        {
          "label": "RICHMOND-PETERSBURG"
        },
        {
          "label": "ROANOKE-LYNCHBURG"
        },
        {
          "label": "ROCHESTER, NY"
        },
        {
          "label": "ROCHESTR-MASON CITY-AUSTIN"
        },
        {
          "label": "ROCKFORD"
        },
        {
          "label": "SACRAMNTO-STKTON-MODESTO"
        },
        {
          "label": "SALISBURY"
        },
        {
          "label": "SALT LAKE CITY"
        },
        {
          "label": "SAN ANGELO"
        },
        {
          "label": "SAN ANTONIO"
        },
        {
          "label": "SAN DIEGO"
        },
        {
          "label": "SAN FRANCISCO-OAK-SAN JOSE"
        },
        {
          "label": "SANTABARBRA-SANMAR-SANLUOB"
        },
        {
          "label": "SAVANNAH"
        },
        {
          "label": "SEATTLE-TACOMA"
        },
        {
          "label": "SHERMAN-ADA"
        },
        {
          "label": "SHREVEPORT"
        },
        {
          "label": "SIOUX CITY"
        },
        {
          "label": "SIOUX FALLS(MITCHELL)"
        },
        {
          "label": "SOUTH BEND-ELKHART"
        },
        {
          "label": "SPOKANE"
        },
        {
          "label": "SPRINGFIELD, MO"
        },
        {
          "label": "SPRINGFIELD-HOLYOKE"
        },
        {
          "label": "ST. JOSEPH"
        },
        {
          "label": "ST. LOUIS"
        },
        {
          "label": "SYRACUSE"
        },
        {
          "label": "TALLAHASSEE-THOMASVILLE"
        },
        {
          "label": "TAMPA-ST. PETE (SARASOTA)"
        },
        {
          "label": "TERRE HAUTE"
        },
        {
          "label": "TOLEDO"
        },
        {
          "label": "TOPEKA"
        },
        {
          "label": "TRAVERSE CITY-CADILLAC"
        },
        {
          "label": "TRI-CITIES, TN-VA"
        },
        {
          "label": "TUCSON (SIERRA VISTA)"
        },
        {
          "label": "TULSA"
        },
        {
          "label": "TWIN FALLS"
        },
        {
          "label": "TYLER-LONGVIEW(LFKN&NCGD)"
        },
        {
          "label": "UTICA"
        },
        {
          "label": "VICTORIA"
        },
        {
          "label": "WACO-TEMPLE-BRYAN"
        },
        {
          "label": "WASHINGTON, DC (HAGRSTWN)"
        },
        {
          "label": "WATERTOWN"
        },
        {
          "label": "WAUSAU-RHINELANDER"
        },
        {
          "label": "WEST PALM BEACH-FT. PIERCE"
        },
        {
          "label": "WHEELING-STEUBENVILLE"
        },
        {
          "label": "WICHITA FALLS & LAWTON"
        },
        {
          "label": "WICHITA-HUTCHINSON PLUS"
        },
        {
          "label": "WILKES BARRE-SCRANTON"
        },
        {
          "label": "WILMINGTON"
        },
        {
          "label": "YAKIMA-PASCO-RCHLND-KNNWCK"
        },
        {
          "label": "YOUNGSTOWN"
        },
        {
          "label": "YUMA-EL CENTRO"
        },
        {
          "label": "ZANESVILLE"
        }
      ]
    },
    {
      "key": "standard_division_1",
      "title": "STANDARD_DIVISION",
      "question": "What is your Division?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "East North Central"
        },
        {
          "label": "East South Central"
        },
        {
          "label": "Middle Atlantic"
        },
        {
          "label": "Mountain"
        },
        {
          "label": "New England"
        },
        {
          "label": "Pacific"
        },
        {
          "label": "South Atlantic"
        },
        {
          "label": "West North Central"
        },
        {
          "label": "West South Central"
        }
      ]
    },
    {
      "key": "standard_ethnicity_1",
      "title": "STANDARD_ETHNICITY",
      "question": "What is your race?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "White"
        },
        {
          "label": "Black, or African American"
        },
        {
          "label": "American Indian or Alaska Native"
        },
        {
          "label": "Asian *** Asian Indian"
        },
        {
          "label": "Asian *** Chinese"
        },
        {
          "label": "Asian *** Filipino"
        },
        {
          "label": "Asian *** Japanese"
        },
        {
          "label": "Asian *** Korean"
        },
        {
          "label": "Asian *** Vietnamese"
        },
        {
          "label": "Asian *** Other"
        },
        {
          "label": "Pacific Islander *** Native Hawaiian"
        },
        {
          "label": "Pacific Islander *** Guamanian"
        },
        {
          "label": "Pacific Islander *** Samoan"
        },
        {
          "label": "Pacific Islander *** Other Pacific Islander"
        },
        {
          "label": "Some other race"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_msa_1",
      "title": "STANDARD_MSA",
      "question": "What is your MSA?",
      "controlType": "TEXT",
      "text": {
        "minLength": 2,
        "maxLength": 50,
        "textType": "CUSTOM"
      }
    },
    {
      "key": "standard_region_1",
      "title": "STANDARD_REGION",
      "question": "What is your REGION ?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Midwest"
        },
        {
          "label": "Northeast"
        },
        {
          "label": "South"
        },
        {
          "label": "West"
        }
      ]
    },
    {
      "key": "standard_relationship_1",
      "title": "STANDARD_RELATIONSHIP",
      "question": "What is your relationship status?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Single, never married"
        },
        {
          "label": "Married"
        },
        {
          "label": "Separated, divorced or widowed"
        },
        {
          "label": "Domestic partnership/living with someone"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_kids_1",
      "title": "STANDARD_KIDS",
      "question": "How many children do you have under the age of 18?",
      "controlType": "TEXT",
      "text": {
        "minLength": 1,
        "maxLength": 2,
        "textType": "CUSTOM"
      }
    },
    {
      "key": "standard_age_and_gender_of_child_1",
      "title": "STANDARD_AGE_AND_GENDER_OF_CHILD",
      "question": "Please indicate the age and gender of your child or children:",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "None of the above"
        },
        {
          "label": "Boy under age 1"
        },
        {
          "label": "Girl under age 1"
        },
        {
          "label": "Boy age 1"
        },
        {
          "label": "Girl age 1"
        },
        {
          "label": "Boy age 2"
        },
        {
          "label": "Girl age 2"
        },
        {
          "label": "Boy age 3"
        },
        {
          "label": "Girl age 3"
        },
        {
          "label": "Boy age 4"
        },
        {
          "label": "Girl age 4"
        },
        {
          "label": "Boy age 5"
        },
        {
          "label": "Girl age 5"
        },
        {
          "label": "Boy age 6"
        },
        {
          "label": "Girl age 6"
        },
        {
          "label": "Boy age 7"
        },
        {
          "label": "Girl age 7"
        },
        {
          "label": "Boy age 8"
        },
        {
          "label": "Girl age 8"
        },
        {
          "label": "Boy age 9"
        },
        {
          "label": "Girl age 9"
        },
        {
          "label": "Boy age 10"
        },
        {
          "label": "Girl age 10"
        },
        {
          "label": "Boy age 11"
        },
        {
          "label": "Girl age 11"
        },
        {
          "label": "Boy age 12"
        },
        {
          "label": "Girl age 12"
        },
        {
          "label": "Male teen age 13"
        },
        {
          "label": "Female teen age 13"
        },
        {
          "label": "Male teen age 14"
        },
        {
          "label": "Female teen age 14"
        },
        {
          "label": "Male teen age 15"
        },
        {
          "label": "Female teen age 15"
        },
        {
          "label": "Male teen age 16"
        },
        {
          "label": "Female teen age 16"
        },
        {
          "label": "Male teen age 17"
        },
        {
          "label": "Female teen age 17"
        }
      ]
    },
    {
      "key": "standard_vote_1",
      "title": "STANDARD_VOTE",
      "question": "Are you registered to vote?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "standard_primary_decision_maker_1",
      "title": "STANDARD_PRIMARY_DECISION_MAKER",
      "question": "In your household, are you the person who makes most of the daily purchasing decisions?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        },
        {
          "label": "Share decisions equally"
        }
      ]
    },
    {
      "key": "standard_pets_1",
      "title": "STANDARD_PETS",
      "question": "Which of the following pets are present in your household?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Cat(s)"
        },
        {
          "label": "Dog(s)"
        },
        {
          "label": "Bird(s)"
        },
        {
          "label": "Fish"
        },
        {
          "label": "Amphibians (frogs, toads, etc.)"
        },
        {
          "label": "Small animals or rodents (hamsters, mice, rabbits, ferrets, etc.)"
        },
        {
          "label": "Reptiles (turtles, snakes, lizards, etc.)"
        },
        {
          "label": "Horse(s)"
        },
        {
          "label": "I do not have any pets"
        },
        {
          "label": "Other"
        }
      ]
    },
    {
      "key": "standard_sexual_orientation_1",
      "title": "STANDARD_SEXUAL_ORIENTATION",
      "question": "What is your sexual orientation?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Heterosexual"
        },
        {
          "label": "Homosexual"
        },
        {
          "label": "Bisexual"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_total_household_1",
      "title": "STANDARD_TOTAL_HOUSEHOLD",
      "question": "How many people live in your household including yourself?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "1 person"
        },
        {
          "label": "2 persons"
        },
        {
          "label": "3 persons"
        },
        {
          "label": "4 persons"
        },
        {
          "label": "5 persons"
        },
        {
          "label": "More than 5 persons"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_household_type_1",
      "title": "STANDARD_HOUSEHOLD_TYPE",
      "question": "What best describes your current household?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Rented apartment"
        },
        {
          "label": "Owned apartment"
        },
        {
          "label": "Rented house"
        },
        {
          "label": "Owned house"
        },
        {
          "label": "Farm"
        },
        {
          "label": "University Residence"
        },
        {
          "label": "Living with parents"
        },
        {
          "label": "Other"
        }
      ]
    },
    {
      "key": "standard_fast_food_visit_1",
      "title": "STANDARD_FAST_FOOD_VISIT",
      "question": "Which fast food (quick service) restaurants have you visited ever?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "A&W Restaurants"
        },
        {
          "label": "Arby's"
        },
        {
          "label": "Blimpies"
        },
        {
          "label": "Bojangles' Famous Chicken 'n Biscuits"
        },
        {
          "label": "Burger King"
        },
        {
          "label": "Camille's Sidewalk Cafe"
        },
        {
          "label": "Captain D's"
        },
        {
          "label": "Charley's Grilled Subs"
        },
        {
          "label": "Checkers"
        },
        {
          "label": "Chester's International"
        },
        {
          "label": "Church's Chicken"
        },
        {
          "label": "Dairy Queen"
        },
        {
          "label": "Del Taco"
        },
        {
          "label": "Dunkin' Donuts"
        },
        {
          "label": "Hardee's"
        },
        {
          "label": "Hesburger"
        },
        {
          "label": "Hungry Jacks"
        },
        {
          "label": "In-N-Out Burger"
        },
        {
          "label": "Jack in the Box"
        },
        {
          "label": "KFC"
        },
        {
          "label": "Krispy Kreme"
        },
        {
          "label": "Krystal"
        },
        {
          "label": "Long John Silver's"
        },
        {
          "label": "McDonald's"
        },
        {
          "label": "Mister Donut"
        },
        {
          "label": "Moe's Southwest Grill"
        },
        {
          "label": "Noble Roman's"
        },
        {
          "label": "Panda Express"
        },
        {
          "label": "Pizza Hut"
        },
        {
          "label": "Pollo Tropical"
        },
        {
          "label": "Popeyes Chicken & Biscuits"
        },
        {
          "label": "Pret A Manger"
        },
        {
          "label": "Qdoba Mexican Grill"
        },
        {
          "label": "Quiznos"
        },
        {
          "label": "Raising Cane's Chicken Fingers"
        },
        {
          "label": "Red Rooster"
        },
        {
          "label": "Shakey's Pizza"
        },
        {
          "label": "Sonic Drive-In"
        },
        {
          "label": "Steak n Shake"
        },
        {
          "label": "Subway"
        },
        {
          "label": "Taco Bell"
        },
        {
          "label": "Taco Bueno"
        },
        {
          "label": "Taco del Mar"
        },
        {
          "label": "Taco Tico"
        },
        {
          "label": "Taco Time"
        },
        {
          "label": "TCBY"
        },
        {
          "label": "The Pizza Company"
        },
        {
          "label": "Tim Hortons"
        },
        {
          "label": "Wendy's"
        },
        {
          "label": "Whataburger"
        },
        {
          "label": "White Castle"
        },
        {
          "label": "Wimpy"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't eat at fast food restaurants"
        }
      ]
    },
    {
      "key": "standard_beverage_p4w_1",
      "title": "STANDARD_BEVERAGE_P4W",
      "question": "Which, if any, of these drinks have you consumed in the past four weeks?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Beer"
        },
        {
          "label": "Wine"
        },
        {
          "label": "Flavored malt beverages or wine coolers"
        },
        {
          "label": "Spirits/Liquor"
        },
        {
          "label": "Pre-mixed packaged spirits/flavored alcoholic beverages"
        },
        {
          "label": "Energy drinks"
        },
        {
          "label": "Coffee"
        },
        {
          "label": "Tea"
        },
        {
          "label": "Carbonated soft drinks"
        },
        {
          "label": "Fruit drinks/juices"
        },
        {
          "label": "Bottled water"
        },
        {
          "label": "None of these"
        }
      ]
    },
    {
      "key": "standard_beverage_regularly_1",
      "title": "STANDARD_BEVERAGE_REGULARLY",
      "question": "Which of the following beverages do you regularly consume?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Coffee"
        },
        {
          "label": "Tea"
        },
        {
          "label": "Regular soda"
        },
        {
          "label": "Diet soda"
        },
        {
          "label": "Energy drinks"
        },
        {
          "label": "Sports Drink"
        },
        {
          "label": "Bottled water still"
        },
        {
          "label": "Bottled water sparkling"
        },
        {
          "label": "Juice"
        },
        {
          "label": "Domestic beer"
        },
        {
          "label": "Imported beer"
        },
        {
          "label": "Red wine"
        },
        {
          "label": "White wine"
        },
        {
          "label": "Rosé wine"
        },
        {
          "label": "Dessert wine"
        },
        {
          "label": "Champagne"
        },
        {
          "label": "Sparkling wine"
        },
        {
          "label": "Vodka"
        },
        {
          "label": "Rum"
        },
        {
          "label": "Whiskey/Scotch/Bourbon"
        },
        {
          "label": "Cognac"
        },
        {
          "label": "Gin"
        },
        {
          "label": "Tequila"
        },
        {
          "label": "Brandy"
        },
        {
          "label": "Port/Fortified Wine"
        },
        {
          "label": "Cider"
        },
        {
          "label": "Alcopops (e.g. Breezers, Smirnoff Ice)"
        },
        {
          "label": "Flavored liquor (e.g. Absinthe, Bitters)"
        },
        {
          "label": "Liqueurs (e.g. Kahlúa, Midori)"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_alcohol_frequency_1",
      "title": "STANDARD_ALCOHOL_FREQUENCY",
      "question": "On average, how many alcoholic drinks do you consume in a week?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than one drink per week"
        },
        {
          "label": "1 to 3 drinks"
        },
        {
          "label": "4 to 5 drinks"
        },
        {
          "label": "Six or More"
        },
        {
          "label": "I don't drink alcohol"
        }
      ]
    },
    {
      "key": "standard_religion_1",
      "title": "STANDARD_RELIGION",
      "question": "Which of the following religions do you most closely identify with?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Agnostic"
        },
        {
          "label": "Atheist"
        },
        {
          "label": "Buddhist"
        },
        {
          "label": "Christian (all denominations)"
        },
        {
          "label": "Hindu"
        },
        {
          "label": "Jewish"
        },
        {
          "label": "Muslim"
        },
        {
          "label": "Other"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_financial_product_1",
      "title": "STANDARD_FINANCIAL_PRODUCT",
      "question": "Which of the following financial products do you own?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Credit Card"
        },
        {
          "label": "Checking account"
        },
        {
          "label": "Savings account"
        },
        {
          "label": "Personal loan"
        },
        {
          "label": "Mortgage"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_p4w_grocery_purchasing_1",
      "title": "STANDARD_P4W_GROCERY_PURCHASING",
      "question": "Which of the following groceries have you purchased in the last four weeks?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Toilet paper"
        },
        {
          "label": "White bread"
        },
        {
          "label": "Milk modifier"
        },
        {
          "label": "Cereal"
        },
        {
          "label": "Salty snacks"
        },
        {
          "label": "Gum"
        },
        {
          "label": "Boxed bread"
        },
        {
          "label": "Seasonings"
        },
        {
          "label": "Tortilla chips"
        },
        {
          "label": "Infant formula"
        },
        {
          "label": "Deodorant/Anti-Perspirants"
        },
        {
          "label": "Hair Conditioners"
        },
        {
          "label": "Shampoo"
        },
        {
          "label": "Instant Coffee"
        },
        {
          "label": "Soft drinks"
        },
        {
          "label": "Napkins"
        },
        {
          "label": "Babycare Products"
        },
        {
          "label": "Pantyliners"
        },
        {
          "label": "Mouthwash"
        },
        {
          "label": "Tampons"
        },
        {
          "label": "Sunscreen"
        },
        {
          "label": "Moisturizers"
        },
        {
          "label": "Chocolates or other packaged sweets"
        },
        {
          "label": "Frozen pre prepared food"
        },
        {
          "label": "Processed sliced meats"
        },
        {
          "label": "Yogurts"
        }
      ]
    },
    {
      "key": "standard_big_purchases_1",
      "title": "STANDARD_BIG_PURCHASES",
      "question": "Which of the following products have you purchased in the last 2 years, or intend to buy in the next 12 months?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Household Appliances"
        },
        {
          "label": "TV"
        },
        {
          "label": "Mobile phone"
        },
        {
          "label": "Laptop"
        },
        {
          "label": "Car"
        },
        {
          "label": "Flight ticket"
        },
        {
          "label": "House"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_political_party_1",
      "title": "STANDARD_POLITICAL_PARTY",
      "question": "In politics today, do you consider yourself a Democrat, Republican, or Independent?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Democrat"
        },
        {
          "label": "Republican"
        },
        {
          "label": "Independent"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_hispanic_acculation_1",
      "title": "STANDARD_HISPANIC_ACCULTURATION",
      "question": "Would you say that in your household you speak…? / ¿Diría que en su hogar usted habla…?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Spanish all the time / Español todo el tiempo"
        },
        {
          "label": "Spanish more than half of the time / Español más de la mitad del tiempo"
        },
        {
          "label": "Spanish and English equally / Español e inglés por igual"
        },
        {
          "label": "English more than half of the time / Inglés más de la mitad del tiempo"
        },
        {
          "label": "English all the time / Inglés todo el tiempo"
        }
      ]
    },
    {
      "key": "standard_webcam_1",
      "title": "STANDARD_WEBCAM",
      "question": "Do you have a webcam and are you willing to use it for an online research opportunity?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "I have a webcam and I am willing to use it for an online research opportunity."
        },
        {
          "label": "I have a webcam but I am not willing to use it for an online research opportunity."
        },
        {
          "label": "I do not have a webcam."
        }
      ]
    },
    {
      "key": "standard_hh_assets_1",
      "title": "STANDARD_HH_ASSETS",
      "question": "What are your household investable assets (not including homeownership)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Less than $50,000"
        },
        {
          "label": "$50,000 - $74,999"
        },
        {
          "label": "$75,000 - $99,999"
        },
        {
          "label": "$100,000 - $149,999"
        },
        {
          "label": "$150,000 - $199,999"
        },
        {
          "label": "$200,000 - $499,999"
        },
        {
          "label": "$500,000 - $999,999"
        },
        {
          "label": "$1,000,000 or more"
        },
        {
          "label": "No investable assets"
        },
        {
          "label": "Prefer not to say"
        }
      ]
    },
    {
      "key": "standard_hh_responsibility_1",
      "title": "STANDARD_HH_RESPONSIBILITY",
      "question": "In your household, which of the following things are you responsible or partially responsible for making decisions about?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Internet"
        },
        {
          "label": "Television"
        },
        {
          "label": "Banking"
        },
        {
          "label": "Grocery Shopping"
        },
        {
          "label": "Automobile"
        },
        {
          "label": "Mortgage"
        },
        {
          "label": "Finance"
        },
        {
          "label": "Clothing"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_internet_provider_us_1",
      "title": "STANDARD_INTERNET_PROVIDER_US",
      "question": "Which of the following is your primary home internet service provider?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Comcast/Cablevision"
        },
        {
          "label": "Spectrum/Time Warner Cable"
        },
        {
          "label": "Verizon (Fios)"
        },
        {
          "label": "AT& T (U-Verse)"
        },
        {
          "label": "Cox"
        },
        {
          "label": "Charter"
        },
        {
          "label": "SuddenLink"
        },
        {
          "label": "Cable One"
        },
        {
          "label": "CenturyLink"
        },
        {
          "label": "Frontier Communication"
        },
        {
          "label": "Bright House Networks"
        },
        {
          "label": "Other Provider"
        },
        {
          "label": "I do not have home internet"
        }
      ]
    },
    {
      "key": "standard_cell_carrier_us_1",
      "title": "STANDARD_CELL_CARRIER_US",
      "question": "Which of these is your carrier for your primary mobile / cell phone?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "AT&T"
        },
        {
          "label": "Boost Mobile"
        },
        {
          "label": "C Spire"
        },
        {
          "label": "Cellular One"
        },
        {
          "label": "Cricket"
        },
        {
          "label": "Go Phone"
        },
        {
          "label": "Nextel"
        },
        {
          "label": "Sprint"
        },
        {
          "label": "T-Mobile"
        },
        {
          "label": "US Cellular"
        },
        {
          "label": "Verizon"
        },
        {
          "label": "Virgin Mobile"
        },
        {
          "label": "Alltel"
        },
        {
          "label": "Cellcom"
        },
        {
          "label": "Centennial Wireless"
        },
        {
          "label": "Cincinnati Bell Wireless"
        },
        {
          "label": "Consumer Cellular"
        },
        {
          "label": "Credo Mobile"
        },
        {
          "label": "FreedomPop"
        },
        {
          "label": "Freewheel"
        },
        {
          "label": "GIV Mobile"
        },
        {
          "label": "Google"
        },
        {
          "label": "Helio"
        },
        {
          "label": "H2O Wireless"
        },
        {
          "label": "i-wireless"
        },
        {
          "label": "MetroPCS"
        },
        {
          "label": "Net10"
        },
        {
          "label": "nTelos"
        },
        {
          "label": "Page Plus Cellular"
        },
        {
          "label": "Republic Wireless"
        },
        {
          "label": "Simple Mobile"
        },
        {
          "label": "SouthernLINC"
        },
        {
          "label": "Straight Talk Wireless"
        },
        {
          "label": "Ting"
        },
        {
          "label": "TracFone"
        },
        {
          "label": "Ultra-Mobile"
        },
        {
          "label": "UppWireless"
        },
        {
          "label": "Zact Mobile"
        },
        {
          "label": "I don't have a mobile phone"
        },
        {
          "label": "Other"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_cell_type_1",
      "title": "STANDARD_CELL_TYPE",
      "question": "Which type of mobile phone do you own?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Mobile Phone with no Internet Browsing Capabilities"
        },
        {
          "label": "Smart Phone"
        }
      ]
    },
    {
      "key": "standard_social_media_1",
      "title": "STANDARD_SOCIAL_MEDIA",
      "question": "Which of the following social media platforms do you use or actively participate in?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Facebook"
        },
        {
          "label": "Twitter"
        },
        {
          "label": "LinkedIn"
        },
        {
          "label": "Pinterest"
        },
        {
          "label": "Tumblr"
        },
        {
          "label": "Instagram"
        },
        {
          "label": "YouTube"
        },
        {
          "label": "Snapchat"
        },
        {
          "label": "Whatsapp"
        },
        {
          "label": "TikTok"
        },
        {
          "label": "Other"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_social_media_usage_1",
      "title": "STANDARD_SOCIAL_MEDIA_USAGE",
      "question": "About how often do you access social media services (Facebook, Twitter, Instagram, Pinterest, YouTube, etc.)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Several times a day"
        },
        {
          "label": "About once a day"
        },
        {
          "label": "Several times a week"
        },
        {
          "label": "About once a week"
        },
        {
          "label": "A few times a month"
        },
        {
          "label": "Never"
        }
      ]
    },
    {
      "key": "standard_accommodation_type_1",
      "title": "STANDARD_ACCOMMODATION_TYPE",
      "question": "In which type of accommodation have you stayed in the past year?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "AirBnB or other short-term rental"
        },
        {
          "label": "Hotel"
        },
        {
          "label": "Hostel"
        },
        {
          "label": "Bed & Breakfast"
        },
        {
          "label": "Campground/RV Park"
        },
        {
          "label": "Timeshare"
        },
        {
          "label": "Personal Vacation Home"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_business_flights_1",
      "title": "STANDARD_BUSINESS_FLIGHTS",
      "question": "How often do you fly for business?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Once a month or more"
        },
        {
          "label": "Once every 2-4 months"
        },
        {
          "label": "Twice a year"
        },
        {
          "label": "Once a year"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_next_car_purchase_1",
      "title": "STANDARD_NEXT_CAR_PURCHASE",
      "question": "When do you estimate that you will purchase/lease your next car?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Within 0-3 months"
        },
        {
          "label": "Within 4-6 months"
        },
        {
          "label": "Within 7-12 months"
        },
        {
          "label": "Within 13-24 months"
        },
        {
          "label": "Within 2-5 years"
        },
        {
          "label": "5+ Years from now"
        },
        {
          "label": "Undecided/Don't know"
        }
      ]
    },
    {
      "key": "standard_fast_food_frequency_v2_1",
      "title": "STANDARD_FAST_FOOD_FREQUENCY_v2",
      "question": "On average, how often do you eat fast food?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "More than seven times per week"
        },
        {
          "label": "Four to six times per week"
        },
        {
          "label": "One to three times per week"
        },
        {
          "label": "Once every two weeks"
        },
        {
          "label": "Once every month"
        },
        {
          "label": "Once every three months"
        },
        {
          "label": "I don't eat at fast food restaurants"
        }
      ]
    },
    {
      "key": "standard_hh_investments_us_1",
      "title": "STANDARD_HH_INVESTMENTS_US",
      "question": "What kinds of savings and/or investment accounts do you have?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "I don't have any savings/investments"
        },
        {
          "label": "Employer Matching 401k"
        },
        {
          "label": "IRA/Roth"
        },
        {
          "label": "Bonds"
        },
        {
          "label": "Certificate of Deposit"
        },
        {
          "label": "Mutual Funds"
        },
        {
          "label": "Real Estate"
        },
        {
          "label": "Savings Account"
        },
        {
          "label": "Stocks/Shares"
        },
        {
          "label": "Other"
        },
        {
          "label": "Prefer not to say"
        }
      ]
    },
    {
      "key": "standard_airline_loyalty_1",
      "title": "STANDARD_AIRLINE_LOYALTY",
      "question": "Do you belong to any of the following airline loyalty programs?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Delta Air Lines SkyMiles"
        },
        {
          "label": "American Airlines/American Eagle Aadvantage"
        },
        {
          "label": "United Airlines MileagePlus"
        },
        {
          "label": "Southwest Airlines Rapid Rewards"
        },
        {
          "label": "JetBlue Airways TrueBlue"
        },
        {
          "label": "Alaska Airlines/Horizon Air Mileage Plan"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't belong to an airline loyalty program"
        }
      ]
    },
    {
      "key": "standard_hotel_loyalty_1",
      "title": "STANDARD_HOTEL_LOYALTY",
      "question": "Do you belong to any of the following hotel loyalty programs?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Hilton HHonors"
        },
        {
          "label": "Marriott Rewards/Ritz-Carlton Rewards"
        },
        {
          "label": "Best Western Rewards"
        },
        {
          "label": "IHG Rewards (previously Priority Club)"
        },
        {
          "label": "Choice Privileges"
        },
        {
          "label": "Starwood Preferred Guest"
        },
        {
          "label": "Hyatt Gold Passport"
        },
        {
          "label": "Wyndham Rewards"
        },
        {
          "label": "Club Carlson"
        },
        {
          "label": "La Quinta Returns"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't belong to a hotel loyalty program"
        }
      ]
    },
    {
      "key": "standard_tv_provider_us_1",
      "title": "STANDARD_TV_PROVIDER_US",
      "question": "Which of the following television providers do you subscribe to at your primary residence?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "AT&T U-verse"
        },
        {
          "label": "Bright House"
        },
        {
          "label": "Cablevision"
        },
        {
          "label": "Charter Spectrum"
        },
        {
          "label": "Comcast XFINITY"
        },
        {
          "label": "Cox"
        },
        {
          "label": "DIRECTV"
        },
        {
          "label": "DISH Network"
        },
        {
          "label": "Mediacom"
        },
        {
          "label": "Suddenlink 10"
        },
        {
          "label": "Time Warner Cable"
        },
        {
          "label": "Verizon Fios"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't have a television subscription"
        }
      ]
    },
    {
      "key": "standard_job_search_1",
      "title": "STANDARD_JOB_SEARCH",
      "question": "In the last year, have you engaged in any of the following job-related activities?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Looked for a job"
        },
        {
          "label": "Searched online job listings"
        },
        {
          "label": "Used an online social network to advance your career"
        },
        {
          "label": "Asked for provided career advice"
        },
        {
          "label": "Had direct responsibility for recruiting candidates for open positions"
        },
        {
          "label": "Helped define recruiting processes/policies for a company"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "standard_smartphone_type_1",
      "title": "STANDARD_SMARTPHONE_TYPE",
      "question": "What type of smartphone do you primarily use?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Android"
        },
        {
          "label": "BlackBerry"
        },
        {
          "label": "iPhone"
        },
        {
          "label": "Windows"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't own a smartphone"
        }
      ]
    },
    {
      "key": "standard_military_service_1",
      "title": "STANDARD_MILITARY_SERVICE",
      "question": "Do you, or have you ever, served in the United States Military?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "No"
        },
        {
          "label": "Yes - currently serving"
        },
        {
          "label": "Yes - no longer serving"
        }
      ]
    },
    {
      "key": "standard_at_vector_id_1",
      "title": "STANDARD_AT_VECTOR_ID",
      "question": "Do you belong to this vector ID?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "standard_urban_rural_1",
      "title": "STANDARD_URBAN_RURAL",
      "question": "Which of the following best describes the area you live in?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Urban – Densely populated, city or large town"
        },
        {
          "label": "Suburban – Mainly residential, bordering a city or large town"
        },
        {
          "label": "Rural – Sparsely populated, small town or village"
        }
      ]
    },
    {
      "key": "standard_health_insurance_us_1",
      "title": "STANDARD_HEALTH_INSURANCE_US",
      "question": "What best describes your current health insurance?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "I do not have health insurance"
        },
        {
          "label": "I have health insurance through my employer"
        },
        {
          "label": "I have health insurance through my spouse’s employer"
        },
        {
          "label": "I/my spouse buys an individual/family plan health insurance"
        },
        {
          "label": "I am covered by my school"
        },
        {
          "label": "I am covered by my parents"
        },
        {
          "label": "I am covered by Medicaid"
        },
        {
          "label": "I am covered by Medicare"
        },
        {
          "label": "I don’t know or prefer not to say"
        }
      ]
    },
    {
      "key": "cint_633",
      "title": "STANDARD_EDUCATION",
      "question": "What is the highest level of education you have completed?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "3rd Grade or less"
        },
        {
          "label": "Middle School - Grades 4 - 8"
        },
        {
          "label": "Completed some high school"
        },
        {
          "label": "High school graduate"
        },
        {
          "label": "Other post high school vocational training"
        },
        {
          "label": "Completed some college, but no degree"
        },
        {
          "label": "Associate Degree"
        },
        {
          "label": "College Degree (such as B.A., B.S.)"
        },
        {
          "label": "Completed some graduate, but no degree"
        },
        {
          "label": "Masters degree"
        },
        {
          "label": "Doctorate degree"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_2216",
      "title": "STANDARD_HOME_OWNER",
      "question": "Which of the following describes your current living situation?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Rent"
        },
        {
          "label": "Own"
        },
        {
          "label": "Other"
        }
      ]
    },
    {
      "key": "cint_7064",
      "title": "Parental_Status_Standard",
      "question": "Please choose the options that best describe your household:",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "I am pregnant/expecting a child within the next 9 months"
        },
        {
          "label": "I have one or more children under the age of 18 living in my household"
        },
        {
          "label": "I have one or more children aged 18 or older living in my household"
        },
        {
          "label": "I have no children living in my household and I am not pregnant/expecting a child within the next 9 months"
        }
      ]
    },
    {
      "key": "cint_20373",
      "title": "STANDARD_SEXUAL_ORIENTATION_EN",
      "question": "What is your sexual orientation?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Heterosexual"
        },
        {
          "label": "Lesbian"
        },
        {
          "label": "Gay"
        },
        {
          "label": "Bisexual"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "cint_30226",
      "title": "STANDARD_TEEN_PARTICIPATE",
      "question": "You have indicated that you have a teenage child in the household between the ages of 13 and 17. Is your teenage child available to come to the computer and participate in a survey with your assistance?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "cint_30319",
      "title": "STANDARD_CHILD_PARTICIPATE",
      "question": "You have indicated that you have a child in the household under the age of 18. Is your child available to come to the computer and participate in a survey with your assistance?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        }
      ]
    },
    {
      "key": "cint_30396",
      "title": "STANDARD_GROCERY_SHOPPER",
      "question": "Are you the primary decision maker in your household for grocery purchases?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Yes"
        },
        {
          "label": "No"
        },
        {
          "label": "Share decisions equally"
        }
      ]
    },
    {
      "key": "cint_105019",
      "title": "STANDARD_PRIMARY_BANK_US",
      "question": "Which of the following is your primary bank?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Ally Bank"
        },
        {
          "label": "Bank of America"
        },
        {
          "label": "BB&T"
        },
        {
          "label": "BMO Harris Bank"
        },
        {
          "label": "Branch Banking and Trust Company"
        },
        {
          "label": "Capital One"
        },
        {
          "label": "Citibank"
        },
        {
          "label": "Citizens Bank"
        },
        {
          "label": "Compass Bank"
        },
        {
          "label": "Fifth Third Bank"
        },
        {
          "label": "First Tennessee Bank"
        },
        {
          "label": "JPMorgan Chase Bank"
        },
        {
          "label": "KeyBank"
        },
        {
          "label": "People's United Bank"
        },
        {
          "label": "PNC Bank"
        },
        {
          "label": "Regions Bank"
        },
        {
          "label": "Santander Bank, N.A."
        },
        {
          "label": "SunTrust Bank"
        },
        {
          "label": "TD Bank,"
        },
        {
          "label": "The Huntington National Bank"
        },
        {
          "label": "U.S. Bank"
        },
        {
          "label": "USAA"
        },
        {
          "label": "Umpqua Bank"
        },
        {
          "label": "Webster Bank"
        },
        {
          "label": "Wells Fargo Bank"
        },
        {
          "label": "Whitney Bank"
        },
        {
          "label": "ZB, National Association"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "cint_105020",
      "title": "STANDARD_HOME_INSURANCE_US",
      "question": "Which of the following companies do you currently have home insurance from?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Allstate"
        },
        {
          "label": "Farmers"
        },
        {
          "label": "Liberty Mutual"
        },
        {
          "label": "Nationwide"
        },
        {
          "label": "State Farm"
        },
        {
          "label": "Travelers"
        },
        {
          "label": "USAA"
        },
        {
          "label": "None of the Above"
        }
      ]
    },
    {
      "key": "cint_128244",
      "title": "STANDARD_POLITICALVIEW",
      "question": "In terms of your political views, do you consider yourself…",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Extremely liberal"
        },
        {
          "label": "Liberal"
        },
        {
          "label": "Slightly liberal"
        },
        {
          "label": "Moderate"
        },
        {
          "label": "Middle of the road"
        },
        {
          "label": "Slightly conservative"
        },
        {
          "label": "Extremely conservative"
        }
      ]
    },
    {
      "key": "cint_137510",
      "title": "GENDER_PLUS",
      "question": "Are you...",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Male"
        },
        {
          "label": "Female"
        },
        {
          "label": "Other"
        }
      ]
    }
  ],
  "work": [
    {
      "key": "standard_employment_1",
      "title": "STANDARD_EMPLOYMENT",
      "question": "What is your current employment status?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Employed full-time"
        },
        {
          "label": "Employed part-time"
        },
        {
          "label": "Self-employed full-time"
        },
        {
          "label": "Self-employed part-time"
        },
        {
          "label": "Active military"
        },
        {
          "label": "Inactive military/Veteran"
        },
        {
          "label": "Temporarily unemployed"
        },
        {
          "label": "Full-time homemaker"
        },
        {
          "label": "Retired"
        },
        {
          "label": "Student"
        },
        {
          "label": "Disabled"
        },
        {
          "label": "Prefer not to answer"
        }
      ]
    },
    {
      "key": "standard_industry_1",
      "title": "STANDARD_INDUSTRY",
      "question": "Do you, or does anyone in your household, work in any of the following industries?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Accounting"
        },
        {
          "label": "Advertising"
        },
        {
          "label": "Agriculture/Fishing"
        },
        {
          "label": "Architecture"
        },
        {
          "label": "Automotive"
        },
        {
          "label": "Aviation"
        },
        {
          "label": "Banking/Financial"
        },
        {
          "label": "Bio-Tech"
        },
        {
          "label": "Brokerage"
        },
        {
          "label": "Carpenting/Electrical installations/VVS"
        },
        {
          "label": "Chemicals/Plastics/Rubber"
        },
        {
          "label": "Communications/Information"
        },
        {
          "label": "Computer Hardware"
        },
        {
          "label": "Computer Reseller (software/hardware)"
        },
        {
          "label": "Computer Software"
        },
        {
          "label": "Construction"
        },
        {
          "label": "Consulting"
        },
        {
          "label": "Consumer Electronics"
        },
        {
          "label": "Consumer Packaged Goods"
        },
        {
          "label": "Education"
        },
        {
          "label": "Energy/Utilities/Oil and Gas"
        },
        {
          "label": "Engineering"
        },
        {
          "label": "Environmental Services"
        },
        {
          "label": "Fashion/Apparel"
        },
        {
          "label": "Food/Beverage"
        },
        {
          "label": "Government/Public Sector"
        },
        {
          "label": "Healthcare"
        },
        {
          "label": "Hospitality/Tourism"
        },
        {
          "label": "Human Resources"
        },
        {
          "label": "Information Technology/IT"
        },
        {
          "label": "Insurance"
        },
        {
          "label": "Internet"
        },
        {
          "label": "Legal/Law"
        },
        {
          "label": "Manufacturing"
        },
        {
          "label": "Market Research"
        },
        {
          "label": "Marketing/Sales"
        },
        {
          "label": "Media/Entertainment"
        },
        {
          "label": "Military"
        },
        {
          "label": "Non Profit/Social services"
        },
        {
          "label": "Personal Services"
        },
        {
          "label": "Pharmaceuticals"
        },
        {
          "label": "Printing Publishing"
        },
        {
          "label": "Public Relations"
        },
        {
          "label": "Real Estate/Property"
        },
        {
          "label": "Retail/Wholesale trade"
        },
        {
          "label": "Security"
        },
        {
          "label": "Shipping/Distribution"
        },
        {
          "label": "Telecommunications"
        },
        {
          "label": "Transportation"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't work"
        }
      ]
    },
    {
      "key": "standard_company_revenue_1",
      "title": "STANDARD_COMPANY_REVENUE",
      "question": "Approximately what is the annual revenue for your organization?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Under $100,000"
        },
        {
          "label": "$100,000 - $249,999"
        },
        {
          "label": "$250,000 - $499,999"
        },
        {
          "label": "$500,000 - $999,999"
        },
        {
          "label": "$1 Million - $4.99 Million"
        },
        {
          "label": "$5 Million - $9.99 Million"
        },
        {
          "label": "$10 Million - $24.99 Million"
        },
        {
          "label": "$25 Million - $49.99 Million"
        },
        {
          "label": "$50 Million - $99.99 Million"
        },
        {
          "label": "$100 Million - $249.99 Million"
        },
        {
          "label": "$250 Million - $499.99 Million"
        },
        {
          "label": "$500 Million - $999.99 Million"
        },
        {
          "label": "$1 Billion or more"
        },
        {
          "label": "I don't work / I don't know"
        }
      ]
    },
    {
      "key": "standard_company_department_1",
      "title": "STANDARD_COMPANY_DEPARTMENT",
      "question": "Which department do you primarily work within at your organization?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Administration/General Staff"
        },
        {
          "label": "Customer Service/Client Service"
        },
        {
          "label": "Executive Leadership"
        },
        {
          "label": "Finance/Accounting"
        },
        {
          "label": "Human Resources"
        },
        {
          "label": "Legal/Law"
        },
        {
          "label": "Marketing"
        },
        {
          "label": "Operations"
        },
        {
          "label": "Procurement"
        },
        {
          "label": "Sales/Business Development"
        },
        {
          "label": "Technology Development Hardware (not only IT)"
        },
        {
          "label": "Technology Development Software (not only IT)"
        },
        {
          "label": "Technology Implementation"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't work"
        }
      ]
    },
    {
      "key": "standard_b2b_decision_maker_1",
      "title": "STANDARD_B2B_DECISION_MAKER",
      "question": "Please choose which departments/products you have influence or decision making authority over regarding spending/purchasing.",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "IT Hardware"
        },
        {
          "label": "IT Software"
        },
        {
          "label": "Printers and copiers"
        },
        {
          "label": "Financial Department"
        },
        {
          "label": "Human Resources"
        },
        {
          "label": "Office supplies"
        },
        {
          "label": "Corporate travel"
        },
        {
          "label": "Telecommunications"
        },
        {
          "label": "Sales"
        },
        {
          "label": "Shipping"
        },
        {
          "label": "Operations"
        },
        {
          "label": "Legal services"
        },
        {
          "label": "Marketing/Advertising"
        },
        {
          "label": "Security"
        },
        {
          "label": "Food services"
        },
        {
          "label": "Auto leasing/purchasing"
        },
        {
          "label": "Procurement"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don’t have influence or decision making authority"
        }
      ]
    },
    {
      "key": "standard_no_of_employees_1",
      "title": "STANDARD_NO_OF_EMPLOYEES",
      "question": "Approximately how many employees work at your organization (all locations)?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "1"
        },
        {
          "label": "2-10"
        },
        {
          "label": "11-50"
        },
        {
          "label": "51-100"
        },
        {
          "label": "101-500"
        },
        {
          "label": "501-1000"
        },
        {
          "label": "1001-5000"
        },
        {
          "label": "Greater than 5000"
        },
        {
          "label": "I don't work/I don't know"
        }
      ]
    },
    {
      "key": "standard_industry_construction_1",
      "title": "STANDARD_INDUSTRY_CONSTRUCTION",
      "question": "Which of the following best describes your current profession?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Carpentry/Woodworker/Cabinet Maker"
        },
        {
          "label": "Drywall/Plaster"
        },
        {
          "label": "Electrician"
        },
        {
          "label": "Fencing/Decking"
        },
        {
          "label": "Flooring"
        },
        {
          "label": "Framer"
        },
        {
          "label": "General Contractor"
        },
        {
          "label": "Handyman/Property Maintenance"
        },
        {
          "label": "Home builder"
        },
        {
          "label": "Home or Property Restorer"
        },
        {
          "label": "HVAC"
        },
        {
          "label": "Insulation"
        },
        {
          "label": "Landscaper"
        },
        {
          "label": "Masonry"
        },
        {
          "label": "Painter"
        },
        {
          "label": "Plumber"
        },
        {
          "label": "Remodeler"
        },
        {
          "label": "Roofer"
        },
        {
          "label": "Siding/Windows/Doors"
        },
        {
          "label": "Other construction profession"
        },
        {
          "label": "I don't work in the construction industry."
        }
      ]
    },
    {
      "key": "standard_industry_it_1",
      "title": "STANDARD_INDUSTRY_IT",
      "question": "Which IT role(s)/function(s) do you operate within?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Application Architecture and Integration"
        },
        {
          "label": "Application Development"
        },
        {
          "label": "Application Quality"
        },
        {
          "label": "Audit, Compliance, Privacy"
        },
        {
          "label": "Business Analytics"
        },
        {
          "label": "Business Applications"
        },
        {
          "label": "Cloud Architecture"
        },
        {
          "label": "Customer Relationship Management (CRM)"
        },
        {
          "label": "Data and Business Intelligence"
        },
        {
          "label": "Data Architecture"
        },
        {
          "label": "Data Center Architecture"
        },
        {
          "label": "Enterprise Resource Planning (ERP)"
        },
        {
          "label": "Enterprise/IT Risk Management/Digital Risk"
        },
        {
          "label": "Information Security Management or Architecture"
        },
        {
          "label": "IT Procurement Manager"
        },
        {
          "label": "IT Service and Support Management"
        },
        {
          "label": "IT Services Sourcing Manager"
        },
        {
          "label": "IT Vendor Manager"
        },
        {
          "label": "Mobile and Endpoint Computing Management"
        },
        {
          "label": "Mobile Applications"
        },
        {
          "label": "Program/Portfolio Management"
        },
        {
          "label": "Server/Storage Architecture"
        },
        {
          "label": "Software Asset Manager"
        },
        {
          "label": "Telecom and Network Infrastructure"
        },
        {
          "label": "Other IT role/function"
        },
        {
          "label": "I'm not involved in any IT roles or functions"
        }
      ]
    },
    {
      "key": "standard_industry_hr_1",
      "title": "STANDARD_INDUSTRY_HR",
      "question": "Which of the following best describes your role within human resources?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Benefits and Compensation"
        },
        {
          "label": "Recruitment/Talent Acquisition"
        },
        {
          "label": "Onboarding and Training"
        },
        {
          "label": "Employer-Employee relations"
        },
        {
          "label": "Learning and Career Development"
        },
        {
          "label": "Human Resources Generalist"
        },
        {
          "label": "Strategic Leadership"
        },
        {
          "label": "Other Human Resources role"
        },
        {
          "label": "I don't work in Human Resources"
        }
      ]
    },
    {
      "key": "cint_5729",
      "title": "STANDARD_INDUSTRY_PERSONAL",
      "question": "Which of the following best describes the industry that you, personally, work in?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Accounting"
        },
        {
          "label": "Advertising"
        },
        {
          "label": "Agriculture/Fishing"
        },
        {
          "label": "Architecture"
        },
        {
          "label": "Automotive"
        },
        {
          "label": "Aviation"
        },
        {
          "label": "Banking/Financial"
        },
        {
          "label": "Bio-Tech"
        },
        {
          "label": "Brokerage"
        },
        {
          "label": "Carpentry/Electrical installations"
        },
        {
          "label": "Chemicals/Plastics/Rubber"
        },
        {
          "label": "Communications/Information"
        },
        {
          "label": "Computer Hardware"
        },
        {
          "label": "Computer Reseller (software/hardware)"
        },
        {
          "label": "Computer Software"
        },
        {
          "label": "Construction"
        },
        {
          "label": "Consulting"
        },
        {
          "label": "Consumer Electronics"
        },
        {
          "label": "Consumer Packaged Goods"
        },
        {
          "label": "Education"
        },
        {
          "label": "Energy/Utilities/Oil and Gas"
        },
        {
          "label": "Engineering"
        },
        {
          "label": "Environmental Services"
        },
        {
          "label": "Fashion/Apparel"
        },
        {
          "label": "Food/Beverage"
        },
        {
          "label": "Government/Public Sector"
        },
        {
          "label": "Healthcare"
        },
        {
          "label": "Hospitality/Tourism"
        },
        {
          "label": "Human Resources"
        },
        {
          "label": "Information Technology/IT"
        },
        {
          "label": "Insurance"
        },
        {
          "label": "Internet"
        },
        {
          "label": "Legal/Law"
        },
        {
          "label": "Manufacturing"
        },
        {
          "label": "Marketing"
        },
        {
          "label": "Market Research"
        },
        {
          "label": "Media/Entertainment"
        },
        {
          "label": "Military"
        },
        {
          "label": "Non Profit/Social services"
        },
        {
          "label": "Personal Services"
        },
        {
          "label": "Pharmaceuticals"
        },
        {
          "label": "Printing Publishing"
        },
        {
          "label": "Public Relations"
        },
        {
          "label": "Real Estate/Property"
        },
        {
          "label": "Retail/Wholesale trade"
        },
        {
          "label": "Sales"
        },
        {
          "label": "Security"
        },
        {
          "label": "Shipping/Distribution"
        },
        {
          "label": "Telecommunications"
        },
        {
          "label": "Transportation"
        },
        {
          "label": "Other"
        },
        {
          "label": "I don't work"
        }
      ]
    },
    {
      "key": "cint_93517",
      "title": "STANDARD_SUPPLEMENTAL_INCOME",
      "question": "Do you participate in any of the following activities either full-time or as supplemental income?",
      "controlType": "CHECKBOX",
      "options": [
        {
          "label": "Ride share driver (Uber, Lyft, etc.)"
        },
        {
          "label": "Home share host (AirBnB host, etc.)"
        },
        {
          "label": "Landlord"
        },
        {
          "label": "Paid dog walker"
        },
        {
          "label": "Other supplemental income activity"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "cint_93518",
      "title": "STANDARD_ORGANIZATION_TYPE",
      "question": "Which of the following best describes your organization?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "A for-profit, business-to-business company (B2B)"
        },
        {
          "label": "A for-profit, business-to-consumer company (B2C)"
        },
        {
          "label": "A for-profit company that is both business-to-business and business-to-consumer (B2B & B2C)"
        },
        {
          "label": "A non-profit organization"
        },
        {
          "label": "A governmental organization"
        },
        {
          "label": "None of the above"
        }
      ]
    },
    {
      "key": "cint_93519",
      "title": "STANDARD_INDUSTRY_EDUCATION",
      "question": "Which of the following best describes your current profession?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Preschool teacher"
        },
        {
          "label": "Preschool administrator or staff"
        },
        {
          "label": "Elementary school teacher"
        },
        {
          "label": "Elementary school administrator or staff"
        },
        {
          "label": "Middle school teacher"
        },
        {
          "label": "Middle school administrator or staff"
        },
        {
          "label": "High school teacher"
        },
        {
          "label": "High school administrator or staff"
        },
        {
          "label": "University/college professor"
        },
        {
          "label": "University/college administrator or staff"
        },
        {
          "label": "Other education profession"
        },
        {
          "label": "I don't work in the education industry"
        }
      ]
    },
    {
      "key": "cint_93522",
      "title": "STANDARD_INDUSTRY_HEALTHCARE",
      "question": "Which of the following best describes your current profession?",
      "controlType": "RADIO",
      "options": [
        {
          "label": "Administrator"
        },
        {
          "label": "Chiropractor"
        },
        {
          "label": "Dental Hygienist or Assistant"
        },
        {
          "label": "Dentist"
        },
        {
          "label": "Emergency Medical Technician (EMT)"
        },
        {
          "label": "Home health aide"
        },
        {
          "label": "Medical assistant"
        },
        {
          "label": "Nurse"
        },
        {
          "label": "Nursing assistant"
        },
        {
          "label": "Optometrist"
        },
        {
          "label": "Pharmacist"
        },
        {
          "label": "Phlebotomist"
        },
        {
          "label": "Physical or Occupational Therapist"
        },
        {
          "label": "Physician/Doctor"
        },
        {
          "label": "Surgeon"
        },
        {
          "label": "Technician (laboratory, radiology, etc.)"
        },
        {
          "label": "Therapist or mental health counselor"
        },
        {
          "label": "Veterinarian"
        },
        {
          "label": "Other healthcare profession"
        },
        {
          "label": "I don't work in the healthcare industry"
        }
      ]
    }
  ]
};

export function getLibraryProfiles() {
  return LIBRARY_PROFILES;
}

export function getLibraryQuestions(profile: LibraryProfileKey) {
  return LIBRARY_QUESTIONS[profile] ?? [];
}

export function isLibraryProfileKey(v: string): v is LibraryProfileKey {
  return (LIBRARY_PROFILES as any[]).some((p) => p.key === v);
}
