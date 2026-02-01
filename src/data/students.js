// Données des étudiants - Majeure Humanité
// 4 UE avec coefficients égaux (hypothèse)
const humaniteData = [
  { numero: "22004488", ue1: 11.583, ue2: 15.967, ue3: 12.063, ue4: 11.667 },
  { numero: "22016662", ue1: 8.583, ue2: 11.75, ue3: 11.527, ue4: 15.333 },
  { numero: "22104148", ue1: 14.917, ue2: 17, ue3: 17.875, ue4: 16.667 },
  { numero: "22110309", ue1: 5.083, ue2: 4.313, ue3: 6.333, ue4: 8.667 },
  { numero: "22203240", ue1: 12.833, ue2: 12.833, ue3: 13.2, ue4: 11.563 },
  { numero: "22411709", ue1: 0, ue2: 0, ue3: 0, ue4: 0 },
  { numero: "22412592", ue1: 0, ue2: 0, ue3: 1.25, ue4: 0 },
  { numero: "22501183", ue1: 14.167, ue2: 14.167, ue3: 16.167, ue4: 15.625 },
  { numero: "22503531", ue1: 0, ue2: 0, ue3: 0, ue4: 0 },
  { numero: "22504766", ue1: 10.417, ue2: 13.625, ue3: 14.333, ue4: 12.333 },
  { numero: "22505250", ue1: 14, ue2: 11.5, ue3: 11.6, ue4: 13.833 },
  { numero: "22505535", ue1: 13.583, ue2: 14.813, ue3: 19.067, ue4: 12 },
  { numero: "22505699", ue1: 11.5, ue2: 12.813, ue3: 12.567, ue4: 4.667 },
  { numero: "22506084", ue1: 14.75, ue2: 14.5, ue3: 17.95, ue4: 13.333 },
  { numero: "22506388", ue1: 11.167, ue2: 10.563, ue3: 6, ue4: 15 },
  { numero: "22506518", ue1: 11.917, ue2: 14.967, ue3: 13.25, ue4: 13.333 },
  { numero: "22507245", ue1: 17.833, ue2: 18.375, ue3: 16, ue4: 17.833 },
  { numero: "22507537", ue1: 7.667, ue2: 9.688, ue3: 14.9, ue4: 9.2 },
  { numero: "22507627", ue1: 7.583, ue2: 5.313, ue3: 13.783, ue4: 9 },
  { numero: "22507952", ue1: 4.5, ue2: 7, ue3: 8.333, ue4: 11 },
  { numero: "22508486", ue1: 8.917, ue2: 11.5, ue3: 15.433, ue4: 10.833 },
  { numero: "22508614", ue1: 10.333, ue2: 13.938, ue3: 13, ue4: 11.667 },
  { numero: "22508837", ue1: 5.917, ue2: 8.938, ue3: 5.867, ue4: 8.767 },
  { numero: "22509332", ue1: 9.667, ue2: 13, ue3: 10.733, ue4: 12.667 },
  { numero: "22509336", ue1: 14.583, ue2: 15.875, ue3: 10.7, ue4: 8 },
  { numero: "22510076", ue1: 0, ue2: 0, ue3: 0, ue4: 0 },
  { numero: "22510181", ue1: 7.5, ue2: 8.375, ue3: 6, ue4: 11.1 },
  { numero: "22511151", ue1: 11.167, ue2: 12.563, ue3: 12.667, ue4: 7.1 },
  { numero: "22511208", ue1: 9.25, ue2: 7, ue3: 11.533, ue4: 4 },
  { numero: "22511220", ue1: 7.917, ue2: 5.813, ue3: 9.333, ue4: 10.333 },
  { numero: "22511566", ue1: 15.833, ue2: 18.375, ue3: 17.867, ue4: 15.333 },
  { numero: "22512118", ue1: 13.333, ue2: 15.875, ue3: 10.167, ue4: 13.833 },
  { numero: "22512734", ue1: 11.833, ue2: 12.063, ue3: 14.283, ue4: 11.667 },
];

