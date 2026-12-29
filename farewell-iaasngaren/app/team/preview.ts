const names = ["Nara", "Raka", "Alya", "Dimas", "Putri", "Fajar", "Salsa", "Rafi",
  "Intan", "Rizky", "Nadia", "Bima", "Vina", "Ardi", "Diah"];

export function sampleLetters(count: number) {
  return names.slice(0, count).map((displayName, sample) => ({
    displayName, profileId: "preview-" + sample, sample,
    url: sample % 3 === 1 ? undefined : "/team/kenangan.mp4",
    message: sample % 3 === 2 ? undefined : "Masih ingat pagi pertama di Cipelah? Belum juga jam enam, dari dapur sudah kedengaran suara orang rebutan sendok buat ngaduk kopi.\n\nDulu aku paling susah bangun pagi. Sekarang, kalau nyium aroma kopi, yang pertama aku ingat malah suara kalian di dapur itu.\n\nMakasih sudah bikin aku kangen bangun pagi. Kapan kita ngopi bareng lagi?",
  }));
}
