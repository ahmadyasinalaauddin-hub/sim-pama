export interface Icd10Entry {
  code: string;
  title: string;
  category: "Ikterus Neonatorum" | "Hipoglikemia" | "Maternal & Persalinan" | "Neonatal Lainnya";
}

// Katalog referensi ICD-10 (WHO / INA-CBG 2019) untuk Maternal-Neonatal & VK
export const ICD10_2019_CATALOG: Icd10Entry[] = [
  // Ikterus Neonatorum (P58 - P59)
  { code: "P59.9", title: "Ikterus neonatorum (neonatal jaundice, unspecified)", category: "Ikterus Neonatorum" },
  { code: "P59.0", title: "Ikterus neonatorum pada bayi prematur (preterm delivery)", category: "Ikterus Neonatorum" },
  { code: "P59.1", title: "Sindrom empedu kental (inspissated bile syndrome)", category: "Ikterus Neonatorum" },
  { code: "P59.2", title: "Ikterus neonatorum akibat kerusakan hepatoseluler lainnya", category: "Ikterus Neonatorum" },
  { code: "P59.3", title: "Ikterus neonatorum akibat inhibitor ASI (breast milk jaundice)", category: "Ikterus Neonatorum" },
  { code: "P59.8", title: "Ikterus neonatorum akibat sebab tertentu lainnya", category: "Ikterus Neonatorum" },
  { code: "P58.0", title: "Ikterus neonatorum akibat memar (bruising)", category: "Ikterus Neonatorum" },
  { code: "P58.1", title: "Ikterus neonatorum akibat perdarahan", category: "Ikterus Neonatorum" },
  { code: "P58.2", title: "Ikterus neonatorum akibat infeksi", category: "Ikterus Neonatorum" },
  { code: "P58.3", title: "Ikterus neonatorum akibat polisitemia", category: "Ikterus Neonatorum" },
  { code: "P58.4", title: "Ikterus neonatorum akibat obat/toksin ibu", category: "Ikterus Neonatorum" },
  { code: "P58.5", title: "Ikterus neonatorum akibat menelan darah ibu", category: "Ikterus Neonatorum" },
  { code: "P58.9", title: "Ikterus neonatorum akibat hemolisis berlebihan, tidak spesifik", category: "Ikterus Neonatorum" },
  { code: "P55.0", title: "Inkompatibilitas Rh pada janin dan bayi baru lahir", category: "Ikterus Neonatorum" },
  { code: "P55.1", title: "Inkompatibilitas ABO pada janin dan bayi baru lahir", category: "Ikterus Neonatorum" },

  // Hipoglikemia (P70 & E16)
  { code: "P70.4", title: "Hipoglikemia neonatus lainnya (other neonatal hypoglycaemia)", category: "Hipoglikemia" },
  { code: "P70.3", title: "Hipoglikemia neonatus iatrogenik", category: "Hipoglikemia" },
  { code: "P70.0", title: "Sindrom bayi dari ibu diabetes gestasional", category: "Hipoglikemia" },
  { code: "P70.1", title: "Sindrom bayi dari ibu diabetes melitus", category: "Hipoglikemia" },
  { code: "P70.2", title: "Diabetes melitus neonatus", category: "Hipoglikemia" },
  { code: "P70.8", title: "Gangguan metabolisme karbohidrat transien neonatus lainnya", category: "Hipoglikemia" },
  { code: "P70.9", title: "Gangguan metabolisme karbohidrat transien neonatus, tidak spesifik", category: "Hipoglikemia" },
  { code: "E16.0", title: "Hipoglikemia akibat obat tanpa koma", category: "Hipoglikemia" },
  { code: "E16.1", title: "Hipoglikemia lainnya", category: "Hipoglikemia" },
  { code: "E16.2", title: "Hipoglikemia, tidak spesifik", category: "Hipoglikemia" },

  // Maternal & Persalinan (O00 - O99)
  { code: "O14.0", title: "Preeklamsia ringan–sedang", category: "Maternal & Persalinan" },
  { code: "O14.1", title: "Preeklamsia berat", category: "Maternal & Persalinan" },
  { code: "O14.9", title: "Preeklamsia, tidak spesifik", category: "Maternal & Persalinan" },
  { code: "O15.0", title: "Eklamsia dalam kehamilan", category: "Maternal & Persalinan" },
  { code: "O24.4", title: "Diabetes melitus gestasional", category: "Maternal & Persalinan" },
  { code: "O33.9", title: "Disproporsi sefalopelvik, tidak spesifik", category: "Maternal & Persalinan" },
  { code: "O34.2", title: "Asuhan ibu karena bekas luka uterus dari operasi sebelumnya", category: "Maternal & Persalinan" },
  { code: "O42.0", title: "Ketuban pecah dini, persalinan dimulai dalam 24 jam", category: "Maternal & Persalinan" },
  { code: "O42.9", title: "Ketuban pecah dini, tidak spesifik", category: "Maternal & Persalinan" },
  { code: "O60.1", title: "Persalinan preterm spontan dengan kelahiran preterm", category: "Maternal & Persalinan" },
  { code: "O72.1", title: "Perdarahan postpartum segera lainnya (atonia uteri)", category: "Maternal & Persalinan" },
  { code: "O80.0", title: "Persalinan tunggal spontan", category: "Maternal & Persalinan" },
  { code: "O82.0", title: "Persalinan dengan seksio sesarea elektif", category: "Maternal & Persalinan" },
  { code: "O82.1", title: "Persalinan dengan seksio sesarea emergensi", category: "Maternal & Persalinan" },

  // Neonatal Lainnya (P00 - P96)
  { code: "P07.0", title: "Berat lahir sangat rendah (<1000 g)", category: "Neonatal Lainnya" },
  { code: "P07.1", title: "Berat lahir rendah lainnya (1000–2499 g / BBLR)", category: "Neonatal Lainnya" },
  { code: "P07.3", title: "Bayi preterm lainnya", category: "Neonatal Lainnya" },
  { code: "P21.0", title: "Asfiksia lahir berat", category: "Neonatal Lainnya" },
  { code: "P21.1", title: "Asfiksia lahir ringan dan sedang", category: "Neonatal Lainnya" },
  { code: "P22.0", title: "Sindrom gawat napas pada bayi baru lahir", category: "Neonatal Lainnya" },
  { code: "P36.9", title: "Sepsis bakterial bayi baru lahir, tidak spesifik", category: "Neonatal Lainnya" },
];
