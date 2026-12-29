const names = ["Nara", "Raka", "Alya", "Dimas", "Putri", "Fajar", "Salsa", "Rafi",
  "Intan", "Rizky", "Nadia", "Bima", "Vina", "Ardi", "Diah"];

export function sampleLetters(count: number) {
  return names.slice(0, count).map((displayName, sample) => ({
    displayName, profileId: "preview-" + sample, sample,
    message: "Masih ingat pagi pertama di Cipelah? Kita datang bawa banyak rencana, pulang bawa keluarga baru.",
  }));
}