// Données des étudiants - Mineure Santé (source: résultats_santé_corrigé.json)
// LAS Humanité = MMOA → 3eme matiere = biologie cellulaire (coef 2.5)
// Coefficients: Psychologie médicale = 1, Anatomie Humaine = 2.5, Biologie Cellulaire = 2.5
import correctedSanteData from './résultats_santé_corrigé.json';

// Calcul de la moyenne majeure (4 UE à coefficients égaux)
function calculerMoyenneMajeure(ue1, ue2, ue3, ue4) {
  const values = [ue1, ue2, ue3, ue4].filter(v => v !== null && v !== undefined);
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

// Calcul de la moyenne santé avec coefficients
// Psychologie = coef 1, Anatomie Humaine = coef 2.5, Biologie Cellulaire = coef 2.5
// Total des coefficients = 6
function calculerMoyenneSante(psycho, anatHumaine, bioCell) {
  const p = psycho ?? 0;
  const ah = anatHumaine ?? 0;
  const bc = bioCell ?? 0;
  return (p * 1 + ah * 2.5 + bc * 2.5) / 6;
}

// Fusion et calcul des données complètes
export function getStudentsData() {
  const students = humaniteData.map(h => {
    const s = correctedSanteData.find(c => c.numero === h.numero);

    const moyenneMajeure = calculerMoyenneMajeure(h.ue1, h.ue2, h.ue3, h.ue4);
    const moyenneSante = s ? calculerMoyenneSante(s.psychologie, s.anatomie_humaine, s.biologie_cellulaire) : 0;
    const moyenneSemestre = moyenneMajeure * 0.8 + moyenneSante * 0.2;

    return {
      numero: h.numero,
      // Données majeure
      ue1: h.ue1,
      ue2: h.ue2,
      ue3: h.ue3,
      ue4: h.ue4,
      moyenneMajeure: Math.round(moyenneMajeure * 1000) / 1000,
      // Données santé
      psychologie: s?.psychologie ?? null,
      anatomieHumaine: s?.anatomie_humaine ?? null,
      biologieCellulaire: s?.biologie_cellulaire ?? null,
      moyenneSante: Math.round(moyenneSante * 1000) / 1000,
      // Moyenne finale
      moyenneSemestre: Math.round(moyenneSemestre * 1000) / 1000,
      // Statut
      aMoyenneMajeure: moyenneMajeure >= 10,
      aMoyenneSante: moyenneSante >= 10,
      aMoyenneSemestre: moyenneSemestre >= 10,
    };
  });

  // Calcul des classements (uniquement pour les étudiants actifs)
  const activeStudents = students.filter(s => s.moyenneSemestre > 0);

  const sortedBySemestre = [...activeStudents].sort((a, b) => b.moyenneSemestre - a.moyenneSemestre);
  const sortedBySante = [...activeStudents].sort((a, b) => b.moyenneSante - a.moyenneSante);
  const sortedByMajeure = [...activeStudents].sort((a, b) => b.moyenneMajeure - a.moyenneMajeure);

  return students.map(student => {
    if (student.moyenneSemestre === 0) {
      return {
        ...student,
        classementSemestre: '-',
        classementSante: '-',
        classementMajeure: '-',
      };
    }
    return {
      ...student,
      classementSemestre: sortedBySemestre.findIndex(s => s.numero === student.numero) + 1,
      classementSante: sortedBySante.findIndex(s => s.numero === student.numero) + 1,
      classementMajeure: sortedByMajeure.findIndex(s => s.numero === student.numero) + 1,
    };
  });
}

// Statistiques globales
export function getStatistics(students) {
  const activeStudents = students.filter(s => s.moyenneSemestre > 0);

  const moyennesSemestre = activeStudents.map(s => s.moyenneSemestre);
  const moyennesSante = activeStudents.map(s => s.moyenneSante);
  const moyennesMajeure = activeStudents.map(s => s.moyenneMajeure);

  const calcStats = (arr) => {
    if (arr.length === 0) return { moyenne: 0, mediane: 0, ecartType: 0, min: 0, max: 0 };

    const sorted = [...arr].sort((a, b) => a - b);
    const sum = arr.reduce((a, b) => a + b, 0);
    const mean = sum / arr.length;
    const variance = arr.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / arr.length;
    const stdDev = Math.sqrt(variance);
    const median = sorted.length % 2 === 0
      ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
      : sorted[Math.floor(sorted.length / 2)];

    return {
      moyenne: Math.round(mean * 100) / 100,
      mediane: Math.round(median * 100) / 100,
      ecartType: Math.round(stdDev * 100) / 100,
      min: Math.round(Math.min(...arr) * 100) / 100,
      max: Math.round(Math.max(...arr) * 100) / 100,
    };
  };

  return {
    totalEtudiants: students.length,
    etudiantsActifs: activeStudents.length,
    etudiantsAbsents: students.length - activeStudents.length,

    avecMoyenneSemestre: activeStudents.filter(s => s.aMoyenneSemestre).length,
    avecMoyenneSante: activeStudents.filter(s => s.aMoyenneSante).length,
    avecMoyenneMajeure: activeStudents.filter(s => s.aMoyenneMajeure).length,

    statsSemestre: calcStats(moyennesSemestre),
    statsSante: calcStats(moyennesSante),
    statsMajeure: calcStats(moyennesMajeure),
  };
}

// Données pour histogramme de distribution
export function getDistributionData(students, field) {
  const activeStudents = students.filter(s => s.moyenneSemestre > 0);
  const ranges = [
    { label: '0-4', min: 0, max: 4 },
    { label: '4-6', min: 4, max: 6 },
    { label: '6-8', min: 6, max: 8 },
    { label: '8-10', min: 8, max: 10 },
    { label: '10-12', min: 10, max: 12 },
    { label: '12-14', min: 12, max: 14 },
    { label: '14-16', min: 14, max: 16 },
    { label: '16-18', min: 16, max: 18 },
    { label: '18-20', min: 18, max: 20 },
  ];

  return ranges.map(range => ({
    range: range.label,
    count: activeStudents.filter(s => s[field] >= range.min && s[field] < range.max).length,
  }));
}

// Données pour scatter plot (corrélation majeure/santé)
export function getCorrelationData(students) {
  return students
    .filter(s => s.moyenneSemestre > 0)
    .map(s => ({
      numero: s.numero,
      majeure: s.moyenneMajeure,
      sante: s.moyenneSante,
      semestre: s.moyenneSemestre,
    }));
}

// Calcul du coefficient de corrélation de Pearson
export function calculateCorrelation(students) {
  const activeStudents = students.filter(s => s.moyenneSemestre > 0);
  const n = activeStudents.length;

  if (n < 2) return 0;

  const sumX = activeStudents.reduce((acc, s) => acc + s.moyenneMajeure, 0);
  const sumY = activeStudents.reduce((acc, s) => acc + s.moyenneSante, 0);
  const sumXY = activeStudents.reduce((acc, s) => acc + s.moyenneMajeure * s.moyenneSante, 0);
  const sumX2 = activeStudents.reduce((acc, s) => acc + s.moyenneMajeure ** 2, 0);
  const sumY2 = activeStudents.reduce((acc, s) => acc + s.moyenneSante ** 2, 0);

  const numerator = n * sumXY - sumX * sumY;
  const denominator = Math.sqrt((n * sumX2 - sumX ** 2) * (n * sumY2 - sumY ** 2));

  return denominator === 0 ? 0 : Math.round((numerator / denominator) * 1000) / 1000;
}

// Données pour le classement détaillé
export function getRankingData(students) {
  return students
    .filter(s => s.moyenneSemestre > 0)
    .sort((a, b) => b.moyenneSemestre - a.moyenneSemestre)
    .map((s, index) => ({
      ...s,
      rang: index + 1,
    }));
}

// Statistiques de distribution des majeures LAS (pour les simulateurs)
export function getMajeureDistributionStats(students) {
  const activeLAS = students.filter(s => s.moyenneSemestre > 0 && s.moyenneMajeure > 0);
  const majeures = activeLAS.map(s => s.moyenneMajeure);

  if (majeures.length === 0) return { mean: 0, std: 0, values: [] };

  const mean = majeures.reduce((a, b) => a + b, 0) / majeures.length;
  const variance = majeures.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / majeures.length;
  const std = Math.sqrt(variance);

  return { mean, std, values: majeures, count: majeures.length };
}
