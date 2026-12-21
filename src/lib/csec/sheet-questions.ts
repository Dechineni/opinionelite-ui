// FILE: src/lib/csec/sheet-questions.ts
// GENERATED from BASES_Standard_Demo_Definitions_With_Labels.xlsx (country sheets, CSEC sections).
// en = English text, local = the country's own language where the sheet has it, points = SEC points.
/* eslint-disable */
export const SHEET_QUESTIONS: Record<string, Record<string, { en: string; local?: string; options: { value: string; en: string; local?: string; points?: number }[] }>> = {
 "IN": {
  "CDQ3": {
   "en": "This question is about the main earner of your household. By main earner, we mean the person who contributes the maximum to the expenditure of your household. How much has he/she studied?",
   "options": [
    {
     "value": "1",
     "en": "Illiterate"
    },
    {
     "value": "2",
     "en": "Literate but no formal schooling"
    },
    {
     "value": "3",
     "en": "School - up to 4 years"
    },
    {
     "value": "4",
     "en": "School - 5 to 9 years"
    },
    {
     "value": "5",
     "en": "SSC/HSC"
    },
    {
     "value": "6",
     "en": "Some college (includes a diploma) but not graduate"
    },
    {
     "value": "7",
     "en": "Graduate/post graduate: general"
    },
    {
     "value": "8",
     "en": "Graduate/post graduate: professional"
    }
   ]
  },
  "CDQ4": {
   "en": "And what is his/her occupation?",
   "options": [
    {
     "value": "1",
     "en": "Unskilled worker"
    },
    {
     "value": "2",
     "en": "Skilled worker"
    },
    {
     "value": "3",
     "en": "Petty trader"
    },
    {
     "value": "4",
     "en": "Shop owner"
    },
    {
     "value": "5",
     "en": "Businessman/industrialist with no employees"
    },
    {
     "value": "6",
     "en": "Businessman/industrialist with 1-9 employees"
    },
    {
     "value": "7",
     "en": "Businessman/industrialist with 10+ employees"
    },
    {
     "value": "8",
     "en": "Self-employed/professional"
    },
    {
     "value": "9",
     "en": "Clerical/Salesman"
    },
    {
     "value": "10",
     "en": "Supervisory level"
    },
    {
     "value": "11",
     "en": "Officer/executive: junior"
    },
    {
     "value": "12",
     "en": "Officer/executive: middle/senior"
    }
   ]
  }
 },
 "ID": {
  "CB6": {
   "en": "What kinds of sources of drinking water are most commonly used in the household?",
   "local": "Jenis sumber air minum apakah yang paling sering digunakan di rumah tangga Anda?",
   "options": [
    {
     "en": "Branded bottled water",
     "local": "Air minum dalam botol bermerek",
     "points": 8,
     "value": "1"
    },
    {
     "en": "Refill drinking water",
     "local": "Air minum isi ulang",
     "points": 6,
     "value": "2"
    },
    {
     "en": "Metered tap water",
     "local": "Air keran meteran",
     "points": 5,
     "value": "3"
    },
    {
     "en": "Retailed tap water",
     "local": "Air keran yang dijual",
     "points": 5,
     "value": "4"
    },
    {
     "en": "Drilled/pumped well",
     "local": "Air sumur galian / pompa",
     "points": 4,
     "value": "5"
    },
    {
     "en": "Sheltered well",
     "local": "Air sumur penampungan",
     "points": 2,
     "value": "6"
    },
    {
     "en": "Not sheltered well",
     "local": "Air sumur yang tidak ditampung",
     "points": 2,
     "value": "7"
    },
    {
     "en": "Sheltered spring",
     "local": "Mata air yang ditampung",
     "points": 1,
     "value": "8"
    },
    {
     "en": "Not sheltered spring",
     "local": "Mata air yang tidak ditampung",
     "points": 1,
     "value": "9"
    },
    {
     "en": "River water",
     "local": "Air sungai",
     "points": 1,
     "value": "10"
    },
    {
     "en": "Rain water",
     "local": "Air Hujan",
     "points": 1,
     "value": "11"
    },
    {
     "en": "Others",
     "local": "Lainnya",
     "points": 1,
     "value": "12"
    }
   ]
  },
  "CB7": {
   "en": "What kind of fuel most commonly used in the household for daily cooking needs?",
   "local": "Jenis bahan bakar apakah yang paling sering digunakan rumah tangga Anda untuk kebutuhan memasak sehari-hari?",
   "options": [
    {
     "en": "Electricity",
     "local": "Listrik",
     "points": 5,
     "value": "1"
    },
    {
     "en": "Elpiji Gas - 12 KG",
     "local": "Gas Elpiji - 12 KG",
     "points": 4,
     "value": "2"
    },
    {
     "en": "Elpiji Gas - 3 KG",
     "local": "Gas Elpiji - 3 KG",
     "points": 2,
     "value": "3"
    },
    {
     "en": "Natural Gas (in KG)",
     "local": "Gas alami (dalam KG)",
     "points": 2,
     "value": "4"
    },
    {
     "en": "Kerosene",
     "local": "Minyak Tanah",
     "points": 2,
     "value": "5"
    },
    {
     "en": "Wood",
     "local": "Kayu Bakar",
     "points": 1,
     "value": "6"
    },
    {
     "en": "Charcoal",
     "local": "Arang",
     "points": 1,
     "value": "7"
    },
    {
     "en": "Briquette",
     "local": "Briket",
     "points": 1,
     "value": "8"
    },
    {
     "en": "Others",
     "local": "Lainnya",
     "points": 1,
     "value": "9"
    },
    {
     "en": "Not cooking",
     "local": "Tidak memasak",
     "points": 1,
     "value": "10"
    }
   ]
  },
  "CB8": {
   "en": "How much electrical power owned by this house?",
   "local": "Seberapa besar daya listrik yang dimiliki rumah ini?",
   "options": [
    {
     "en": "No electricity installed",
     "local": "Tidak ada listrik yang terpasang",
     "points": 1,
     "value": "1"
    },
    {
     "en": "450 watt or less",
     "local": "450 watt atau kurang",
     "points": 3,
     "value": "2"
    },
    {
     "en": "451-900 watt",
     "local": "451-900 watt",
     "points": 4,
     "value": "3"
    },
    {
     "en": "901 - 1300 watt",
     "local": "901 - 1300 watt",
     "points": 5,
     "value": "4"
    },
    {
     "en": "1301 - 2200 watt",
     "local": "1301 - 2200 watt",
     "points": 6,
     "value": "5"
    },
    {
     "en": "2201 watt or more",
     "local": "2201 watt atau lebih",
     "points": 8,
     "value": "6"
    },
    {
     "en": "Not metered",
     "local": "Tidak terukur",
     "points": 1,
     "value": "7"
    }
   ]
  },
  "CB9": {
   "en": "How much is your average household expenditure in a month ? (Coming from purchases, own production and giving). For food expenditures including : Rice, corn, wheat, rice flour, corn flour, cassava, sweet potato, potato, cassava, taro, sago, Fish / shrimp / squid / mussels fresh / salted / preserved, meat, eggs, milk, vegetables, nuts, fruits, Oil, beverage ingredients (sugar, tea, coffee, etc.), seasonings, instant noodles, crackers, bread, biscuits, porridge, meatballs, soft drinks, ice syrup, mineral water, alcohol, tobacco sticks, hand-rolled cigarettes, etc. For non-food expenditures including: Lease, contract, estimates of the rent per month, Electricity bills, telephone, gas, kerosene, Account home phone, toll-HP, public telephones, kiosks, Bath soap / shampoo, cosmetics, hair care / face, tissue, Cost of Education, Transportation, transportation, gasoline, diesel fuel, lubricating oils, Levies / charges, insurance paid per month",
   "local": "Seberapa besarkah rata-rata pengeluaran rumah tangga Anda dalam sebulan ? (Berasal dari pembelian, produksi sendiri dan pemberian). Untuk pengeluaran makanan termasuk : Beras, jagung, tepung, tepung beras, tepung jagung, ubi, ubi jalar, kentang, ubi, keladi, sagu, Ikan / udang / cumi / kerang yang segar / diasinkan / diawetkan, daging, telur, susu, sayuran, kacang, buah, Minyak goreng, bahan untuk membuat minuman (gula, teh, kopi, dll.), bumbu penyedap, mi instant, kraker, roti, biskuit, bubur, bakso, minuman ringan, es sirup, air putih, alkohol, rokok, rokok lintingan, dll. Untuk pengeluaran yang bukan makanan termasuk: Sewa, kontrak, perkiraan sewa per bulan, Tagihan listrik, telepon, gas, minyak tanah Tagihan telepon rumah, toll-HP, telepon umum, wartel Sabun mandi / shampo, kosmetik, perawatan rambut / muka, tisu, Biaya Pendidikan, Transportasi, bensin, bahan bakar solar, oli pelumas, Pungutan / biaya, asuransi yang dibayar tiap bulan",
   "options": [
    {
     "en": "Up to Rp 750,000",
     "local": "Mencapai Rp 750,000",
     "points": 1,
     "value": "1"
    },
    {
     "en": "Rp 750,001 - 900,000",
     "local": "Rp 750,001 - 900,000",
     "points": 2,
     "value": "2"
    },
    {
     "en": "Rp 900,001 - 1,250,000",
     "local": "Rp 900,001 - 1,250,000",
     "points": 2,
     "value": "3"
    },
    {
     "en": "Rp 1,250,001 - 1,750,000",
     "local": "Rp 1.250,001 - 1,750,000",
     "points": 3,
     "value": "4"
    },
    {
     "en": "Rp 1,750,001 - 2,500,000",
     "local": "Rp 1.750,001 - 2,500,000",
     "points": 3,
     "value": "5"
    },
    {
     "en": "Rp 2,500,001 - 4,000,000",
     "local": "Rp 2.500,001 - 4,000,000",
     "points": 3,
     "value": "6"
    },
    {
     "en": "Rp 4,000,001 - 5,000,000",
     "local": "Rp 4.000,001 - 5,000,000",
     "points": 3,
     "value": "7"
    },
    {
     "en": "Rp 5,000,001 - 6,000,000",
     "local": "Rp 5,000,001 - 6,000,000",
     "points": 4,
     "value": "8"
    },
    {
     "en": "Rp 6,000,001 - 7,000,000",
     "local": "Rp 6,000,001 - 7,000,000",
     "points": 4,
     "value": "9"
    },
    {
     "en": "More than Rp 7,000,000",
     "local": "Lebih dari Rp 7,000,000",
     "points": 5,
     "value": "10"
    }
   ]
  }
 },
 "DO": {
  "CD1": {
   "en": "What is the head of the household’s education level?",
   "local": "¿Cuál es el último nivel de educación del jefe de familia (último año de educación completa)?",
   "options": [
    {
     "value": "1",
     "en": "No education",
     "points": 0,
     "local": "Sin estudios"
    },
    {
     "value": "2",
     "en": "Incomplete primary",
     "points": 1,
     "local": "Primaria incompleta"
    },
    {
     "value": "3",
     "en": "Complete primary",
     "points": 1,
     "local": "Primaria completa"
    },
    {
     "value": "4",
     "en": "Incomplete secondary",
     "points": 2,
     "local": "Secundaria incompleta"
    },
    {
     "value": "5",
     "en": "Complete secondary",
     "points": 2,
     "local": "Secundaria completa"
    },
    {
     "value": "6",
     "en": "Incomplete technical school",
     "points": 2,
     "local": "Técnico incompleto"
    },
    {
     "value": "7",
     "en": "Complete technical school",
     "points": 2,
     "local": "Técnico completo"
    },
    {
     "value": "8",
     "en": "Incomplete university",
     "points": 4,
     "local": "Universitaria incompleta"
    },
    {
     "value": "9",
     "en": "Complete university",
     "points": 4,
     "local": "Universitaria completa"
    },
    {
     "value": "10",
     "en": "Post graduate studies complete",
     "points": 7,
     "local": "Estudios de posgrado"
    }
   ]
  },
  "CD2": {
   "en": "What is the occupation of the head of the household?",
   "local": "¿Cuál es la ocupación del jefe de familia?",
   "options": [
    {
     "value": "1",
     "en": "Possess own business",
     "points": 5,
     "local": "Posee negocio propio"
    },
    {
     "value": "2",
     "en": "Director or high manager of an organization",
     "points": 7,
     "local": "Directivo o alto gerente de una organización"
    },
    {
     "value": "3",
     "en": "Supervisor or professional of an organization",
     "points": 6,
     "local": "Supervisor o profesional de una organización"
    },
    {
     "value": "4",
     "en": "Office employee",
     "points": 4,
     "local": "Empleado de oficina"
    },
    {
     "value": "5",
     "en": "Self-employed professional",
     "points": 7,
     "local": "Profesional de libre ejercicio"
    },
    {
     "value": "6",
     "en": "Student",
     "points": 1,
     "local": "Estudiante"
    },
    {
     "value": "7",
     "en": "Housewife",
     "points": 1,
     "local": "Ama de casa"
    },
    {
     "value": "8",
     "en": "Unemployed",
     "points": 0,
     "local": "Desempleado"
    },
    {
     "value": "9",
     "en": "Retired",
     "points": 4,
     "local": "Jubilado"
    },
    {
     "value": "10",
     "en": "Has occasional jobs / Freelance",
     "points": 5,
     "local": "Hace trabajos ocasionales"
    }
   ]
  },
  "CD3": {
   "en": "Do you have full time or half time maids in your household?",
   "local": "¿Tiene usted una empleada doméstica de tiempo completo o medio tiempo en su hogar?",
   "options": [
    {
     "value": "1",
     "en": "Full time",
     "points": 2,
     "local": "Tiempo completo"
    },
    {
     "value": "2",
     "en": "Half time",
     "points": 1,
     "local": "Medio tiempo"
    },
    {
     "value": "3",
     "en": "Don’t have",
     "points": 0,
     "local": "No tengo empleada doméstica"
    }
   ]
  },
  "CD4": {
   "en": "Which option best represents your household's total monthly spending on food?",
   "local": "¿Cuál de los siguientes rangos representa mejor el dinero que gasta su hogar en comida, al mes?",
   "options": [
    {
     "value": "1",
     "en": "Less than RD$5,000",
     "local": "Menos de RD$5,000"
    },
    {
     "value": "2",
     "en": "From RD$ 5,001 to RD$10,000",
     "local": "de RD$ 5,001 a RD$10,000"
    },
    {
     "value": "3",
     "en": "From RD$ 10,001 to RD$20,000",
     "local": "de RD$ 10,001 a RD$20,000"
    },
    {
     "value": "4",
     "en": "From RD$ 20,001 to RD$30,000",
     "local": "de RD$ 20,001 a RD$30,000"
    },
    {
     "value": "5",
     "en": "From RD$ 30,001 to RD$40,000",
     "local": "de RD$ 30,001 a RD$40,000"
    },
    {
     "value": "6",
     "en": "More than RD$40,000",
     "local": "más de RD$40,000"
    }
   ]
  },
  "CD5": {
   "en": "Of what year is the newest own car do you have in your household?",
   "local": "¿Qué modelo es el carro de uso personal (excluyendo taxis, etc.) más nuevo que tiene en su hogar?",
   "options": [
    {
     "value": "1",
     "en": "2000 or earlier",
     "local": "2000 o menor"
    },
    {
     "value": "2",
     "en": "2001 to 2006",
     "local": "2001 a 2006"
    },
    {
     "value": "3",
     "en": "2007 to 2011",
     "local": "2007 a 2011"
    },
    {
     "value": "4",
     "en": "2012 to 2015",
     "local": "2012 a 2015"
    },
    {
     "value": "5",
     "en": "2016 or newest",
     "local": "2016 o más nuevo"
    },
    {
     "value": "6",
     "en": "I do not have a own car",
     "local": "No tengo carro de uso personal"
    }
   ]
  },
  "CD6": {
   "en": "Do you usually take vacations with your family in or out of the country?",
   "local": "¿Acostumbra tomar vacaciones dentro o fuera del país?",
   "options": [
    {
     "value": "1",
     "en": "In the country",
     "points": 1,
     "local": "Dentro del país"
    },
    {
     "value": "2",
     "en": "Both",
     "points": 4,
     "local": "Dentro y fuera del país"
    },
    {
     "value": "3",
     "en": "Out of the country",
     "points": 3,
     "local": "Fuera del país"
    },
    {
     "value": "4",
     "en": "Don’t take vacations",
     "points": 0,
     "local": "No toma vacaciones"
    }
   ]
  },
  "CD7": {
   "en": "Do you have any of the following possessions in your home?",
   "local": "¿Cuáles de los siguientes bienes tienen en su hogar?",
   "options": [
    {
     "value": "1",
     "en": "Internet at home",
     "local": "Internet en el Hogar"
    },
    {
     "value": "2",
     "en": "Clothes dryer",
     "local": "Secadora de Ropa"
    },
    {
     "value": "3",
     "en": "Hot water in all your house",
     "local": "Agua Caliente en toda la Casa"
    },
    {
     "value": "4",
     "en": "Microwave",
     "local": "Microondas"
    },
    {
     "value": "5",
     "en": "Air conditioner",
     "local": "Aire acondicionado"
    },
    {
     "value": "6",
     "en": "None of these",
     "local": "Ninguno de estos"
    }
   ]
  }
 },
 "CR": {
  "CCR1": {
   "en": "What is the occupation of the head of the household?",
   "local": "¿Cuál es la ocupación del o de la jefe de familia?",
   "options": [
    {
     "value": "1",
     "en": "Possess own business",
     "points": 5,
     "local": "Posee negocio propio"
    },
    {
     "value": "2",
     "en": "Director or high manager of an organization",
     "points": 7,
     "local": "Directivo o alto gerente de una organización"
    },
    {
     "value": "3",
     "en": "Supervisor or professional of an organization",
     "points": 6,
     "local": "Supervisor o profesional de una organización"
    },
    {
     "value": "4",
     "en": "Office employee",
     "points": 4,
     "local": "Empleado de oficina"
    },
    {
     "value": "5",
     "en": "Self-employed professional",
     "points": 7,
     "local": "Profesional de libre ejercicio"
    },
    {
     "value": "6",
     "en": "Student",
     "points": 1,
     "local": "Estudiante"
    },
    {
     "value": "7",
     "en": "Housewife",
     "points": 1,
     "local": "Ama de casa"
    },
    {
     "value": "8",
     "en": "Unemployed",
     "points": 0,
     "local": "Desempleado"
    },
    {
     "value": "9",
     "en": "Retired",
     "points": 4,
     "local": "Jubilado"
    },
    {
     "value": "10",
     "en": "Has occasional jobs / Freelance",
     "points": 5,
     "local": "Hace trabajos ocasionales / freelance"
    }
   ]
  },
  "CCR2": {
   "en": "What is the head of the household’s education level?",
   "local": "¿Cuál es el último nivel de educación del o de la Jefe de familia (último año de educación completa)?",
   "options": [
    {
     "value": "1",
     "en": "No education",
     "points": 0,
     "local": "Sin estudios"
    },
    {
     "value": "2",
     "en": "Incomplete primary",
     "points": 1,
     "local": "Primaria incompleta"
    },
    {
     "value": "3",
     "en": "Complete primary",
     "points": 1,
     "local": "Primaria completa"
    },
    {
     "value": "4",
     "en": "Incomplete secondary",
     "points": 2,
     "local": "Secundaria incompleta"
    },
    {
     "value": "5",
     "en": "Complete secondary",
     "points": 2,
     "local": "Secundaria completa"
    },
    {
     "value": "6",
     "en": "Incomplete technical school",
     "points": 2,
     "local": "Diversificada incompleta"
    },
    {
     "value": "7",
     "en": "Complete technical school",
     "points": 2,
     "local": "Diversificada completa"
    },
    {
     "value": "8",
     "en": "Incomplete university",
     "points": 4,
     "local": "Universidad incompleta"
    },
    {
     "value": "9",
     "en": "Complete university",
     "points": 4,
     "local": "Universidad completa"
    },
    {
     "value": "10",
     "en": "Post graduate studies complete",
     "points": 7,
     "local": "Estudios de postgrado"
    }
   ]
  },
  "CCR3": {
   "en": "Do you have full time or half time maids in your household?",
   "local": "¿Tiene usted una empleada doméstica de tiempo completo o medio tiempo en su hogar?",
   "options": [
    {
     "value": "1",
     "en": "Full time",
     "points": 2,
     "local": "Tiempo completo"
    },
    {
     "value": "2",
     "en": "Half time",
     "points": 1,
     "local": "Medio tiempo"
    },
    {
     "value": "3",
     "en": "Don’t have",
     "points": 0,
     "local": "No tengo"
    }
   ]
  },
  "CCR4": {
   "en": "Do you usually take vacations with your family in or out of the country?",
   "local": "¿Acostumbra tomar vacaciones con su familia dentro o fuera del país?",
   "options": [
    {
     "value": "1",
     "en": "In the country",
     "points": 1,
     "local": "Dentro del país"
    },
    {
     "value": "2",
     "en": "Both",
     "points": 4,
     "local": "Dentro y fuera del país"
    },
    {
     "value": "3",
     "en": "Out of the country",
     "points": 3,
     "local": "Fuera del país"
    },
    {
     "value": "4",
     "en": "Don’t take vacations",
     "points": 0,
     "local": "No tomo vacaciones"
    }
   ]
  },
  "CCR5": {
   "en": "How many own cars do you have in your household?",
   "local": "¿Cuántos carros de uso personal (excluyendo taxis, etc.) tiene en su hogar?",
   "options": [
    {
     "value": "1",
     "en": "1 car",
     "points": 1,
     "local": "1"
    },
    {
     "value": "2",
     "en": "2 cars",
     "points": 2,
     "local": "2"
    },
    {
     "value": "3",
     "en": "3 cars or more",
     "points": 3,
     "local": "3 o más"
    },
    {
     "value": "4",
     "en": "None",
     "points": 0,
     "local": "Ninguno"
    }
   ]
  },
  "CCR6": {
   "en": "What year is your newest car?",
   "local": "¿De qué año es su carro más reciente?",
   "options": [
    {
     "value": "1",
     "en": "Year 2000 or earlier",
     "points": 0,
     "local": "Año 2000 o menor"
    },
    {
     "value": "2",
     "en": "Year 2001 to 2006",
     "points": 1,
     "local": "Año 2001 a 2006"
    },
    {
     "value": "3",
     "en": "2007 to 2011",
     "points": 1,
     "local": "2007 a 2011"
    },
    {
     "value": "4",
     "en": "2012 to 2019",
     "points": 2,
     "local": "2012 a 2019"
    },
    {
     "value": "5",
     "en": "I don't have a car",
     "local": "No tengo carro",
     "points": 0
    }
   ]
  },
  "CCR9": {
   "en": "Which option best represents your total monthly household incomes?",
   "local": "¿Cuál de los siguientes rangos representa el ingreso mensual total de su hogar?",
   "options": [
    {
     "value": "1",
     "en": "Less than C 250.000",
     "points": 0,
     "local": "Menos de C 250.000"
    },
    {
     "value": "2",
     "en": "C 251.000 to C 337.500",
     "points": 1,
     "local": "C 251.000 a C 337.500"
    },
    {
     "value": "3",
     "en": "C 337.501 to C 450.000",
     "points": 2,
     "local": "C 337.501 a C 450.000"
    },
    {
     "value": "4",
     "en": "C 451.000 to C 512.500",
     "points": 3,
     "local": "C 451.000 a C 512.500"
    },
    {
     "value": "5",
     "en": "C 512.501 to C 600.000",
     "points": 4,
     "local": "C 512.501 a C 600.000"
    },
    {
     "value": "6",
     "en": "C 601.000 to C 687.500",
     "points": 5,
     "local": "C 601.000 a C 687.500"
    },
    {
     "value": "7",
     "en": "C 687.501 to C 775.000",
     "points": 6,
     "local": "C 687.501 a C 775.000"
    },
    {
     "value": "8",
     "en": "C 775.001 to C 862.500",
     "points": 7,
     "local": "C 775.001 a C 862.500"
    },
    {
     "value": "9",
     "en": "C 862.501 or more",
     "points": 9,
     "local": "C 862.501 o más"
    }
   ]
  },
  "CC10": {
   "en": "Which of the following do you have in your home? Choose all that apply.",
   "local": "¿Cuáles de las siguientes posesiones tiene en su hogar? Marque todas las que correspondan.",
   "options": [
    {
     "value": "1",
     "en": "Internet at home",
     "local": "Internet en el hogar",
     "points": 1
    },
    {
     "value": "2",
     "en": "Clothes dryer",
     "local": "Secadora de ropa",
     "points": 1
    },
    {
     "value": "3",
     "en": "Hot water in all your house",
     "local": "Agua caliente en toda la casa",
     "points": 1
    },
    {
     "value": "4",
     "en": "Microwave",
     "local": "Microondas",
     "points": 1
    },
    {
     "value": "5",
     "en": "Air conditioner",
     "local": "Aire acondicionado",
     "points": 1
    },
    {
     "value": "6",
     "en": "None of these",
     "local": "Ninguna de estas",
     "points": 0
    }
   ]
  }
 },
 "SV": {
  "CCR1": {
   "en": "What is the occupation of the head of the household?",
   "local": "¿Cuál es la ocupación del o de la jefe de familia?",
   "options": [
    {
     "value": "1",
     "en": "Housewife / Student",
     "points": 1,
     "local": "Ama de casa / Estudiante"
    },
    {
     "value": "2",
     "en": "Non-specialized work",
     "points": 2,
     "local": "Trabajo no especializado"
    },
    {
     "value": "3",
     "en": "Semi-specialized work",
     "points": 3,
     "local": "Trabajo semi-especializado"
    },
    {
     "value": "4",
     "en": "Specialized work",
     "points": 4,
     "local": "Trabajo especializado"
    },
    {
     "value": "5",
     "en": "White collar worker / Small owner",
     "points": 5,
     "local": "Trabajador de cuello blanco / Pequeño propietario"
    },
    {
     "value": "6",
     "en": "Professional I",
     "points": 6,
     "local": "Profesional I"
    },
    {
     "value": "7",
     "en": "Professional II / Manager",
     "points": 7,
     "local": "Profesional II / Gerente"
    }
   ]
  },
  "CCR2": {
   "en": "What is the head of the household’s education level?",
   "local": "¿Cuál es el último nivel de educación del o de la Jefe de familia (último año de educación completa)?",
   "options": [
    {
     "value": "1",
     "en": "No education",
     "points": 0,
     "local": "Sin estudios"
    },
    {
     "value": "2",
     "en": "Incomplete primary",
     "points": 1,
     "local": "Primaria incompleta"
    },
    {
     "value": "3",
     "en": "Complete primary",
     "points": 1,
     "local": "Primaria completa"
    },
    {
     "value": "4",
     "en": "Incomplete secondary",
     "points": 2,
     "local": "Secundaria incompleta"
    },
    {
     "value": "5",
     "en": "Complete secondary",
     "points": 2,
     "local": "Secundaria completa"
    },
    {
     "value": "6",
     "en": "Incomplete technical school",
     "points": 3,
     "local": "Diversificada incompleta"
    },
    {
     "value": "7",
     "en": "Complete technical school",
     "points": 3,
     "local": "Diversificada completa"
    },
    {
     "value": "8",
     "en": "Incomplete university",
     "points": 4,
     "local": "Universidad incompleta"
    },
    {
     "value": "9",
     "en": "Complete university",
     "points": 5,
     "local": "Universidad completa"
    },
    {
     "value": "10",
     "en": "Post graduate studies complete",
     "points": 6,
     "local": "Estudios de postgrado"
    }
   ]
  },
  "CCR3": {
   "en": "Do you have full time or half time maids in your household?",
   "local": "¿Tiene usted empleados domésticos en su hogar?.",
   "options": [
    {
     "value": "1",
     "en": "Yes, I have 1 domestic employee",
     "points": 1,
     "local": "Sí, tengo 1 empleado/a doméstico/a"
    },
    {
     "value": "2",
     "en": "Yes, I have 2 domestic employees",
     "points": 2,
     "local": "Sí, tengo 2 empleados/as domésticos/as"
    },
    {
     "value": "3",
     "en": "Yes, I have 3 domestic employees",
     "points": 3,
     "local": "Sí, tengo 3 empleados/as domésticos/as"
    },
    {
     "value": "4",
     "en": "Yes, I have 4 or more domestic employees",
     "points": 4,
     "local": "Sí, tengo 4 o más empleados/as domésticos/as"
    },
    {
     "value": "5",
     "en": "I do not have domestic employees",
     "points": 0,
     "local": "No tengo empleados/as domésticos/as"
    }
   ]
  },
  "CCR4": {
   "en": "Do you usually take vacations with your family in or out of the country?",
   "local": "¿Acostumbra tomar vacaciones con su familia dentro o fuera del país?",
   "options": [
    {
     "value": "1",
     "en": "In the country",
     "points": 1,
     "local": "Dentro del país"
    },
    {
     "value": "2",
     "en": "Both",
     "points": 3,
     "local": "Dentro y fuera del país"
    },
    {
     "value": "3",
     "en": "Out of the country",
     "points": 2,
     "local": "Fuera del país"
    },
    {
     "value": "4",
     "en": "Don’t take vacations",
     "points": 0,
     "local": "No tomo vacaciones"
    }
   ]
  },
  "CCR5": {
   "en": "How many own cars do you have in your household?",
   "local": "¿Cuántos carros de uso personal (excluyendo taxis, etc.) tiene en su hogar?",
   "options": [
    {
     "value": "1",
     "en": "1 car",
     "points": 1,
     "local": "1"
    },
    {
     "value": "2",
     "en": "2 cars",
     "points": 2,
     "local": "2"
    },
    {
     "value": "3",
     "en": "3 cars or more",
     "points": 3,
     "local": "3 o más"
    },
    {
     "value": "4",
     "en": "None",
     "points": 0,
     "local": "Ninguno"
    }
   ]
  },
  "CCR6": {
   "en": "What year is the most recent car?",
   "local": "¿Qué año/modelo es el carro más reciente que Ud. posee?",
   "options": [
    {
     "value": "1",
     "en": "Year 2000 or earlier",
     "points": 1,
     "local": "Año 2000 o menor"
    },
    {
     "value": "2",
     "en": "Year 2001 to 2006",
     "points": 2,
     "local": "Año 2001 a 2006"
    },
    {
     "value": "3",
     "en": "2007 to 2011",
     "points": 3,
     "local": "2007 a 2011"
    },
    {
     "value": "4",
     "en": "2012 to 2019",
     "points": 4,
     "local": "2012 a 2019"
    },
    {
     "value": "5",
     "en": "I don't have a car",
     "local": "No tengo carro",
     "points": 0
    }
   ]
  },
  "CCR9": {
   "en": "Which option on this card best represents your total monthly household incomes?",
   "local": "¿Cuál de los siguientes rangos representa el mayor ingreso mensual de su hogar?",
   "options": [
    {
     "value": "1",
     "en": "Less than 150",
     "points": 1,
     "local": "Menos de 150"
    },
    {
     "value": "2",
     "en": "Between 150 and 300",
     "points": 2,
     "local": "Entre 150 y 300"
    },
    {
     "value": "3",
     "en": "Between 301 and 500",
     "points": 3,
     "local": "Entre 301 y 500"
    },
    {
     "value": "4",
     "en": "Between 501 and 1000",
     "points": 4,
     "local": "Entre 501 y 1000"
    },
    {
     "value": "5",
     "en": "More than 1000",
     "points": 5,
     "local": "Más de 1000"
    }
   ]
  },
  "CC10": {
   "en": "Which of the following do you have in your home? Choose all that apply.",
   "local": "¿Cuáles de las siguientes posesiones tiene en su hogar? Marque todas las que correspondan.",
   "options": [
    {
     "value": "1",
     "en": "Computer",
     "local": "Computadora",
     "points": 1
    },
    {
     "value": "2",
     "en": "Internet at Home",
     "local": "Internet en el Hogar",
     "points": 1
    },
    {
     "value": "3",
     "en": "You or Children in Private school",
     "local": "Ud o Hijos en colegio Privado",
     "points": 1
    },
    {
     "value": "4",
     "en": "Cable TV",
     "local": "Televisión por Cable",
     "points": 1
    },
    {
     "value": "5",
     "en": "Microwave oven",
     "local": "Microondas",
     "points": 1
    },
    {
     "value": "6",
     "en": "LCD / LED TV more than 40 \"",
     "local": "TV LCD/LED más de 40”",
     "points": 1
    },
    {
     "value": "7",
     "en": "Clothes dryer (in addition to the washing machine)",
     "local": "Secadora de ropa (además de la lavadora)",
     "points": 1
    },
    {
     "value": "8",
     "en": "None of these",
     "local": "Ninguna de estas",
     "points": 0
    }
   ]
  }
 },
 "PA": {
  "CVAC": {
   "en": "Now, I will ask some questions about you and your family. This information is confidential and will be used only for the analysis of this project. Where do you usually take vacations with your family?",
   "local": "Ahora, le voy a hacer unas preguntas sobre Ud. y su familia. Esta información es confidencial y será usada únicamente para el análisis de este estudio. ¿Dónde acostumbra a tomar vacaciones con su familia?",
   "options": [
    {
     "value": "1",
     "en": "Inside the country",
     "points": 1,
     "local": "Dentro del país"
    },
    {
     "value": "2",
     "en": "Outside the country",
     "points": 2,
     "local": "Fuera del país"
    },
    {
     "value": "3",
     "en": "Both",
     "points": 3,
     "local": "Ambas"
    },
    {
     "value": "4",
     "en": "I do not take vacations",
     "points": 0,
     "local": "No tomo vacaciones"
    }
   ]
  },
  "CJEF": {
   "en": "What is the occupation of the head of the family?",
   "local": "¿Cuál es la ocupación actual del jefe de familia?",
   "options": [
    {
     "value": "1",
     "en": "Housewife / Student",
     "points": 1,
     "local": "Ama de casa / Estudiante"
    },
    {
     "value": "2",
     "en": "Non-specialized work",
     "points": 2,
     "local": "Trabajo no especializado"
    },
    {
     "value": "3",
     "en": "Semi-specialized work",
     "points": 3,
     "local": "Trabajo semi-especializado"
    },
    {
     "value": "4",
     "en": "Specialized work",
     "points": 4,
     "local": "Trabajo especializado"
    },
    {
     "value": "5",
     "en": "White collar worker / Small owner",
     "points": 5,
     "local": "Trabajador de cuello blanco / Pequeño propietario"
    },
    {
     "value": "6",
     "en": "Professional I",
     "points": 6,
     "local": "Profesional I"
    },
    {
     "value": "7",
     "en": "Professional II / Manager",
     "points": 7,
     "local": "Profesional II / Gerente"
    },
    {
     "value": "8",
     "en": "It does not work",
     "points": 0,
     "local": "No trabaja"
    }
   ]
  },
  "CESC2": {
   "en": "What is the head of household's education level(last year of studies)?",
   "local": "¿Cuál fue el último año de estudios que el jefe de familia completó?",
   "options": [
    {
     "value": "1",
     "en": "Primary Incomplete/Complete",
     "points": 1,
     "local": "Primaria Incompleta/completa"
    },
    {
     "value": "2",
     "en": "Basics Incomplete",
     "points": 2,
     "local": "Básicos incompleto"
    },
    {
     "value": "3",
     "en": "Basics Complete",
     "points": 2,
     "local": "Básicos completo"
    },
    {
     "value": "4",
     "en": "Diversified Incomplete",
     "points": 3,
     "local": "Diversificado incompleto"
    },
    {
     "value": "5",
     "en": "Diversified Complete",
     "points": 3,
     "local": "Diversificado completo"
    },
    {
     "value": "6",
     "en": "University Incomplete",
     "points": 4,
     "local": "Universitaria incompleta"
    },
    {
     "value": "7",
     "en": "University Complete",
     "points": 5,
     "local": "Universitaria completa"
    },
    {
     "value": "8",
     "en": "Postgrad Studies",
     "points": 6,
     "local": "Post-grado"
    },
    {
     "value": "9",
     "en": "No Formal Schooling",
     "points": 0,
     "local": "No estudio"
    }
   ]
  },
  "CCAS": {
   "en": "In your house you have:",
   "local": "En su casa cuenta con:",
   "options": [
    {
     "value": "1",
     "en": "Computer",
     "points": 1,
     "local": "Computadora"
    },
    {
     "value": "2",
     "en": "Internet at Home",
     "points": 1,
     "local": "Internet en el Hogar"
    },
    {
     "value": "3",
     "en": "LCD / LED TV more than 36 \"",
     "points": 1,
     "local": "TV LCD/LED más de 36”"
    },
    {
     "value": "4",
     "en": "Cable TV",
     "points": 1,
     "local": "Televisión por cable"
    },
    {
     "value": "5",
     "en": "Microwave oven",
     "points": 1,
     "local": "Microondas"
    },
    {
     "value": "6",
     "en": "Toaster",
     "points": 1,
     "local": "Tostador de pan"
    },
    {
     "value": "7",
     "en": "Air conditioner",
     "points": 1,
     "local": "Aire acondicionado"
    },
    {
     "value": "8",
     "en": "Children in private school",
     "points": 1,
     "local": "Hijos en colegio privado"
    },
    {
     "value": "9",
     "en": "Clothes dryer (in addition to the washing machine)",
     "points": 1,
     "local": "Secadora de ropa (además de la lavadora)"
    },
    {
     "value": "10",
     "en": "None",
     "points": 0,
     "local": "Ninguna"
    }
   ]
  },
  "CEMPL": {
   "en": "Number of domestic help at home?",
   "local": "¿Número de empleados en el hogar?",
   "options": [
    {
     "value": "1",
     "en": "1",
     "points": 1,
     "local": "1"
    },
    {
     "value": "2",
     "en": "2",
     "points": 2,
     "local": "2"
    },
    {
     "value": "3",
     "en": "3",
     "points": 3,
     "local": "3"
    },
    {
     "value": "4",
     "en": "4 or more",
     "points": 4,
     "local": "4 o más"
    },
    {
     "value": "5",
     "en": "None",
     "points": 0,
     "local": "Ninguno"
    }
   ]
  },
  "CCOM": {
   "en": "How much did your family spent last month on groceries?",
   "local": "¿Cuánto gastó su familia el último mes en alimentación?",
   "options": [
    {
     "value": "1",
     "en": "Less than 200",
     "points": 1,
     "local": "Menos de 200"
    },
    {
     "value": "2",
     "en": "201 to 300",
     "points": 2,
     "local": "201 a 300"
    },
    {
     "value": "3",
     "en": "301 to 500",
     "points": 3,
     "local": "301 a 500"
    },
    {
     "value": "4",
     "en": "501 to 750",
     "points": 4,
     "local": "501 a 750"
    },
    {
     "value": "5",
     "en": "751 to 1000",
     "points": 5,
     "local": "751 a 1000"
    },
    {
     "value": "6",
     "en": "More than 1001",
     "points": 6,
     "local": "Más de 1001"
    }
   ]
  },
  "CVEH": {
   "en": "Which year is the newest vehicle (excluding taxis) for personal use at your household?",
   "local": "¿Cuál es el modelo del vehículo de uso personal (excluyendo taxis, etc.) más reciente que tiene?",
   "options": [
    {
     "value": "1",
     "en": "2000 Or Older",
     "points": 1,
     "local": "Modelo anterior al año 2000"
    },
    {
     "value": "2",
     "en": "2001 To 2005",
     "points": 2,
     "local": "Modelo 2000 al 2005"
    },
    {
     "value": "3",
     "en": "2006 To 2014",
     "points": 3,
     "local": "Modelo 2006 al 2014"
    },
    {
     "value": "4",
     "en": "2015 Or Newer",
     "points": 4,
     "local": "Modelo 2015 en adelante"
    },
    {
     "value": "5",
     "en": "Don't Have A Car For Personal Use",
     "points": 0,
     "local": "No tengo vehiculo de uso personal"
    }
   ]
  }
 },
 "PE": {
  "CSCH2": {
   "en": "What is the head of households' education level (last year of education completed)?",
   "local": "¿Cuál es el último nivel de educación del sostén del hogar (último año de educación completa)?",
   "options": [
    {
     "value": "1",
     "en": "No Education / Initial Education",
     "local": "Sin educación/educación inicial"
    },
    {
     "value": "2",
     "en": "Primary incomplete or complete / Secondary incomplete",
     "local": "Primaria incompleta/primaria completa / secundaria incompleta/secundaria completa"
    },
    {
     "value": "3",
     "en": "Secondary Complete / Superior Technical Incomplete",
     "local": "Secundaria completa/ superior técnico incompleta"
    },
    {
     "value": "4",
     "en": "Superior Technical Complete",
     "local": "Superior técnico completa"
    },
    {
     "value": "5",
     "en": "Superior Univ. Incomplete",
     "local": "Superior universitaria incompleta"
    },
    {
     "value": "6",
     "en": "Superior University Complete",
     "local": "Superior universitaria completa"
    },
    {
     "value": "7",
     "en": "Post - University Degree",
     "local": "Posgrado universitario"
    }
   ]
  },
  "CPOSS": {
   "en": "Which of the following possessions do you have in your house?",
   "local": "¿Cuál de estos bienes tiene en su hogar que estén funcionando?",
   "options": [
    {
     "value": "1",
     "en": "Working computer or laptop",
     "local": "Computadora o laptop en funcionamiento"
    },
    {
     "value": "2",
     "en": "Working washing machine",
     "local": "Lavadora en funcionamiento"
    },
    {
     "value": "3",
     "en": "Working microwave",
     "local": "Horno microondas en funcionamiento"
    },
    {
     "value": "4",
     "en": "Working refrigerator",
     "local": "Refrigeradora/ congeladora en funcionamiento"
    },
    {
     "value": "5",
     "en": "None",
     "local": "Ninguno"
    }
   ]
  },
  "CTAX": {
   "en": "Which of the following goods or services do you have in your home that is working?",
   "local": "¿Cuál de los siguientes bienes o servicios tiene en su hogar que esté funcionando?",
   "options": [
    {
     "value": "1",
     "en": "Car or van only for private use (no taxi or auto of the company)",
     "local": "Auto o camioneta solo para uso particular (no taxi ni auto de la empresa)"
    },
    {
     "value": "2",
     "en": "Domestic service at home paid (minimum going home at once per week)",
     "local": "Servicio doméstico en el hogar pagado (mínimo que vaya al hogar una vez por semana)"
    },
    {
     "value": "3",
     "en": "None",
     "local": "Ninguno"
    }
   ]
  },
  "CAMN": {
   "en": "Which is the main material on your home floors?",
   "local": "¿Cuál es el material predominante en los pisos de su vivienda?",
   "options": [
    {
     "value": "1",
     "en": "Soil / other material (sand and unpolished plank)",
     "local": "Tierra / otro material (arena y tablones sin pulir)"
    },
    {
     "value": "2",
     "en": "Unpolished or polished cement/ wood plank",
     "local": "Cemento sin pulir o pulido / madera (entablados)/ tapizón"
    },
    {
     "value": "3",
     "en": "Tile/ flagstone/ /vinyl floor/ceramic",
     "local": "Losetas / terrazos, mayólicas, cerámicos, vinílicos, mosaico o similares"
    },
    {
     "value": "4",
     "en": "Laminated wood type, asphalt",
     "local": "Laminado tipo madera, láminas asfálticas o similares"
    },
    {
     "value": "5",
     "en": "Parquet/ polish wood/ carpet/marble/terrazzo",
     "local": "Parquet o madera pulida y similares; porcelanato, alfombra, mármol"
    }
   ]
  },
  "CHEA": {
   "en": "To which health benefit system is the head of household affiliated?",
   "local": "¿A qué sistema de prestaciones de salud está afiliado el jefe de hogar?",
   "options": [
    {
     "value": "1",
     "en": "Not affiliated with any insurance / comprehensive health insurance (sis)",
     "local": "No está afiliado a ningún seguro/ seguro integral de salud (sis)"
    },
    {
     "value": "2",
     "en": "Essalud",
     "local": "Essalud"
    },
    {
     "value": "3",
     "en": "Seguro salud ffaa / police",
     "local": "Seguro salud ffaa/ policiales"
    },
    {
     "value": "4",
     "en": "Health provider entity (eps) / private health insurance",
     "local": "Entidad prestadora de salud (eps)/ seguro privado de salud"
    }
   ]
  },
  "CEXT": {
   "en": "What is the predominant material in the exterior walls of your home? (NO COATING, IT IS THE MATERIAL)",
   "local": "¿Cuál es el material predominante en las paredes exteriores de su vivienda? (NO REVESTIMIENTO, ES EL MATERIAL)",
   "options": [
    {
     "value": "1",
     "en": "Mat",
     "local": "Estera"
    },
    {
     "value": "2",
     "en": "Wood / stone with mud / quincha (cane with mud) / tapia / adobe",
     "local": "Madera/ piedra con barro/ quincha (caña con barro)/ tapia/ adobe"
    },
    {
     "value": "3",
     "en": "Stone or ashlar with lime or cement",
     "local": "Piedra o sillar con cal o cemento"
    },
    {
     "value": "4",
     "en": "Brick or cement block",
     "local": "Ladrillo o bloque de cemento"
    }
   ]
  },
  "CBTH": {
   "en": "The bathroom or toilet that you have in your home is CONNECTED to:",
   "local": "El baño o servicio higiénico que tiene en su hogar está CONECTADO a:",
   "options": [
    {
     "value": "1",
     "en": "Do not have a bathroom",
     "local": "No tiene baño"
    },
    {
     "value": "2",
     "en": "Bathroom that goes to a blind well, silo, letrine, septic well, river, acequia or channel within or out of the home",
     "local": "Baño que da a un pozo ciego, silo, letrina, pozo séptico, río, acequia o canal dentro o fuera del hogar"
    },
    {
     "value": "3",
     "en": "Shared bath out of housing. (exam: quintas, corralones, rooms with shared bathroom, etc.)",
     "local": "Baño compartido fuera de la vivienda. (ejem: quintas, corralones, cuartos con baño compartido, etc.)"
    },
    {
     "value": "4",
     "en": "Bathroom inside the house",
     "local": "Baño dentro de la vivienda"
    }
   ]
  }
 },
 "GB": {
  "CWRK": {
   "en": "Please indicate which occupational group the Chief Income Earner in your household belongs to, or which group description best fits. The Chief Income Earner is the person in your household with the largest income. If the Chief Income Earner is retired and has an occupational pension please answer for their most recent occupation. If the Chief Income Earner is not in paid employment but has been out of work for less than 6 months, please answer for their most recent occupation.",
   "options": [
    {
     "value": "1",
     "en": "Higher managerial / Professional / Administrative (e.g. Established Doctor, Solicitor, Board Director in a large organization (200+ employees), Top level civil servant or public service employee)"
    },
    {
     "value": "2",
     "en": "Intermediate managerial / Professional / Administrative (e.g. Newly qualified (under 3 years) Doctor, Solicitor, Board director in a small organization, Middle manager in large organization, Principal officer in civil service or local government)"
    },
    {
     "value": "3",
     "en": "Supervisory / Clerical / Junior managerial or professional / Administrative / Student (e.g. Office worker, Student Doctor, Foreman with 25+ employees, Salesperson, etc.)"
    },
    {
     "value": "4",
     "en": "Skilled manual worker (e.g. Skilled Bricklayer, Carpenter, Plumber, Painter, Bus or Ambulance Driver, HGV driver, AA patrolman, Pub or Bar worker, etc.)"
    },
    {
     "value": "5",
     "en": "Semi or unskilled manual work (e.g. Manual workers, all Apprentices to the skilled trades, Caretaker, Park keeper, non-HGV driver, Shop assistant)"
    },
    {
     "value": "6",
     "en": "Casual worker - not in permanent employment / Housewife / Homemaker / Retired and living on state pension / Unemployed or not working due to long-term sickness / Full-time caregiver of other household member"
    }
   ]
  }
 },
 "FR": {
  "COCC2": {
   "en": "What is the occupation of the head of the household?",
   "local": "Quelle est la profession du chef de famille ?",
   "options": [
    {
     "value": "1",
     "en": "Top executive/ self owner",
     "local": "Patron industriel/gros commerçant"
    },
    {
     "value": "2",
     "en": "High Executive/ liberal (lawyer, doctor…)",
     "local": "Cadre supérieur /profession libérale (avocat, médecin…)"
    },
    {
     "value": "3",
     "en": "Small Retailer/craftman",
     "local": "Petit commerçant/artisan"
    },
    {
     "value": "4",
     "en": "Middle Executive",
     "local": "Cadre moyen"
    },
    {
     "value": "5",
     "en": "Employee",
     "local": "Employé(e)"
    },
    {
     "value": "6",
     "en": "Worker",
     "local": "Ouvrier(ère)"
    },
    {
     "value": "7",
     "en": "Cleaning / Maintenance Staff",
     "local": "Personnel de service"
    },
    {
     "value": "8",
     "en": "Others",
     "local": "Autre"
    },
    {
     "value": "9",
     "en": "Unemployed",
     "local": "Inactif"
    }
   ]
  }
 },
 "VN": {
  "CINC": {
   "en": "Which of the following best represents your monthly total household income?",
   "local": "Dòng nào sau đây mô tả đúng nhất về thu nhập hộ gia đình hàng tháng của anh/chị?",
   "options": [
    {
     "value": "1",
     "en": "20,000,000 VND or higher",
     "local": "20,000,000 VND hoặc cao hơn"
    },
    {
     "value": "2",
     "en": "15,000,000 - 19,999,999 VND",
     "local": "15,000,000 - 19,999,999 VND"
    },
    {
     "value": "3",
     "en": "7,500,000 - 14,999,999 VND",
     "local": "7,500,000 - 14,999,999 VND"
    },
    {
     "value": "4",
     "en": "4,500,000 - 7,499,999 VND",
     "local": "4,500,000 - 7,499,999 VND"
    },
    {
     "value": "5",
     "en": "3,000,000 - 4,499,999 VND",
     "local": "3,000,000 - 4,499,999 VND"
    },
    {
     "value": "6",
     "en": "2,999,999 VND or lower",
     "local": "2,999,999 VND hoặc thấp hơn"
    }
   ]
  }
 },
 "SA": {
  "CINC": {
   "en": "Which of the following best represents your monthly total household income?",
   "local": "أي من التالي يمثل بأفضل شكل إجمالي دخل أسرتك الشهري؟",
   "options": [
    {
     "value": "1",
     "en": "Under 1,000 SR",
     "local": "أقل من 1,000 ريال سعودي"
    },
    {
     "value": "2",
     "en": "1,001 - 2,000 SR",
     "local": "1,001- 2,000 ريال سعودي"
    },
    {
     "value": "3",
     "en": "2,001 - 3,000 SR",
     "local": "2,001- 3,000 ريال سعودي"
    },
    {
     "value": "4",
     "en": "3,001 - 4,000 SR",
     "local": "3,001- 4,000 ريال سعودي"
    },
    {
     "value": "5",
     "en": "4,001 - 5,000 SR",
     "local": "4,001- 5000 ريال سعودي"
    },
    {
     "value": "6",
     "en": "5,001 - 7,500 SR",
     "local": "5,001- 7,500 ريال سعودي"
    },
    {
     "value": "7",
     "en": "7,501 - 10,000 SR",
     "local": "7,501- 10,000 ريال سعودي"
    },
    {
     "value": "8",
     "en": "10,001 - 12,500 SR",
     "local": "10,001- 12500 ريال سعودي"
    },
    {
     "value": "9",
     "en": "12,501 - 15,000 SR",
     "local": "12,501- 15,000 ريال سعودي"
    },
    {
     "value": "10",
     "en": "15,001 - 17,500 SR",
     "local": "15,001- 17,500 ريال سعودي"
    },
    {
     "value": "11",
     "en": "17,501 - 20,000 SR",
     "local": "17,501- 20,000 ريال سعودي"
    },
    {
     "value": "12",
     "en": "MORE THAN 20, 000 SR",
     "local": "أكثر من 20,000 ريال سعودي"
    },
    {
     "value": "13",
     "en": "Don't Know/Refused",
     "local": "رفض/ لا أعرف"
    }
   ]
  }
 },
 "EG": {
  "CINC": {
   "en": "Please record the anual income for the household",
   "local": "يرجى تسجيل الدخل السنوي للأسرة",
   "options": [
    {
     "value": "1",
     "en": "< 15000 EGP",
     "local": "< 15000 EGP"
    },
    {
     "value": "2",
     "en": "15001 EGP - 25000 EGP",
     "local": "15001 EGP - 25000 EGP"
    },
    {
     "value": "3",
     "en": "25001 EGP - 50000 EGP",
     "local": "25001 EGP - 50000 EGP"
    },
    {
     "value": "4",
     "en": "50001 EGP - 100000 EGP",
     "local": "50001 EGP - 100000 EGP"
    },
    {
     "value": "5",
     "en": "100001 EGP - 200000 EGP",
     "local": "100001 EGP - 200000 EGP"
    },
    {
     "value": "6",
     "en": "200001 EGP - 500000 EGP",
     "local": "200001 EGP - 500000 EGP"
    },
    {
     "value": "7",
     "en": "> 500000 EGP",
     "local": "> 500000 EGP"
    },
    {
     "value": "8",
     "en": "Prefer not to answer",
     "local": "افضل عدم الاجابة"
    }
   ]
  }
 },
 "MY": {
  "CM3": {
   "en": "Can you tell me what your family's average monthly income is? Here I mean the total income of every family from every way, such as pensions, income from rent or other.",
   "local": "Bolehkah anda beritahu saya berapakah purata pendapatan bulanan isirumah anda? Di sini saya bermaksud jumlah pendapatan setiap ahli keluarga daripada semua sumber, seperti pencen, pendapatan daripada sewa atau lain-lain.",
   "options": [
    {
     "value": "1",
     "en": "RM1000 AND BELOW",
     "local": "KURANG DARIPADA RM1000"
    },
    {
     "value": "2",
     "en": "RM1001 - 1500",
     "local": "RM1001 - 1500"
    },
    {
     "value": "3",
     "en": "RM1501 - 2000",
     "local": "RM1501 - 2000"
    },
    {
     "value": "4",
     "en": "RM2001 - 2500",
     "local": "RM2001 - 2500"
    },
    {
     "value": "5",
     "en": "RM2501 - 3000",
     "local": "RM2501 - 3000"
    },
    {
     "value": "6",
     "en": "RM3001 - 3500",
     "local": "RM3001 - 3500"
    },
    {
     "value": "7",
     "en": "RM3501 - 4000",
     "local": "RM3501 - 4000"
    },
    {
     "value": "8",
     "en": "RM4001 - 4500",
     "local": "RM4001 - 4500"
    },
    {
     "value": "9",
     "en": "RM4501 - 5000",
     "local": "RM4501 - 5000"
    },
    {
     "value": "10",
     "en": "RM5001 - 5500",
     "local": "RM5001 - 5500"
    },
    {
     "value": "11",
     "en": "RM5501 - 6000",
     "local": "RM5501 - 6000"
    },
    {
     "value": "12",
     "en": "RM6001 - 6500",
     "local": "RM6001 - 6500"
    },
    {
     "value": "13",
     "en": "RM6501 - 7000",
     "local": "RM6501 - 7000"
    },
    {
     "value": "14",
     "en": "ABOVE RM7000",
     "local": "LEBIH DARIPADA RM7000"
    },
    {
     "value": "15",
     "en": "Refused/Don't Know",
     "local": "Enggan menjawab/Tidak tahu"
    }
   ]
  }
 },
 "PH": {
  "CDQ5": {
   "en": "What is the highest educational attainment of the chief income earner of your household?",
   "options": [
    {
     "value": "1",
     "en": "No schooling"
    },
    {
     "value": "2",
     "en": "Some elementary"
    },
    {
     "value": "3",
     "en": "Completed elementary"
    },
    {
     "value": "4",
     "en": "Some high school"
    },
    {
     "value": "5",
     "en": "Completed high school"
    },
    {
     "value": "6",
     "en": "Some college"
    },
    {
     "value": "7",
     "en": "Completed college/Has degree"
    },
    {
     "value": "8",
     "en": "Completed/Some master's degree or more"
    },
    {
     "value": "9",
     "en": "Not known/Refused"
    }
   ]
  },
  "CMHI": {
   "en": "In which income range does your average monthly household income fall into? By average monthly income, I mean the combined personal income from all working members of the family plus income from other sources. This information will be strictly confidential. Choose only one answer.",
   "options": [
    {
     "value": "1",
     "en": "Less than P7,000"
    },
    {
     "value": "2",
     "en": "7,001 - 10,000"
    },
    {
     "value": "3",
     "en": "10,001 - 17,000"
    },
    {
     "value": "4",
     "en": "17,001 - 30,000"
    },
    {
     "value": "5",
     "en": "30,001 - 55,000"
    },
    {
     "value": "6",
     "en": "55,001 - 85,000"
    },
    {
     "value": "7",
     "en": "85,001 - more"
    },
    {
     "value": "8",
     "en": "Refused/Preferred not to say"
    }
   ]
  }
 }
};
