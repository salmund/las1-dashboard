import { useMemo, useState } from 'react';
import globalData from '../data/global_sante.json';
import { getMajeureDistributionStats } from '../data/students';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell, BarChart, Bar, Legend, LineChart, Line, Area, ComposedChart
} from 'recharts';

// Calcul de la moyenne santé
// Psychologie = coef 1, Anatomie Humaine = coef 2.5
// 3eme matiere (coef 2.5) : biologie_cellulaire (MMOA) ou sante_publique (MMOB)
function calculerMoyenneSante(student) {
  const psycho = student.psychologie || 0;
  const anat = student.anatomie_humaine || 0;
  const third = student.biologie_cellulaire || student.sante_publique || 0;
  return (psycho * 1 + anat * 2.5 + third * 2.5) / 6;
}

// CDF de la loi normale standard (approximation Abramowitz & Stegun)
function normalCDF(x) {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.SQRT2;
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1.0 + sign * y);
}

// Box-Muller transform pour tirage normal
function randomNormal(mean, std) {
  const u1 = Math.random();
  const u2 = Math.random();
  return mean + std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function categoriseDanger(majeureRequise) {
  if (majeureRequise > 20) return { label: 'Impossible', color: '#22c55e', level: 0 };
  if (majeureRequise >= 18) return { label: 'Tres improbable', color: '#86efac', level: 1 };
  if (majeureRequise >= 16) return { label: 'Improbable', color: '#fde047', level: 2 };
  if (majeureRequise >= 14) return { label: 'Possible', color: '#fb923c', level: 3 };
  if (majeureRequise >= 12) return { label: 'Probable', color: '#f87171', level: 4 };
  return { label: 'Tres probable', color: '#dc2626', level: 5 };
}

const MAX_GRANDS_ADMIS = 14;
const N_SIM = 10000;
const N_SIM_ANNUAL = 5000;

export default function PredictiveSimulator({ lasStudents }) {
  const [selectedStudent, setSelectedStudent] = useState('22104148');
  const [hypothesisMode, setHypothesisMode] = useState('competitive');
  const [seuilGrandAdmis, setSeuilGrandAdmis] = useState(15.5);
  const [s2Estimate, setS2Estimate] = useState(16);

  const majeureStats = useMemo(() => {
    return getMajeureDistributionStats(lasStudents);
  }, [lasStudents]);

  // Validation de l'hypothese (pour mode regression)
  const hypothesisValidation = useMemo(() => {
    const activeLAS = lasStudents.filter(s => s.moyenneSemestre > 0 && s.moyenneSante > 0);
    const avecMoyenneSante = activeLAS.filter(s => s.aMoyenneSante);
    const differences = activeLAS.map(s => ({
      numero: s.numero, sante: s.moyenneSante, majeure: s.moyenneMajeure,
      diff: s.moyenneMajeure - s.moyenneSante,
    }));
    const diffs = differences.map(d => d.diff);
    const meanDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
    const stdDiff = Math.sqrt(diffs.reduce((acc, d) => acc + Math.pow(d - meanDiff, 2), 0) / diffs.length);
    const diffsAvecMoyenne = avecMoyenneSante.map(s => s.moyenneMajeure - s.moyenneSante);
    const meanDiffAvecMoyenne = diffsAvecMoyenne.length > 0
      ? diffsAvecMoyenne.reduce((a, b) => a + b, 0) / diffsAvecMoyenne.length : 0;
    const n = activeLAS.length;
    const sumX = activeLAS.reduce((acc, s) => acc + s.moyenneSante, 0);
    const sumY = activeLAS.reduce((acc, s) => acc + s.moyenneMajeure, 0);
    const sumXY = activeLAS.reduce((acc, s) => acc + s.moyenneSante * s.moyenneMajeure, 0);
    const sumX2 = activeLAS.reduce((acc, s) => acc + s.moyenneSante ** 2, 0);
    const sumY2 = activeLAS.reduce((acc, s) => acc + s.moyenneMajeure ** 2, 0);
    const correlation = (n * sumXY - sumX * sumY) /
      Math.sqrt((n * sumX2 - sumX ** 2) * (n * sumY2 - sumY ** 2));
    const a = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX ** 2);
    const b = (sumY - a * sumX) / n;
    return { differences, meanDiff, stdDiff, meanDiffAvecMoyenne, correlation,
      regressionA: a, regressionB: b, activeLAS, avecMoyenneSante };
  }, [lasStudents]);

  // Predictions regression (mode ancien)
  const regressionPredictions = useMemo(() => {
    const all = globalData.map(s => {
      const moyenneSante = calculerMoyenneSante(s);
      const majeurePredite = Math.max(0, Math.min(20,
        hypothesisValidation.regressionA * moyenneSante + hypothesisValidation.regressionB));
      const moyenneFinalePredite = majeurePredite * 0.8 + moyenneSante * 0.2;
      const lasData = lasStudents.find(l => l.numero === s.numero);
      return { numero: s.numero, filiere: s.filiere, moyenneSante, majeurePredite,
        moyenneFinalePredite, isLAS: !!lasData, majeureReelle: lasData?.moyenneMajeure,
        moyenneFinaleReelle: lasData?.moyenneSemestre };
    });
    const sorted = [...all].sort((a, b) => b.moyenneFinalePredite - a.moyenneFinalePredite);
    sorted.forEach((s, idx) => { s.rangPredit = idx + 1; });
    return sorted;
  }, [lasStudents, hypothesisValidation]);

  // ========== ANALYSE COMPETITIVE - MONTE CARLO ==========
  const competitiveAnalysis = useMemo(() => {
    const selectedData = lasStudents.find(s => s.numero === selectedStudent);
    if (!selectedData || selectedData.moyenneSemestre <= 0) return null;

    const userWeighted = selectedData.moyenneSemestre;
    const userSante = selectedData.moyenneSante;
    const userMajeure = selectedData.moyenneMajeure;

    // Distribution des majeures LAS de reference (SANS l'etudiant selectionne)
    const activeLAS = lasStudents.filter(s => s.moyenneSemestre > 0 && s.moyenneMajeure > 0);
    const refStudents = activeLAS.filter(s => s.numero !== selectedStudent);
    const nRef = refStudents.length;
    const refMajeures = refStudents.map(s => s.moyenneMajeure).sort((a, b) => a - b);
    const meanMaj = refMajeures.reduce((a, b) => a + b, 0) / nRef;
    const maxMaj = refMajeures[nRef - 1];
    const minMaj = refMajeures[0];

    // Preparer tous les 323 etudiants
    const allStudents = globalData.map(s => {
      const moyenneSante = calculerMoyenneSante(s);
      const lasData = lasStudents.find(l => l.numero === s.numero);
      return {
        numero: s.numero, filiere: s.filiere, moyenneSante,
        isLAS: !!lasData,
        majeureReelle: lasData?.moyenneMajeure,
        moyenneFinaleReelle: lasData?.moyenneSemestre,
      };
    });

    // Rang sante
    const sortedBySante = [...allStudents].sort((a, b) => b.moyenneSante - a.moyenneSante);
    sortedBySante.forEach((s, idx) => { s.rangSante = idx + 1; });

    // Separer concurrents connus (LAS) et inconnus
    const competitors = allStudents.filter(s => s.numero !== selectedStudent);

    const knownCompetitors = [];
    const unknownCompetitors = [];
    for (const s of competitors) {
      if (s.isLAS && s.majeureReelle !== undefined) {
        const theirWeighted = s.majeureReelle * 0.8 + s.moyenneSante * 0.2;
        knownCompetitors.push({ ...s, theirWeighted, actuallyBeats: theirWeighted > userWeighted });
      } else {
        unknownCompetitors.push(s);
      }
    }

    const knownAhead = knownCompetitors.filter(s => s.actuallyBeats).length;
    const knownAboveSeuil = knownCompetitors.filter(s => s.theirWeighted >= seuilGrandAdmis).length;
    const knownAboveSeuilAndAhead = knownCompetitors.filter(s =>
      s.actuallyBeats && s.theirWeighted >= seuilGrandAdmis).length;
    const userAboveSeuil = userWeighted >= seuilGrandAdmis;

    const nUnknown = unknownCompetitors.length;

    // ===== MONTE CARLO : N_SIM tirages aleatoires =====
    // Pour chaque inconnu, on PIOCHE AU HASARD une majeure parmi les LAS observes
    // Hypothese : la majeure est INDEPENDANTE de la sante (on ne connait pas
    // la relation pour les non-LAS d'autres filieres)
    // weighted = 0.8 * majeure_piochee + 0.2 * sante_reelle
    // => plus ta sante est haute, plus tu as de chances de battre le user
    //    (meme majeure piochee, mais le 0.2*sante boost est plus grand)
    // => mais tu ne peux jamais piocher une majeure > max_LAS_observe
    const beatCounts = new Int32Array(nUnknown);
    const aboveSeuilCounts = new Int32Array(nUnknown);
    const rankResults = new Int32Array(N_SIM);
    let grandAdmisCount = 0;
    let totalAboveSeuilAndAheadSum = 0;

    // Precalculer les santes pour eviter les lookups dans la boucle
    const unknownSantes = new Float64Array(nUnknown);
    for (let i = 0; i < nUnknown; i++) {
      unknownSantes[i] = unknownCompetitors[i].moyenneSante;
    }

    for (let sim = 0; sim < N_SIM; sim++) {
      let rank = 1 + knownAhead;
      let simAboveSeuilAndAhead = knownAboveSeuilAndAhead;

      for (let i = 0; i < nUnknown; i++) {
        const sante = unknownSantes[i];
        // Bootstrap : on pioche une majeure reelle parmi les LAS
        const majeure = refMajeures[Math.floor(Math.random() * nRef)];
        const weighted = 0.8 * majeure + 0.2 * sante;

        if (weighted > userWeighted) {
          rank++;
          beatCounts[i]++;
        }
        if (weighted >= seuilGrandAdmis) {
          aboveSeuilCounts[i]++;
          if (weighted > userWeighted) simAboveSeuilAndAhead++;
        }
      }

      rankResults[sim] = rank;
      totalAboveSeuilAndAheadSum += simAboveSeuilAndAhead;
      if (userAboveSeuil && simAboveSeuilAndAhead < MAX_GRANDS_ADMIS) grandAdmisCount++;
    }

    // --- Resultats Monte Carlo ---
    const sortedRanks = Array.from(rankResults).sort((a, b) => a - b);
    const mcMeanRank = sortedRanks.reduce((a, b) => a + b, 0) / N_SIM;
    const mcMedianRank = sortedRanks[Math.floor(N_SIM / 2)];
    const mcP5Rank = sortedRanks[Math.floor(N_SIM * 0.05)];
    const mcP95Rank = sortedRanks[Math.floor(N_SIM * 0.95)];
    const mcP10Rank = sortedRanks[Math.floor(N_SIM * 0.10)];
    const mcP90Rank = sortedRanks[Math.floor(N_SIM * 0.90)];
    const mcBestRank = sortedRanks[0];
    const mcWorstRank = sortedRanks[N_SIM - 1];
    const mcProbGrandAdmis = grandAdmisCount / N_SIM;
    const mcMeanAboveSeuilAndAhead = totalAboveSeuilAndAheadSum / N_SIM;

    // Histogramme des rangs simules
    const rankHistMap = {};
    for (const r of sortedRanks) {
      rankHistMap[r] = (rankHistMap[r] || 0) + 1;
    }
    const rankHistogram = Object.entries(rankHistMap)
      .map(([rank, count]) => ({ rank: parseInt(rank), count, pct: +(count / N_SIM * 100).toFixed(1) }))
      .sort((a, b) => a.rank - b.rank);

    // Index des inconnus pour lookup rapide
    const unknownIndexMap = new Map();
    unknownCompetitors.forEach((s, i) => unknownIndexMap.set(s.numero, i));

    // Assembler les resultats par etudiant
    const allAnalysed = competitors.map(s => {
      const majeureRequise = (userWeighted - 0.2 * s.moyenneSante) / 0.8;
      const isKnown = s.isLAS && s.majeureReelle !== undefined;

      let probBeat, probAboveSeuil, actuallyBeats = null;
      if (isKnown) {
        const known = knownCompetitors.find(k => k.numero === s.numero);
        actuallyBeats = known.actuallyBeats;
        probBeat = actuallyBeats ? 1 : 0;
        probAboveSeuil = known.theirWeighted >= seuilGrandAdmis ? 1 : 0;
      } else {
        const idx = unknownIndexMap.get(s.numero);
        probBeat = beatCounts[idx] / N_SIM;
        probAboveSeuil = aboveSeuilCounts[idx] / N_SIM;
      }

      const danger = categoriseDanger(majeureRequise);
      const aheadInSante = s.moyenneSante > userSante;
      return { ...s, majeureRequise, probBeat, actuallyBeats, danger, probAboveSeuil, aheadInSante };
    });

    // Decomposition
    const concurrentsDevantSante = allAnalysed
      .filter(s => s.aheadInSante)
      .sort((a, b) => b.moyenneSante - a.moyenneSante);
    const concurrentsDerriereDangereux = allAnalysed
      .filter(s => !s.aheadInSante && s.probBeat > 0.005)
      .sort((a, b) => b.probBeat - a.probBeat);
    const expectedAheadFromSante = concurrentsDevantSante.reduce((sum, c) => sum + c.probBeat, 0);
    const expectedAheadFromBehind = concurrentsDerriereDangereux.reduce((sum, c) => sum + c.probBeat, 0);

    // Categories de danger
    const dangerCategories = [
      { label: 'Impossible', color: '#22c55e', level: 0 },
      { label: 'Tres improbable', color: '#86efac', level: 1 },
      { label: 'Improbable', color: '#fde047', level: 2 },
      { label: 'Possible', color: '#fb923c', level: 3 },
      { label: 'Probable', color: '#f87171', level: 4 },
      { label: 'Tres probable', color: '#dc2626', level: 5 },
    ];
    const categoryCounts = dangerCategories.map(cat => ({
      ...cat,
      count: concurrentsDevantSante.filter(c => c.danger.level === cat.level).length,
    }));

    // Leverage table : combien de majeures LAS observees >= majeure requise
    const leverageTable = [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10].map(sante => {
      const majReq = (userWeighted - 0.2 * sante) / 0.8;
      const count = refMajeures.filter(m => m >= majReq).length;
      const prob = majReq > 20 ? 0 : count / nRef;
      return {
        sante,
        majeureRequise: Math.round(majReq * 100) / 100,
        prob,
      };
    });

    // ===== ANALYSE PAR FILIERE =====
    const filiereMap = {};
    for (let i = 0; i < nUnknown; i++) {
      const f = unknownCompetitors[i].filiere || 'INCONNU';
      if (!filiereMap[f]) {
        filiereMap[f] = { santes: [], beatSum: 0, aboveSeuilSum: 0, aheadInSante: 0 };
      }
      filiereMap[f].santes.push(unknownSantes[i]);
      filiereMap[f].beatSum += beatCounts[i];
      filiereMap[f].aboveSeuilSum += aboveSeuilCounts[i];
      if (unknownSantes[i] > userSante) filiereMap[f].aheadInSante++;
    }

    const histRanges = [[0,4],[4,6],[6,8],[8,10],[10,12],[12,14],[14,16],[16,18],[18,20]];

    const filiereStats = Object.entries(filiereMap).map(([filiere, data]) => {
      const santes = [...data.santes].sort((a, b) => a - b);
      const n = santes.length;
      const mean = santes.reduce((a, b) => a + b, 0) / n;
      const std = Math.sqrt(santes.reduce((acc, s) => acc + (s - mean) ** 2, 0) / n);
      const histogram = histRanges.map(([lo, hi]) => ({
        range: `${lo}-${hi}`, count: santes.filter(v => v >= lo && v < hi).length,
      }));
      return {
        filiere, count: n,
        meanSante: Math.round(mean * 100) / 100,
        medianSante: Math.round(santes[Math.floor(n / 2)] * 100) / 100,
        minSante: Math.round(santes[0] * 100) / 100,
        maxSante: Math.round(santes[n - 1] * 100) / 100,
        stdSante: Math.round(std * 100) / 100,
        aheadInSante: data.aheadInSante,
        expectedBeats: Math.round(data.beatSum / N_SIM * 10) / 10,
        expectedAboveSeuil: Math.round(data.aboveSeuilSum / N_SIM * 10) / 10,
        histogram,
        userPercentile: Math.round(santes.filter(s => s <= userSante).length / n * 100),
      };
    }).sort((a, b) => b.expectedBeats - a.expectedBeats);

    // LAS pour comparaison
    const lasCompSantes = knownCompetitors.filter(s => s.theirWeighted > 0).map(s => s.moyenneSante).sort((a, b) => a - b);
    const lasCompN = lasCompSantes.length;
    const lasCompMean = lasCompN > 0 ? lasCompSantes.reduce((a, b) => a + b, 0) / lasCompN : 0;
    if (lasCompN > 0) {
      filiereStats.push({
        filiere: 'LAS Hum.', count: lasCompN,
        meanSante: Math.round(lasCompMean * 100) / 100,
        medianSante: Math.round(lasCompSantes[Math.floor(lasCompN / 2)] * 100) / 100,
        minSante: Math.round(lasCompSantes[0] * 100) / 100,
        maxSante: Math.round(lasCompSantes[lasCompN - 1] * 100) / 100,
        stdSante: Math.round(Math.sqrt(lasCompSantes.reduce((acc, s) => acc + (s - lasCompMean) ** 2, 0) / lasCompN) * 100) / 100,
        aheadInSante: lasCompSantes.filter(s => s > userSante).length,
        expectedBeats: knownCompetitors.filter(s => s.actuallyBeats).length,
        expectedAboveSeuil: knownCompetitors.filter(s => s.theirWeighted >= seuilGrandAdmis).length,
        histogram: histRanges.map(([lo, hi]) => ({
          range: `${lo}-${hi}`, count: lasCompSantes.filter(v => v >= lo && v < hi).length,
        })),
        userPercentile: Math.round(lasCompSantes.filter(s => s <= userSante).length / lasCompN * 100),
        isLAS: true,
      });
    }

    // Distribution croisee pour bar chart
    const filiereDistribution = histRanges.map(([lo, hi]) => {
      const row = { range: `${lo}-${hi}` };
      for (const fs of filiereStats) {
        const h = fs.histogram.find(h => h.range === `${lo}-${hi}`);
        row[fs.filiere] = h ? h.count : 0;
      }
      return row;
    });

    // Marge pour concurrents LAS connus
    const knownWithMargin = knownCompetitors
      .filter(s => s.theirWeighted > 0)
      .map(s => ({
        ...s,
        margin: Math.round((s.theirWeighted - userWeighted) * 1000) / 1000,
      }))
      .sort((a, b) => b.margin - a.margin);

    return {
      userWeighted, userSante, userMajeure,
      knownCompetitors, unknownSantes, nUnknown,
      // Monte Carlo rank
      mcMeanRank, mcMedianRank, mcP5Rank, mcP95Rank, mcP10Rank, mcP90Rank,
      mcBestRank, mcWorstRank,
      totalStudents: globalData.length,
      nSimulations: N_SIM,
      // Grand admis MC
      userAboveSeuil, mcProbGrandAdmis,
      mcMeanAboveSeuilAndAhead: Math.round(mcMeanAboveSeuilAndAhead * 10) / 10,
      // Decomposition
      totalConcurrentsDevantSante: concurrentsDevantSante.length,
      expectedAheadFromSante: Math.round(expectedAheadFromSante * 10) / 10,
      totalConcurrentsDerriereDangereux: concurrentsDerriereDangereux.length,
      expectedAheadFromBehind: Math.round(expectedAheadFromBehind * 10) / 10,
      // Detail
      concurrentsDevantSante,
      concurrentsDerriereDangereux,
      categoryCounts,
      leverageTable,
      rankHistogram,
      // Stats distribution
      meanMaj, maxMaj, minMaj, nRef, refMajeures,
      // Filiere
      filiereStats, filiereDistribution,
      // Marges concurrents connus
      knownWithMargin,
    };
  }, [lasStudents, selectedStudent, majeureStats, seuilGrandAdmis]);

  // ========== ANALYSE ANNUELLE - MONTE CARLO avec slider S2 ==========
  const annualAnalysis = useMemo(() => {
    if (!competitiveAnalysis) return null;

    const { userWeighted, knownCompetitors, unknownSantes, nUnknown, refMajeures, nRef } = competitiveAnalysis;
    const userAnnual = (userWeighted + s2Estimate) / 2;
    const userAboveSeuilAnnual = userAnnual >= seuilGrandAdmis;

    // Known competitors : annual = their S1 weighted (hypothese maintien)
    const knownAheadAnnual = knownCompetitors.filter(s => s.theirWeighted > userAnnual).length;
    const knownAboveSeuilAndAheadAnnual = knownCompetitors.filter(s =>
      s.theirWeighted > userAnnual && s.theirWeighted >= seuilGrandAdmis
    ).length;

    // Monte Carlo : pour chaque inconnu, bootstrap majeure → weighted S1 = annual (maintien)
    const rankResults = new Int32Array(N_SIM_ANNUAL);
    let grandAdmisCount = 0;
    let totalAboveSeuilAndAheadSum = 0;

    for (let sim = 0; sim < N_SIM_ANNUAL; sim++) {
      let rank = 1 + knownAheadAnnual;
      let simAboveSeuilAndAhead = knownAboveSeuilAndAheadAnnual;

      for (let i = 0; i < nUnknown; i++) {
        const sante = unknownSantes[i];
        const majeure = refMajeures[Math.floor(Math.random() * nRef)];
        const weighted = 0.8 * majeure + 0.2 * sante;

        if (weighted > userAnnual) rank++;
        if (weighted >= seuilGrandAdmis && weighted > userAnnual) simAboveSeuilAndAhead++;
      }

      rankResults[sim] = rank;
      totalAboveSeuilAndAheadSum += simAboveSeuilAndAhead;
      if (userAboveSeuilAnnual && simAboveSeuilAndAhead < MAX_GRANDS_ADMIS) grandAdmisCount++;
    }

    const sortedRanks = Array.from(rankResults).sort((a, b) => a - b);
    const mcMeanRank = sortedRanks.reduce((a, b) => a + b, 0) / N_SIM_ANNUAL;
    const mcMedianRank = sortedRanks[Math.floor(N_SIM_ANNUAL / 2)];
    const mcP5Rank = sortedRanks[Math.floor(N_SIM_ANNUAL * 0.05)];
    const mcP95Rank = sortedRanks[Math.floor(N_SIM_ANNUAL * 0.95)];
    const mcBestRank = sortedRanks[0];
    const mcWorstRank = sortedRanks[N_SIM_ANNUAL - 1];
    const mcProbGrandAdmis = grandAdmisCount / N_SIM_ANNUAL;
    const mcMeanAboveSeuilAndAhead = totalAboveSeuilAndAheadSum / N_SIM_ANNUAL;

    // Histogramme des rangs annuels
    const rankHistMap = {};
    for (const r of sortedRanks) {
      rankHistMap[r] = (rankHistMap[r] || 0) + 1;
    }
    const rankHistogram = Object.entries(rankHistMap)
      .map(([rank, count]) => ({ rank: parseInt(rank), count, pct: +(count / N_SIM_ANNUAL * 100).toFixed(1) }))
      .sort((a, b) => a.rank - b.rank);

    // S2 requise pour atteindre seuil grand admis a l'annee
    const s2RequiseGrandAdmis = 2 * seuilGrandAdmis - userWeighted;

    return {
      userAnnual,
      userAboveSeuilAnnual,
      mcMeanRank, mcMedianRank, mcP5Rank, mcP95Rank, mcBestRank, mcWorstRank,
      mcProbGrandAdmis,
      mcMeanAboveSeuilAndAhead: Math.round(mcMeanAboveSeuilAndAhead * 10) / 10,
      rankHistogram,
      s2RequiseGrandAdmis,
    };
  }, [competitiveAnalysis, s2Estimate, seuilGrandAdmis]);

  // ========== COURBE P(GRAND ADMIS) = f(S2) ==========
  const N_SIM_CURVE = 1500;
  const grandAdmisCurve = useMemo(() => {
    if (!competitiveAnalysis) return null;
    const { userWeighted, knownCompetitors, unknownSantes, nUnknown, refMajeures, nRef } = competitiveAnalysis;

    const s2Values = [];
    for (let s2 = 8; s2 <= 20; s2 += 0.5) s2Values.push(s2);
    const seuilValues = [14.5, 15, 15.5, 16, 16.5];

    const curveData = s2Values.map(s2 => {
      const userAnnual = (userWeighted + s2) / 2;

      const knownAhead = knownCompetitors.filter(s => s.theirWeighted > userAnnual).length;
      const knownAboveByS = {};
      for (const seuil of seuilValues) {
        knownAboveByS[seuil] = knownCompetitors.filter(s =>
          s.theirWeighted > userAnnual && s.theirWeighted >= seuil
        ).length;
      }

      let rankSum = 0;
      const gaCount = {};
      for (const seuil of seuilValues) gaCount[seuil] = 0;

      for (let sim = 0; sim < N_SIM_CURVE; sim++) {
        let rank = 1 + knownAhead;
        const aboveAndAhead = { ...knownAboveByS };

        for (let i = 0; i < nUnknown; i++) {
          const sante = unknownSantes[i];
          const majeure = refMajeures[Math.floor(Math.random() * nRef)];
          const weighted = 0.8 * majeure + 0.2 * sante;
          if (weighted > userAnnual) {
            rank++;
            for (const seuil of seuilValues) {
              if (weighted >= seuil) aboveAndAhead[seuil]++;
            }
          }
        }

        rankSum += rank;
        for (const seuil of seuilValues) {
          if (userAnnual >= seuil && aboveAndAhead[seuil] < MAX_GRANDS_ADMIS) gaCount[seuil]++;
        }
      }

      const point = {
        s2,
        userAnnual: Math.round(userAnnual * 100) / 100,
        meanRank: Math.round(rankSum / N_SIM_CURVE),
      };
      for (const seuil of seuilValues) {
        point[`pGA_${seuil}`] = Math.round(gaCount[seuil] / N_SIM_CURVE * 1000) / 1000;
      }
      return point;
    });

    return { curveData, seuilValues };
  }, [competitiveAnalysis]);

  // ========== SENSIBILITE PAR MATIERE ==========
  const sensitivityData = useMemo(() => {
    const selectedData = lasStudents.find(s => s.numero === selectedStudent);
    if (!selectedData || selectedData.moyenneSemestre <= 0) return null;

    const subjects = [
      { name: 'Psychologie medicale', coef: 1, totalCoef: 6, domain: 'sante', current: selectedData.psychologie },
      { name: 'Anatomie Humaine', coef: 2.5, totalCoef: 6, domain: 'sante', current: selectedData.anatomieHumaine },
      { name: 'Biologie Cellulaire', coef: 2.5, totalCoef: 6, domain: 'sante', current: selectedData.biologieCellulaire },
      { name: 'Majeure (UE1-4)', coef: 1, totalCoef: 1, domain: 'majeure', current: selectedData.moyenneMajeure },
    ];

    return subjects.map(s => {
      const deltaWeighted = s.domain === 'sante'
        ? 0.2 * (s.coef / s.totalCoef)
        : 0.8 * (s.coef / s.totalCoef);
      const deltaAnnual = deltaWeighted / 2;
      return {
        ...s,
        deltaWeighted: Math.round(deltaWeighted * 10000) / 10000,
        deltaAnnual: Math.round(deltaAnnual * 10000) / 10000,
        efficiency: deltaWeighted,
      };
    }).sort((a, b) => b.efficiency - a.efficiency);
  }, [lasStudents, selectedStudent]);

  // ========== PROFIL INDIVIDUEL ==========
  const studentProfile = useMemo(() => {
    const selectedData = lasStudents.find(s => s.numero === selectedStudent);
    if (!selectedData || selectedData.moyenneSemestre <= 0) return null;

    const subjects = [
      { name: 'UE1 Racines Europe', score: selectedData.ue1, domain: 'majeure' },
      { name: 'UE2 Culture politique', score: selectedData.ue2, domain: 'majeure' },
      { name: 'UE3 Langues', score: selectedData.ue3, domain: 'majeure' },
      { name: 'UE4 Outils/Methodes', score: selectedData.ue4, domain: 'majeure' },
      { name: 'Psychologie', score: selectedData.psychologie, coef: 1, domain: 'sante' },
      { name: 'Anatomie Humaine', score: selectedData.anatomieHumaine, coef: 2.5, domain: 'sante' },
      { name: 'Biologie Cellulaire', score: selectedData.biologieCellulaire, coef: 2.5, domain: 'sante' },
    ].filter(s => s.score !== null && s.score !== undefined);

    const weakest = [...subjects].sort((a, b) => a.score - b.score)[0];
    const strongest = [...subjects].sort((a, b) => b.score - a.score)[0];

    // Anomalie detection dans les 302 etudiants
    const anomalies = globalData.filter(s => {
      return (s.psychologie && s.psychologie > 20) ||
             (s.anatomie_humaine && s.anatomie_humaine > 20) ||
             (s.biologie_cellulaire && s.biologie_cellulaire > 20) ||
             (s.sante_publique && s.sante_publique > 20);
    }).map(s => ({
      numero: s.numero,
      filiere: s.filiere,
      anomaly: ['psychologie', 'anatomie_humaine', 'biologie_cellulaire', 'sante_publique']
        .filter(k => s[k] && s[k] > 20).map(k => `${k}: ${s[k]}`),
    }));

    return { subjects, weakest, strongest, anomalies };
  }, [lasStudents, selectedStudent]);

  // Stats regression
  const regressionStats = useMemo(() => {
    const selectedData = regressionPredictions.find(p => p.numero === selectedStudent);
    const studentsDevant = selectedData
      ? regressionPredictions.filter(p => p.moyenneFinalePredite > selectedData.moyenneFinalePredite) : [];
    const grandsAdmisPredits = regressionPredictions.filter(p => p.moyenneFinalePredite >= seuilGrandAdmis);
    return { selectedData, studentsDevant, grandsAdmisPredits };
  }, [regressionPredictions, selectedStudent, seuilGrandAdmis]);

  // Helper pour couleur du rang
  const isLikelyGrandAdmis = competitiveAnalysis && competitiveAnalysis.mcProbGrandAdmis >= 0.5;

  return (
    <div className="space-y-6">
      {/* En-tete */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl p-6 text-white">
        <h2 className="text-2xl font-bold mb-2">Simulateur Predictif - Monte Carlo</h2>
        <p className="opacity-90 mb-4">
          Estimation de votre rang S1 parmi les {globalData.length} etudiants via <strong>{N_SIM.toLocaleString()}</strong> simulations aleatoires
        </p>
        <div className="bg-white/20 rounded-lg p-3 text-sm">
          <strong>Principe :</strong> Pour chaque concurrent inconnu, on pioche au hasard une <strong>majeure reelle</strong> parmi
          les {competitiveAnalysis?.nRef || '~28'} majeures observees chez les LAS (bootstrap).
          Sa moyenne ponderee = 0.8 x majeure piochee + 0.2 x sa sante reelle.
          On repete <strong>{N_SIM.toLocaleString()} fois</strong> et on observe la distribution des rangs.
        </div>
      </div>

      {/* Parametres */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Parametres</h3>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Mode d'analyse</label>
            <select
              value={hypothesisMode}
              onChange={(e) => setHypothesisMode(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            >
              <option value="competitive">Monte Carlo (recommande)</option>
              <option value="regression">Regression lineaire (hypothese forte)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Seuil Grand Admis</label>
            <div className="flex gap-2">
              {[15, 15.5, 16].map(s => (
                <button
                  key={s}
                  onClick={() => setSeuilGrandAdmis(s)}
                  className={`px-4 py-2 rounded-lg font-medium ${
                    seuilGrandAdmis === s ? 'bg-amber-500 text-white' : 'bg-gray-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Etudiant de reference</label>
            <select
              value={selectedStudent}
              onChange={(e) => setSelectedStudent(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            >
              {lasStudents.filter(s => s.moyenneSemestre > 0).sort((a, b) => b.moyenneSemestre - a.moyenneSemestre).map(s => (
                <option key={s.numero} value={s.numero}>
                  {s.numero} (Pond: {s.moyenneSemestre.toFixed(2)} | Maj: {s.moyenneMajeure.toFixed(2)} | Sante: {s.moyenneSante.toFixed(2)})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ===== MODE MONTE CARLO ===== */}
      {hypothesisMode === 'competitive' && competitiveAnalysis && (
        <>
          {/* BLOC 1 : Votre situation S1 (MC) */}
          <div className={`rounded-xl p-6 border-2 ${
            isLikelyGrandAdmis
              ? 'bg-green-50 border-green-400'
              : competitiveAnalysis.userAboveSeuil
              ? 'bg-amber-50 border-amber-400'
              : 'bg-red-50 border-red-300'
          }`}>
            <div className="grid md:grid-cols-3 gap-6 items-center">
              <div className="text-center">
                <div className="text-5xl font-black" style={{
                  color: isLikelyGrandAdmis ? '#15803d' :
                         competitiveAnalysis.userAboveSeuil ? '#b45309' : '#dc2626'
                }}>
                  {Math.round(competitiveAnalysis.mcMeanRank)}
                  <span className="text-2xl font-bold text-gray-400">/{competitiveAnalysis.totalStudents}</span>
                </div>
                <div className="text-sm font-semibold text-gray-600 mt-1">Rang S1 moyen</div>
                <div className="text-xs text-gray-400 mt-1">
                  IC 90% : [{competitiveAnalysis.mcP5Rank} - {competitiveAnalysis.mcP95Rank}]
                </div>
              </div>

              <div className="text-center">
                <div className="text-4xl font-bold text-gray-800">
                  {competitiveAnalysis.userWeighted.toFixed(2)}
                  <span className="text-lg text-gray-400">/20</span>
                </div>
                <div className="text-sm text-gray-600">Moyenne ponderee S1</div>
                <div className="text-xs text-gray-400">
                  Maj: {competitiveAnalysis.userMajeure.toFixed(2)} | Sante: {competitiveAnalysis.userSante.toFixed(2)}
                </div>
              </div>

              <div className="text-center">
                {competitiveAnalysis.mcProbGrandAdmis >= 0.5 ? (
                  <div>
                    <div className="text-3xl font-bold text-green-700">GRAND ADMIS</div>
                    <div className="text-sm text-green-600">
                      {(competitiveAnalysis.mcProbGrandAdmis * 100).toFixed(0)}% de probabilite
                    </div>
                    <div className="text-xs text-green-500 mt-1">
                      au seuil de {seuilGrandAdmis} ({N_SIM.toLocaleString()} simulations)
                    </div>
                  </div>
                ) : competitiveAnalysis.userAboveSeuil ? (
                  <div>
                    <div className="text-2xl font-bold text-amber-700">AU-DESSUS DU SEUIL</div>
                    <div className="text-sm text-amber-600">
                      mais {(competitiveAnalysis.mcProbGrandAdmis * 100).toFixed(0)}% de chance grand admis
                    </div>
                    <div className="text-xs text-amber-500 mt-1">
                      ~{competitiveAnalysis.mcMeanAboveSeuilAndAhead} devant vous en moyenne
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-2xl font-bold text-red-700">SOUS LE SEUIL</div>
                    <div className="text-sm text-red-600">{competitiveAnalysis.userWeighted.toFixed(2)} &lt; {seuilGrandAdmis}</div>
                    <div className="text-xs text-red-500 mt-1">
                      Il vous manque {(seuilGrandAdmis - competitiveAnalysis.userWeighted).toFixed(2)} points
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* BLOC 2 : Distribution du rang (histogramme MC) */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-2">
              Distribution du rang sur {N_SIM.toLocaleString()} simulations
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Chaque barre = combien de simulations ont donne ce rang. Plus la barre est haute, plus ce rang est probable.
            </p>
            <div className="grid md:grid-cols-4 gap-3 mb-4">
              <div className="p-3 bg-blue-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-700">{Math.round(competitiveAnalysis.mcMeanRank)}</div>
                <div className="text-xs text-blue-600">Rang moyen</div>
              </div>
              <div className="p-3 bg-purple-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-purple-700">{competitiveAnalysis.mcMedianRank}</div>
                <div className="text-xs text-purple-600">Rang median</div>
              </div>
              <div className="p-3 bg-green-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-700">{competitiveAnalysis.mcBestRank}</div>
                <div className="text-xs text-green-600">Meilleur cas</div>
              </div>
              <div className="p-3 bg-red-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-red-700">{competitiveAnalysis.mcWorstRank}</div>
                <div className="text-xs text-red-600">Pire cas</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={competitiveAnalysis.rankHistogram}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="rank" tick={{ fontSize: 10 }} label={{ value: 'Rang', position: 'insideBottom', offset: -5 }} />
                <YAxis tick={{ fontSize: 10 }} label={{ value: 'Simulations', angle: -90, position: 'insideLeft' }} />
                <Tooltip
                  formatter={(value, name, props) => [
                    `${value} simulations (${props.payload.pct}%)`,
                    `Rang ${props.payload.rank}`
                  ]}
                />
                <Bar dataKey="count" name="Simulations">
                  {competitiveAnalysis.rankHistogram.map((entry, index) => (
                    <Cell
                      key={index}
                      fill={entry.rank <= competitiveAnalysis.mcP5Rank ? '#22c55e'
                        : entry.rank <= competitiveAnalysis.mcMedianRank ? '#60a5fa'
                        : entry.rank <= competitiveAnalysis.mcP95Rank ? '#fbbf24'
                        : '#ef4444'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap justify-center gap-4 mt-2 text-xs">
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: '#22c55e' }}></div>
                Top 5% (rang &le; {competitiveAnalysis.mcP5Rank})
              </span>
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: '#60a5fa' }}></div>
                5-50% (rang {competitiveAnalysis.mcP5Rank + 1}-{competitiveAnalysis.mcMedianRank})
              </span>
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: '#fbbf24' }}></div>
                50-95% (rang {competitiveAnalysis.mcMedianRank + 1}-{competitiveAnalysis.mcP95Rank})
              </span>
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: '#ef4444' }}></div>
                Pire 5% (rang &gt; {competitiveAnalysis.mcP95Rank})
              </span>
            </div>
          </div>

          {/* BLOC 3 : Decomposition du rang */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Decomposition du rang (en moyenne sur les simulations)</h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-purple-50 rounded-lg">
                  <span className="text-sm font-medium text-purple-800">Concurrents devant en sante</span>
                  <span className="text-xl font-bold text-purple-700">{competitiveAnalysis.totalConcurrentsDevantSante}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-amber-50 rounded-lg">
                  <div>
                    <span className="text-sm font-medium text-amber-800">Parmi eux, vous depassent (en moyenne)</span>
                    <p className="text-xs text-amber-600">Sur {N_SIM.toLocaleString()} simulations</p>
                  </div>
                  <span className="text-xl font-bold text-amber-700">~{competitiveAnalysis.expectedAheadFromSante}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                  <div>
                    <span className="text-sm font-medium text-green-800">Battus grace a votre majeure</span>
                    <p className="text-xs text-green-600">Devant en sante, mais pas en pondere</p>
                  </div>
                  <span className="text-xl font-bold text-green-700">
                    ~{(competitiveAnalysis.totalConcurrentsDevantSante - competitiveAnalysis.expectedAheadFromSante).toFixed(0)}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                  <div>
                    <span className="text-sm font-medium text-red-800">Derriere en sante mais dangereux</span>
                    <p className="text-xs text-red-600">Pourraient avoir une haute majeure</p>
                  </div>
                  <span className="text-xl font-bold text-red-700">
                    ~{competitiveAnalysis.expectedAheadFromBehind} <span className="text-xs font-normal">({competitiveAnalysis.totalConcurrentsDerriereDangereux} suspects)</span>
                  </span>
                </div>
                <div className="flex justify-between items-center p-4 bg-gray-100 rounded-lg border-2 border-gray-300">
                  <span className="text-sm font-bold text-gray-800">Total estimes vous depasser</span>
                  <span className="text-2xl font-black text-gray-800">
                    ~{(competitiveAnalysis.expectedAheadFromSante + competitiveAnalysis.expectedAheadFromBehind).toFixed(0)}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-gray-700 mb-2">
                  Repartition des {competitiveAnalysis.totalConcurrentsDevantSante} devant en sante
                </h4>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={competitiveAnalysis.categoryCounts.filter(c => c.count > 0)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${value} etudiants`, 'Concurrents']} />
                    <Bar dataKey="count" name="Concurrents">
                      {competitiveAnalysis.categoryCounts.filter(c => c.count > 0).map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-2 mt-2 text-xs">
                  {competitiveAnalysis.categoryCounts.filter(c => c.count > 0).map(cat => (
                    <span key={cat.label} className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded" style={{ backgroundColor: cat.color }}></div>
                      {cat.label} : {cat.count}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* BLOC 4 : Grand admis dynamique */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              Statut Grand Admis (seuil : {seuilGrandAdmis})
            </h3>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              <div className={`p-4 rounded-lg text-center ${
                competitiveAnalysis.mcProbGrandAdmis >= 0.5 ? 'bg-green-50' :
                competitiveAnalysis.mcProbGrandAdmis >= 0.2 ? 'bg-amber-50' : 'bg-red-50'
              }`}>
                <div className={`text-4xl font-black ${
                  competitiveAnalysis.mcProbGrandAdmis >= 0.5 ? 'text-green-700' :
                  competitiveAnalysis.mcProbGrandAdmis >= 0.2 ? 'text-amber-700' : 'text-red-700'
                }`}>
                  {(competitiveAnalysis.mcProbGrandAdmis * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-gray-600 font-semibold">Probabilite grand admis</div>
                <div className="text-xs text-gray-500">
                  sur {N_SIM.toLocaleString()} simulations
                </div>
              </div>
              <div className="p-4 bg-blue-50 rounded-lg text-center">
                <div className="text-3xl font-bold text-blue-700">
                  ~{competitiveAnalysis.mcMeanAboveSeuilAndAhead}
                </div>
                <div className="text-sm text-blue-600">Devant vous au-dessus du seuil</div>
                <div className="text-xs text-blue-500">en moyenne</div>
              </div>
              <div className="p-4 bg-amber-50 rounded-lg text-center">
                <div className="text-3xl font-bold text-amber-700">{MAX_GRANDS_ADMIS}</div>
                <div className="text-sm text-amber-600">Places grand admis</div>
                <div className="text-xs text-amber-500">Maximum</div>
              </div>
            </div>

            {!competitiveAnalysis.userAboveSeuil && (
              <div className="p-3 bg-amber-50 rounded-lg text-sm text-amber-900">
                <strong>Pour atteindre le seuil de {seuilGrandAdmis} :</strong> Il vous faudrait
                gagner <strong>{(seuilGrandAdmis - competitiveAnalysis.userWeighted).toFixed(2)}</strong> points
                sur votre moyenne ponderee. Cela represente par exemple
                +{((seuilGrandAdmis - competitiveAnalysis.userWeighted) / 0.8).toFixed(2)} points
                en majeure ou +{((seuilGrandAdmis - competitiveAnalysis.userWeighted) / 0.2).toFixed(2)} points en sante.
              </div>
            )}
          </div>

          {/* BLOC 5 : Estimation S2 — Rang annuel (Monte Carlo interactif) */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-2">
              Estimation S2 — Rang annuel predictif
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Estimez votre moyenne ponderee S2 avec le slider. Le rang annuel est recalcule en temps reel
              via {N_SIM_ANNUAL.toLocaleString()} simulations Monte Carlo.
              Hypothese : les concurrents maintiennent leur niveau S1.
            </p>

            {/* Slider S2 */}
            <div className="mb-6 p-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-semibold text-gray-700">Moyenne ponderee S2 estimee</label>
                <div className="text-right">
                  <span className="text-3xl font-black text-indigo-700">{s2Estimate.toFixed(2)}</span>
                  <span className="text-lg text-indigo-400">/20</span>
                </div>
              </div>
              <input
                type="range"
                min="8"
                max="20"
                step="0.25"
                value={s2Estimate}
                onChange={e => setS2Estimate(parseFloat(e.target.value))}
                className="w-full h-3 rounded-lg appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #ef4444 0%, #f59e0b ${((s2Estimate - 8) / 12 * 100) * 0.5}%, #22c55e 100%)`
                }}
              />
              <div className="flex justify-between text-xs text-gray-400 mt-1">
                <span>8</span>
                <span>10</span>
                <span>12</span>
                <span>14</span>
                <span>16</span>
                <span>18</span>
                <span>20</span>
              </div>
              {annualAnalysis && (
                <div className="mt-2 text-xs text-indigo-600 text-center">
                  S2 requise pour seuil grand admis ({seuilGrandAdmis}) :
                  <strong> {annualAnalysis.s2RequiseGrandAdmis.toFixed(2)}/20</strong>
                  {annualAnalysis.s2RequiseGrandAdmis <= competitiveAnalysis.userWeighted && (
                    <span className="text-green-600 ml-1">(deja atteint au S1)</span>
                  )}
                </div>
              )}
            </div>

            {/* Resultats annuels */}
            {annualAnalysis && (
              <>
                {/* Moyennes S1 / S2 / Annuelle */}
                <div className="grid md:grid-cols-3 gap-4 mb-4">
                  <div className="p-4 bg-indigo-50 rounded-lg text-center">
                    <div className="text-xs text-indigo-500 mb-1">Moyenne S1</div>
                    <div className="text-xl font-bold text-indigo-800">{competitiveAnalysis.userWeighted.toFixed(2)}</div>
                  </div>
                  <div className="p-4 bg-purple-50 rounded-lg text-center">
                    <div className="text-xs text-purple-500 mb-1">Moyenne S2 (estimee)</div>
                    <div className="text-xl font-bold text-purple-800">{s2Estimate.toFixed(2)}</div>
                  </div>
                  <div className={`p-4 rounded-lg text-center border-2 ${
                    annualAnalysis.userAboveSeuilAnnual ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className={`text-xs mb-1 ${annualAnalysis.userAboveSeuilAnnual ? 'text-emerald-500' : 'text-amber-500'}`}>
                      Moyenne annuelle
                    </div>
                    <div className={`text-2xl font-black ${annualAnalysis.userAboveSeuilAnnual ? 'text-emerald-800' : 'text-amber-800'}`}>
                      {annualAnalysis.userAnnual.toFixed(2)}
                    </div>
                    <div className="text-xs text-gray-400">(S1 + S2) / 2</div>
                  </div>
                </div>

                {/* Rang annuel stats */}
                <div className="grid md:grid-cols-4 gap-3 mb-4">
                  <div className="p-3 bg-blue-50 rounded-lg text-center">
                    <div className="text-2xl font-bold text-blue-700">{Math.round(annualAnalysis.mcMeanRank)}</div>
                    <div className="text-xs text-blue-600">Rang annuel moyen</div>
                  </div>
                  <div className="p-3 bg-purple-50 rounded-lg text-center">
                    <div className="text-2xl font-bold text-purple-700">{annualAnalysis.mcMedianRank}</div>
                    <div className="text-xs text-purple-600">Rang median</div>
                  </div>
                  <div className="p-3 bg-green-50 rounded-lg text-center">
                    <div className="text-2xl font-bold text-green-700">{annualAnalysis.mcBestRank}</div>
                    <div className="text-xs text-green-600">Meilleur cas</div>
                  </div>
                  <div className="p-3 bg-red-50 rounded-lg text-center">
                    <div className="text-2xl font-bold text-red-700">{annualAnalysis.mcWorstRank}</div>
                    <div className="text-xs text-red-600">Pire cas</div>
                  </div>
                </div>

                <div className="text-center text-sm text-gray-500 mb-3">
                  IC 90% : [{annualAnalysis.mcP5Rank} - {annualAnalysis.mcP95Rank}]
                </div>

                {/* Grand admis annuel */}
                <div className={`p-4 rounded-lg text-center mb-4 ${
                  annualAnalysis.mcProbGrandAdmis >= 0.5 ? 'bg-green-50 border border-green-300' :
                  annualAnalysis.mcProbGrandAdmis >= 0.2 ? 'bg-amber-50 border border-amber-300' :
                  'bg-red-50 border border-red-300'
                }`}>
                  <div className={`text-3xl font-black ${
                    annualAnalysis.mcProbGrandAdmis >= 0.5 ? 'text-green-700' :
                    annualAnalysis.mcProbGrandAdmis >= 0.2 ? 'text-amber-700' : 'text-red-700'
                  }`}>
                    {(annualAnalysis.mcProbGrandAdmis * 100).toFixed(1)}%
                  </div>
                  <div className="text-sm text-gray-600 font-semibold">Probabilite grand admis annuel</div>
                  <div className="text-xs text-gray-500">
                    au seuil {seuilGrandAdmis} | {N_SIM_ANNUAL.toLocaleString()} simulations
                  </div>
                  {annualAnalysis.mcProbGrandAdmis > 0 && (
                    <div className="text-xs text-gray-400 mt-1">
                      ~{annualAnalysis.mcMeanAboveSeuilAndAhead} devant vous au-dessus du seuil (en moy.)
                    </div>
                  )}
                </div>

                {/* Histogramme rang annuel */}
                <h4 className="font-semibold text-gray-700 mb-2">Distribution du rang annuel</h4>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={annualAnalysis.rankHistogram}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="rank" tick={{ fontSize: 10 }} label={{ value: 'Rang annuel', position: 'insideBottom', offset: -5 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={(value, name, props) => [
                        `${value} simulations (${props.payload.pct}%)`,
                        `Rang ${props.payload.rank}`
                      ]}
                    />
                    <Bar dataKey="count" name="Simulations">
                      {annualAnalysis.rankHistogram.map((entry, index) => (
                        <Cell
                          key={index}
                          fill={entry.rank <= annualAnalysis.mcP5Rank ? '#22c55e'
                            : entry.rank <= annualAnalysis.mcMedianRank ? '#818cf8'
                            : entry.rank <= annualAnalysis.mcP95Rank ? '#fbbf24'
                            : '#ef4444'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-4 mt-2 text-xs">
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: '#22c55e' }}></div>
                    Top 5% (rang &le; {annualAnalysis.mcP5Rank})
                  </span>
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: '#818cf8' }}></div>
                    5-50%
                  </span>
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: '#fbbf24' }}></div>
                    50-95%
                  </span>
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: '#ef4444' }}></div>
                    Pire 5% (rang &gt; {annualAnalysis.mcP95Rank})
                  </span>
                </div>

                {/* Comparaison S1 vs Annuel */}
                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                  <h4 className="font-semibold text-gray-700 mb-2 text-sm">Comparaison S1 vs Annuel</h4>
                  <div className="grid grid-cols-3 gap-3 text-center text-xs">
                    <div></div>
                    <div className="font-semibold text-gray-600">Rang S1</div>
                    <div className="font-semibold text-gray-600">Rang annuel</div>
                    <div className="text-left font-medium text-gray-700">Moyen</div>
                    <div className="font-bold">{Math.round(competitiveAnalysis.mcMeanRank)}</div>
                    <div className="font-bold">{Math.round(annualAnalysis.mcMeanRank)}</div>
                    <div className="text-left font-medium text-gray-700">IC 90%</div>
                    <div>[{competitiveAnalysis.mcP5Rank}-{competitiveAnalysis.mcP95Rank}]</div>
                    <div>[{annualAnalysis.mcP5Rank}-{annualAnalysis.mcP95Rank}]</div>
                    <div className="text-left font-medium text-gray-700">P(grand admis)</div>
                    <div>{(competitiveAnalysis.mcProbGrandAdmis * 100).toFixed(1)}%</div>
                    <div className={annualAnalysis.mcProbGrandAdmis > competitiveAnalysis.mcProbGrandAdmis ? 'text-green-600 font-bold' : annualAnalysis.mcProbGrandAdmis < competitiveAnalysis.mcProbGrandAdmis ? 'text-red-600 font-bold' : ''}>
                      {(annualAnalysis.mcProbGrandAdmis * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* BLOC 6 : Effet de levier 80/20 */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-2">Effet de levier 80/20</h3>
            <p className="text-sm text-gray-600 mb-4">
              Pour battre votre <strong>{competitiveAnalysis.userWeighted.toFixed(2)}</strong>,
              un concurrent doit avoir cette majeure minimum selon sa sante.
              Probabilite = proportion de majeures LAS &ge; majeure requise (sur {competitiveAnalysis.nRef} observations).
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 text-left">Sante adverse</th>
                    <th className="px-4 py-2 text-right">Majeure requise</th>
                    <th className="px-4 py-2 text-right">LAS au-dessus</th>
                    <th className="px-4 py-2 text-center">Danger</th>
                    <th className="px-4 py-2 text-right">P(depasser)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {competitiveAnalysis.leverageTable.map(row => {
                    const danger = categoriseDanger(row.majeureRequise);
                    const countAbove = row.majeureRequise > 20 ? 0
                      : competitiveAnalysis.refMajeures.filter(m => m >= row.majeureRequise).length;
                    return (
                      <tr key={row.sante} className="hover:bg-gray-50">
                        <td className="px-4 py-2 font-semibold">{row.sante}/20</td>
                        <td className="px-4 py-2 text-right font-mono">
                          {row.majeureRequise > 20
                            ? <span className="text-green-600">Impossible (&gt;20)</span>
                            : <span>{row.majeureRequise.toFixed(2)}/20</span>
                          }
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-gray-500">
                          {countAbove}/{competitiveAnalysis.nRef}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <span
                            className="px-2 py-1 rounded text-xs font-medium"
                            style={{
                              backgroundColor: danger.color + '33',
                              color: danger.color === '#22c55e' || danger.color === '#86efac' ? '#166534'
                                : danger.color === '#fde047' ? '#854d0e' : '#991b1b'
                            }}
                          >
                            {danger.label}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right font-mono">{(row.prob * 100).toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* BLOC 7 : Detail concurrents devant en sante */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              Detail : {competitiveAnalysis.totalConcurrentsDevantSante} concurrents devant en sante
            </h3>
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-100 sticky top-0">
                  <tr>
                    <th className="px-2 py-2 text-left">Rg Sante</th>
                    <th className="px-2 py-2 text-left">N</th>
                    <th className="px-2 py-2 text-right">Sante</th>
                    <th className="px-2 py-2 text-right">Maj. requise</th>
                    <th className="px-2 py-2 text-right">P(depasser)</th>
                    <th className="px-2 py-2 text-center">Danger</th>
                    <th className="px-2 py-2 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {competitiveAnalysis.concurrentsDevantSante.slice(0, 50).map((s) => (
                    <tr
                      key={s.numero}
                      className={
                        s.actuallyBeats === true ? 'bg-red-50' :
                        s.actuallyBeats === false ? 'bg-green-50' :
                        s.probBeat >= 0.4 ? 'bg-red-50/50' :
                        s.probBeat >= 0.2 ? 'bg-amber-50/50' : ''
                      }
                    >
                      <td className="px-2 py-1 font-bold">{s.rangSante}</td>
                      <td className="px-2 py-1 font-mono">
                        {s.numero.slice(-4)}
                        {s.isLAS && <span className="ml-1 text-orange-500 font-bold">LAS</span>}
                      </td>
                      <td className="px-2 py-1 text-right">{s.moyenneSante.toFixed(2)}</td>
                      <td className="px-2 py-1 text-right font-mono">
                        {s.majeureRequise > 20 ? '>20' : s.majeureRequise.toFixed(2)}
                      </td>
                      <td className="px-2 py-1 text-right font-semibold">{(s.probBeat * 100).toFixed(1)}%</td>
                      <td className="px-2 py-1 text-center">
                        <span className="px-2 py-0.5 rounded text-xs font-medium"
                          style={{
                            backgroundColor: s.danger.color + '33',
                            color: s.danger.color === '#22c55e' || s.danger.color === '#86efac' ? '#166534'
                              : s.danger.color === '#fde047' ? '#854d0e' : '#991b1b'
                          }}>
                          {s.danger.label}
                        </span>
                      </td>
                      <td className="px-2 py-1 text-center text-xs">
                        {s.actuallyBeats === true && <span className="text-red-600 font-bold">Depasse (reel)</span>}
                        {s.actuallyBeats === false && <span className="text-green-600 font-bold">Battu (reel)</span>}
                        {s.actuallyBeats === null && <span className="text-gray-400">MC {N_SIM.toLocaleString()}x</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              LAS = on connait leur vraie majeure, le statut est reel.
              Les autres : P(depasser) = frequence de depassement sur {N_SIM.toLocaleString()} tirages aleatoires.
            </p>
          </div>

          {/* BLOC 8 : Concurrents derriere en sante mais dangereux */}
          {competitiveAnalysis.concurrentsDerriereDangereux.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-2">
                Concurrents derriere en sante mais potentiellement devant
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                Ces etudiants ont une sante inferieure a la votre, mais pourraient vous depasser
                si leur majeure est suffisamment elevee. Probabilites issues du Monte Carlo.
              </p>
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="px-2 py-2 text-left">N</th>
                      <th className="px-2 py-2 text-right">Sante</th>
                      <th className="px-2 py-2 text-right">Maj. requise</th>
                      <th className="px-2 py-2 text-right">P(depasser)</th>
                      <th className="px-2 py-2 text-center">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {competitiveAnalysis.concurrentsDerriereDangereux.slice(0, 20).map(s => (
                      <tr key={s.numero} className={s.actuallyBeats === true ? 'bg-red-50' : s.actuallyBeats === false ? 'bg-green-50' : ''}>
                        <td className="px-2 py-1 font-mono">
                          {s.numero.slice(-4)}
                          {s.isLAS && <span className="ml-1 text-orange-500 font-bold">LAS</span>}
                        </td>
                        <td className="px-2 py-1 text-right">{s.moyenneSante.toFixed(2)}</td>
                        <td className="px-2 py-1 text-right font-mono">{s.majeureRequise.toFixed(2)}</td>
                        <td className="px-2 py-1 text-right font-semibold">{(s.probBeat * 100).toFixed(1)}%</td>
                        <td className="px-2 py-1 text-center text-xs">
                          {s.actuallyBeats === true && <span className="text-red-600 font-bold">Depasse (reel)</span>}
                          {s.actuallyBeats === false && <span className="text-green-600 font-bold">Battu (reel)</span>}
                          {s.actuallyBeats === null && <span className="text-gray-400">MC</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Contribution totale au rang : ~{competitiveAnalysis.expectedAheadFromBehind} etudiants supplementaires (en moyenne).
              </p>
            </div>
          )}

          {/* BLOC 9 : Analyse par filiere MMOA vs MMOB */}
          {competitiveAnalysis.filiereStats && competitiveAnalysis.filiereStats.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-2">Analyse par filiere</h3>
              <p className="text-sm text-gray-600 mb-4">
                Comparaison des {competitiveAnalysis.nUnknown} concurrents inconnus (+ {competitiveAnalysis.knownWithMargin.length} LAS connus)
                repartis par filiere. La menace varie selon la distribution de sante dans chaque filiere.
              </p>

              {/* Cards par filiere */}
              <div className="grid md:grid-cols-3 gap-4 mb-4">
                {competitiveAnalysis.filiereStats.map(fs => (
                  <div key={fs.filiere} className={`p-4 rounded-lg border-2 ${
                    fs.isLAS ? 'bg-orange-50 border-orange-300' :
                    fs.filiere === 'MMOA' ? 'bg-blue-50 border-blue-300' : 'bg-purple-50 border-purple-300'
                  }`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-lg font-bold ${
                        fs.isLAS ? 'text-orange-700' : fs.filiere === 'MMOA' ? 'text-blue-700' : 'text-purple-700'
                      }`}>{fs.filiere}</span>
                      <span className="text-sm text-gray-500">{fs.count} etudiants</span>
                    </div>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Sante moyenne :</span>
                        <span className="font-semibold">{fs.meanSante}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Ecart-type :</span>
                        <span className="font-mono">{fs.stdSante}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Min / Max :</span>
                        <span className="font-mono">{fs.minSante} - {fs.maxSante}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Devant en sante :</span>
                        <span className="font-bold text-red-600">{fs.aheadInSante}</span>
                      </div>
                      <div className="flex justify-between border-t pt-1 mt-1">
                        <span className="text-gray-700 font-medium">Vous depassent (moy. MC) :</span>
                        <span className="font-black text-red-700">~{fs.expectedBeats}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Votre percentile sante :</span>
                        <span className="font-semibold text-green-700">{fs.userPercentile}%</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Distribution sante par filiere */}
              <h4 className="font-semibold text-gray-700 mb-2">Distribution de la sante par filiere</h4>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={competitiveAnalysis.filiereDistribution}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" tick={{ fontSize: 10 }} label={{ value: 'Tranche de note sante', position: 'insideBottom', offset: -5 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  {competitiveAnalysis.filiereStats.map(fs => (
                    <Bar
                      key={fs.filiere}
                      dataKey={fs.filiere}
                      name={fs.filiere}
                      fill={fs.isLAS ? '#f97316' : fs.filiere === 'MMOA' ? '#3b82f6' : '#a855f7'}
                      opacity={0.8}
                    />
                  ))}
                  <ReferenceLine x={
                    competitiveAnalysis.filiereDistribution.findIndex(d => {
                      const [lo, hi] = d.range.split('-').map(Number);
                      return competitiveAnalysis.userSante >= lo && competitiveAnalysis.userSante < hi;
                    }) >= 0 ? competitiveAnalysis.filiereDistribution[
                      competitiveAnalysis.filiereDistribution.findIndex(d => {
                        const [lo, hi] = d.range.split('-').map(Number);
                        return competitiveAnalysis.userSante >= lo && competitiveAnalysis.userSante < hi;
                      })
                    ]?.range : undefined
                  } stroke="#ef4444" strokeWidth={2} strokeDasharray="5 5" label={{ value: 'Vous', fill: '#ef4444', fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>

              {/* Tableau recapitulatif des menaces */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-3 py-2 text-left">Filiere</th>
                      <th className="px-3 py-2 text-right">Effectif</th>
                      <th className="px-3 py-2 text-right">Sante moy.</th>
                      <th className="px-3 py-2 text-right">Devant sante</th>
                      <th className="px-3 py-2 text-right">Depassent (MC)</th>
                      <th className="px-3 py-2 text-right">Au-dessus seuil (MC)</th>
                      <th className="px-3 py-2 text-right">Votre %ile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {competitiveAnalysis.filiereStats.map(fs => (
                      <tr key={fs.filiere} className={fs.isLAS ? 'bg-orange-50' : ''}>
                        <td className="px-3 py-2 font-bold">{fs.filiere}</td>
                        <td className="px-3 py-2 text-right">{fs.count}</td>
                        <td className="px-3 py-2 text-right">{fs.meanSante}</td>
                        <td className="px-3 py-2 text-right text-red-600 font-semibold">{fs.aheadInSante}</td>
                        <td className="px-3 py-2 text-right font-bold text-red-700">~{fs.expectedBeats}</td>
                        <td className="px-3 py-2 text-right">~{fs.expectedAboveSeuil}</td>
                        <td className="px-3 py-2 text-right font-semibold text-green-700">{fs.userPercentile}%</td>
                      </tr>
                    ))}
                    <tr className="bg-gray-100 font-bold">
                      <td className="px-3 py-2">Total</td>
                      <td className="px-3 py-2 text-right">{competitiveAnalysis.filiereStats.reduce((s, f) => s + f.count, 0)}</td>
                      <td className="px-3 py-2 text-right">-</td>
                      <td className="px-3 py-2 text-right text-red-600">{competitiveAnalysis.filiereStats.reduce((s, f) => s + f.aheadInSante, 0)}</td>
                      <td className="px-3 py-2 text-right text-red-700">~{competitiveAnalysis.filiereStats.reduce((s, f) => s + f.expectedBeats, 0).toFixed(1)}</td>
                      <td className="px-3 py-2 text-right">~{competitiveAnalysis.filiereStats.reduce((s, f) => s + f.expectedAboveSeuil, 0).toFixed(1)}</td>
                      <td className="px-3 py-2 text-right">-</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BLOC 10 : Courbe P(Grand Admis) = f(S2) */}
          {grandAdmisCurve && (
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-2">Courbe P(Grand Admis) en fonction du S2</h3>
              <p className="text-sm text-gray-600 mb-4">
                Pour chaque valeur de moyenne ponderee S2, la probabilite d'etre grand admis annuel
                est calculee par {N_SIM_CURVE.toLocaleString()} simulations MC.
                Les courbes sont tracees pour differents seuils.
              </p>
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={grandAdmisCurve.curveData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="s2" tick={{ fontSize: 10 }} label={{ value: 'Moyenne ponderee S2', position: 'insideBottom', offset: -5 }} />
                  <YAxis
                    tick={{ fontSize: 10 }}
                    tickFormatter={v => `${(v * 100).toFixed(0)}%`}
                    domain={[0, 1]}
                    label={{ value: 'P(Grand Admis)', angle: -90, position: 'insideLeft' }}
                  />
                  <Tooltip
                    formatter={(value, name) => [`${(value * 100).toFixed(1)}%`, name.replace('pGA_', 'Seuil ')]}
                    labelFormatter={v => `S2 = ${v} → Annuel = ${((competitiveAnalysis.userWeighted + v) / 2).toFixed(2)}`}
                  />
                  <Legend formatter={v => v.replace('pGA_', 'Seuil ')} />
                  {grandAdmisCurve.seuilValues.map((seuil, i) => {
                    const colors = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];
                    return (
                      <Line
                        key={seuil}
                        type="monotone"
                        dataKey={`pGA_${seuil}`}
                        name={`pGA_${seuil}`}
                        stroke={colors[i]}
                        strokeWidth={seuil === seuilGrandAdmis ? 3 : 1.5}
                        strokeDasharray={seuil === seuilGrandAdmis ? undefined : '5 5'}
                        dot={false}
                      />
                    );
                  })}
                  <ReferenceLine x={s2Estimate} stroke="#ef4444" strokeWidth={2} strokeDasharray="3 3"
                    label={{ value: `S2=${s2Estimate}`, fill: '#ef4444', fontSize: 10 }} />
                  <ReferenceLine x={competitiveAnalysis.userWeighted} stroke="#6b7280" strokeWidth={1} strokeDasharray="3 3"
                    label={{ value: 'S1', fill: '#6b7280', fontSize: 10 }} />
                </ComposedChart>
              </ResponsiveContainer>
              <div className="mt-3 text-xs text-gray-500 text-center">
                Ligne epaisse = seuil actuel ({seuilGrandAdmis}). Pointilles = autres seuils pour comparaison.
                Ligne rouge verticale = votre estimation S2 actuelle ({s2Estimate}).
              </div>

              {/* Heatmap P(GA) : S2 x Seuil */}
              <h4 className="font-semibold text-gray-700 mt-4 mb-2">Heatmap : P(Grand Admis) par S2 et seuil</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-2 py-1 text-left">S2</th>
                      <th className="px-2 py-1 text-right">Annuel</th>
                      <th className="px-2 py-1 text-right">Rang moy.</th>
                      {grandAdmisCurve.seuilValues.map(s => (
                        <th key={s} className={`px-2 py-1 text-right ${s === seuilGrandAdmis ? 'bg-amber-100 font-bold' : ''}`}>
                          Seuil {s}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {grandAdmisCurve.curveData.filter((_, i) => i % 2 === 0).map(row => (
                      <tr key={row.s2} className={Math.abs(row.s2 - s2Estimate) < 0.3 ? 'bg-amber-50' : ''}>
                        <td className="px-2 py-1 font-semibold">{row.s2.toFixed(1)}</td>
                        <td className="px-2 py-1 text-right font-mono">{row.userAnnual}</td>
                        <td className="px-2 py-1 text-right font-mono">{row.meanRank}</td>
                        {grandAdmisCurve.seuilValues.map(s => {
                          const p = row[`pGA_${s}`];
                          const bg = p >= 0.7 ? '#22c55e' : p >= 0.4 ? '#86efac' : p >= 0.2 ? '#fde047' : p >= 0.05 ? '#fca5a5' : p > 0 ? '#fecaca' : '#f3f4f6';
                          const textColor = p >= 0.4 ? '#fff' : '#1f2937';
                          return (
                            <td key={s} className={`px-2 py-1 text-right font-mono ${s === seuilGrandAdmis ? 'font-bold' : ''}`}
                              style={{ backgroundColor: bg, color: textColor }}>
                              {p > 0 ? `${(p * 100).toFixed(0)}%` : '-'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BLOC 11 : Analyse de marge (concurrents LAS connus) */}
          {competitiveAnalysis.knownWithMargin && competitiveAnalysis.knownWithMargin.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-2">Analyse de marge — concurrents LAS connus</h3>
              <p className="text-sm text-gray-600 mb-4">
                Ecart exact entre votre moyenne ponderee ({competitiveAnalysis.userWeighted.toFixed(2)})
                et celle de chaque concurrent LAS. Un ecart positif = il est devant vous. Negatif = vous le battez.
              </p>
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="px-2 py-2 text-left">N</th>
                      <th className="px-2 py-2 text-right">Ponderee</th>
                      <th className="px-2 py-2 text-right">Majeure</th>
                      <th className="px-2 py-2 text-right">Sante</th>
                      <th className="px-2 py-2 text-right">Marge</th>
                      <th className="px-2 py-2 text-center">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {competitiveAnalysis.knownWithMargin.map(s => (
                      <tr key={s.numero} className={s.margin > 0 ? 'bg-red-50' : 'bg-green-50'}>
                        <td className="px-2 py-1 font-mono">{s.numero.slice(-4)}</td>
                        <td className="px-2 py-1 text-right font-semibold">{s.theirWeighted.toFixed(2)}</td>
                        <td className="px-2 py-1 text-right">{s.majeureReelle?.toFixed(2) || '-'}</td>
                        <td className="px-2 py-1 text-right">{s.moyenneSante.toFixed(2)}</td>
                        <td className={`px-2 py-1 text-right font-bold font-mono ${s.margin > 0 ? 'text-red-700' : 'text-green-700'}`}>
                          {s.margin > 0 ? '+' : ''}{s.margin.toFixed(3)}
                        </td>
                        <td className="px-2 py-1 text-center">
                          {s.margin > 0
                            ? <span className="text-red-600 font-bold">Devant</span>
                            : <span className="text-green-600 font-bold">Battu</span>
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 text-center text-xs">
                <div className="p-2 bg-red-50 rounded">
                  <div className="font-bold text-red-700">{competitiveAnalysis.knownWithMargin.filter(s => s.margin > 0).length}</div>
                  <div className="text-red-600">Devant vous</div>
                </div>
                <div className="p-2 bg-green-50 rounded">
                  <div className="font-bold text-green-700">{competitiveAnalysis.knownWithMargin.filter(s => s.margin <= 0).length}</div>
                  <div className="text-green-600">Battus</div>
                </div>
                <div className="p-2 bg-amber-50 rounded">
                  <div className="font-bold text-amber-700">
                    {competitiveAnalysis.knownWithMargin.filter(s => Math.abs(s.margin) < 0.5).length}
                  </div>
                  <div className="text-amber-600">Marge &lt; 0.5 pts</div>
                </div>
              </div>
            </div>
          )}

          {/* BLOC 12 : Sensibilite par matiere */}
          {sensitivityData && (
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-2">Sensibilite : impact de +1 point par matiere</h3>
              <p className="text-sm text-gray-600 mb-4">
                Si vous gagnez +1 point dans une matiere au S2, quel est l'impact sur votre moyenne ponderee
                et votre moyenne annuelle ? Permet de savoir ou concentrer vos efforts.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-3 py-2 text-left">Matiere</th>
                      <th className="px-3 py-2 text-center">Coef</th>
                      <th className="px-3 py-2 text-right">Note actuelle</th>
                      <th className="px-3 py-2 text-right">+1 pt → Ponderee S2</th>
                      <th className="px-3 py-2 text-right">+1 pt → Annuelle</th>
                      <th className="px-3 py-2 text-center">Efficacite</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {sensitivityData.map((s, i) => {
                      const maxEff = sensitivityData[0].efficiency;
                      const barWidth = Math.round(s.efficiency / maxEff * 100);
                      return (
                        <tr key={s.name} className={i === 0 ? 'bg-green-50' : ''}>
                          <td className="px-3 py-2 font-medium">
                            {s.name}
                            <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${
                              s.domain === 'majeure' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'
                            }`}>
                              {s.domain === 'majeure' ? '80%' : '20%'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center font-mono">{s.coef}/{s.totalCoef}</td>
                          <td className="px-3 py-2 text-right font-mono">
                            {s.current !== null && s.current !== undefined ? s.current.toFixed(2) : '-'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">+{s.deltaWeighted.toFixed(4)}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">+{s.deltaAnnual.toFixed(4)}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-200 rounded-full h-2">
                                <div
                                  className={`h-2 rounded-full ${i === 0 ? 'bg-green-500' : 'bg-blue-400'}`}
                                  style={{ width: `${barWidth}%` }}
                                ></div>
                              </div>
                              <span className="text-xs font-mono w-8 text-right">{barWidth}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 p-3 bg-blue-50 rounded-lg text-sm text-blue-900">
                <strong>Conclusion :</strong> +1 point en <strong>{sensitivityData[0]?.name}</strong> a{' '}
                {Math.round(sensitivityData[0]?.efficiency / sensitivityData[sensitivityData.length - 1]?.efficiency)}x plus
                d'impact que +1 point en <strong>{sensitivityData[sensitivityData.length - 1]?.name}</strong>.
                {sensitivityData[0]?.domain === 'majeure' && (
                  <span> La majeure (80% du poids) domine largement la sante (20%).</span>
                )}
              </div>
            </div>
          )}

          {/* BLOC 13 : Profil individuel */}
          {studentProfile && (
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-2">Profil individuel — {selectedStudent}</h3>
              <p className="text-sm text-gray-600 mb-4">
                Detail de vos notes par matiere, point fort et point faible identifies.
              </p>

              <div className="grid md:grid-cols-2 gap-4 mb-4">
                <div>
                  <h4 className="font-semibold text-gray-700 mb-2">Notes par matiere</h4>
                  <div className="space-y-2">
                    {studentProfile.subjects.map(s => {
                      const pct = Math.max(0, Math.min(100, s.score / 20 * 100));
                      const color = s.score >= 14 ? '#22c55e' : s.score >= 10 ? '#3b82f6' : s.score >= 8 ? '#f59e0b' : '#ef4444';
                      return (
                        <div key={s.name} className="flex items-center gap-2">
                          <span className="text-xs w-32 truncate" title={s.name}>{s.name}</span>
                          <div className="flex-1 bg-gray-200 rounded-full h-3">
                            <div className="h-3 rounded-full" style={{ width: `${pct}%`, backgroundColor: color }}></div>
                          </div>
                          <span className="text-xs font-bold w-12 text-right">{s.score.toFixed(1)}</span>
                          {s.coef && <span className="text-xs text-gray-400 w-8">x{s.coef}</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-3 bg-green-50 rounded-lg">
                    <div className="text-sm font-semibold text-green-800">Point fort</div>
                    <div className="text-lg font-bold text-green-700">{studentProfile.strongest.name}</div>
                    <div className="text-sm text-green-600">{studentProfile.strongest.score.toFixed(2)}/20</div>
                  </div>
                  <div className="p-3 bg-red-50 rounded-lg">
                    <div className="text-sm font-semibold text-red-800">Point faible</div>
                    <div className="text-lg font-bold text-red-700">{studentProfile.weakest.name}</div>
                    <div className="text-sm text-red-600">{studentProfile.weakest.score.toFixed(2)}/20</div>
                    {sensitivityData && (() => {
                      const weakSubj = sensitivityData.find(s =>
                        s.name.toLowerCase().includes(studentProfile.weakest.name.toLowerCase().slice(0, 5)));
                      if (weakSubj) {
                        return (
                          <div className="text-xs text-red-500 mt-1">
                            +3 pts ici au S2 → +{(weakSubj.deltaAnnual * 3).toFixed(3)} pts sur la moyenne annuelle
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
              </div>

              {/* Anomalies detectees */}
              {studentProfile.anomalies.length > 0 && (
                <div className="p-3 bg-yellow-50 border border-yellow-300 rounded-lg">
                  <h4 className="font-semibold text-yellow-800 mb-1">Anomalies detectees dans les donnees</h4>
                  <div className="text-sm text-yellow-900">
                    {studentProfile.anomalies.map(a => (
                      <div key={a.numero}>
                        Etudiant {a.numero} ({a.filiere}) : {a.anomaly.join(', ')} — note &gt; 20/20
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ===== MODE REGRESSION (ancien) ===== */}
      {hypothesisMode === 'regression' && (
        <>
          <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4">
            <h3 className="font-bold text-red-800 mb-2">Hypothese forte</h3>
            <p className="text-sm text-red-700">
              Ce mode suppose une correlation forte entre sante et majeure
              (regression lineaire). Correlation observee : <strong>{hypothesisValidation.correlation.toFixed(3)}</strong>
              {hypothesisValidation.correlation <= 0.5 && ' (faible)'}.
              Le mode "Monte Carlo" est plus realiste.
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Validation de l'hypothese (LAS Humanite)</h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="text-3xl font-bold text-blue-700">{hypothesisValidation.correlation.toFixed(3)}</div>
                  <div className="text-sm text-blue-600">Correlation Sante - Majeure</div>
                </div>
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="text-3xl font-bold text-green-700">+{hypothesisValidation.meanDiffAvecMoyenne.toFixed(2)}</div>
                  <div className="text-sm text-green-600">Ecart moyen (Maj - Sante)</div>
                </div>
                <div className="p-3 bg-gray-100 rounded-lg text-sm">
                  <strong>Regression :</strong> Maj = {hypothesisValidation.regressionA.toFixed(2)} x Sante + {hypothesisValidation.regressionB.toFixed(2)}
                </div>
              </div>
              <div>
                <h4 className="font-semibold text-gray-700 mb-2">Sante vs Majeure</h4>
                <ResponsiveContainer width="100%" height={250}>
                  <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" dataKey="sante" name="Sante" domain={[0, 20]} />
                    <YAxis type="number" dataKey="majeure" name="Majeure" domain={[0, 20]} />
                    <Tooltip formatter={(v) => v.toFixed(2)} />
                    <ReferenceLine y={10} stroke="#888" strokeDasharray="3 3" />
                    <ReferenceLine x={10} stroke="#888" strokeDasharray="3 3" />
                    <ReferenceLine
                      segment={[
                        { x: 0, y: hypothesisValidation.regressionB },
                        { x: 20, y: hypothesisValidation.regressionA * 20 + hypothesisValidation.regressionB }
                      ]}
                      stroke="#ef4444" strokeWidth={2}
                    />
                    <Scatter data={hypothesisValidation.differences}>
                      {hypothesisValidation.differences.map((entry, index) => (
                        <Cell key={index} fill={entry.sante >= 10 ? '#22c55e' : '#ef4444'} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
              <div className="text-3xl font-bold text-green-700">{regressionStats.grandsAdmisPredits.length}</div>
              <div className="text-sm text-green-600">Grands admis predits</div>
            </div>
            <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4">
              <div className="text-3xl font-bold text-amber-700">{regressionStats.selectedData?.rangPredit || '-'}</div>
              <div className="text-sm text-amber-600">Rang predit</div>
            </div>
            <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4">
              <div className="text-3xl font-bold text-purple-700">{regressionStats.studentsDevant.length}</div>
              <div className="text-sm text-purple-600">Etudiants devant</div>
            </div>
          </div>

          {regressionStats.selectedData && (
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">Top 20 devant {selectedStudent}</h3>
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="px-2 py-1 text-left">Rang</th>
                      <th className="px-2 py-1 text-left">N</th>
                      <th className="px-2 py-1 text-right">Sante</th>
                      <th className="px-2 py-1 text-right">Maj. predite</th>
                      <th className="px-2 py-1 text-right">Finale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {regressionStats.studentsDevant.slice(0, 20).map((s) => (
                      <tr key={s.numero} className={s.isLAS ? 'bg-orange-50' : ''}>
                        <td className="px-2 py-1 font-bold">{s.rangPredit}</td>
                        <td className="px-2 py-1 font-mono">{s.numero.slice(-4)}</td>
                        <td className="px-2 py-1 text-right">{s.moyenneSante.toFixed(1)}</td>
                        <td className="px-2 py-1 text-right">{s.majeurePredite.toFixed(1)}</td>
                        <td className={`px-2 py-1 text-right font-semibold ${s.moyenneFinalePredite >= seuilGrandAdmis ? 'text-green-600' : ''}`}>
                          {s.moyenneFinalePredite.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Methodologie */}
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl p-6 border border-amber-200">
        <h3 className="text-lg font-bold text-amber-800 mb-3">
          {hypothesisMode === 'competitive' ? 'Methodologie Monte Carlo' : 'Limites'}
        </h3>
        <div className="space-y-3 text-sm text-amber-900">
          {hypothesisMode === 'competitive' && competitiveAnalysis ? (
            <>
              <p>
                <strong>Simulation Monte Carlo ({N_SIM.toLocaleString()} iterations) :</strong> Pour chaque concurrent inconnu,
                on pioche au hasard une <strong>majeure reelle</strong> parmi les {competitiveAnalysis.nRef} majeures
                observees chez les LAS (bootstrap). Sa moyenne ponderee = 0.8 x majeure piochee + 0.2 x sa sante reelle.
                On regarde s'il bat l'utilisateur.
              </p>
              <p>
                <strong>Majeure independante de la sante :</strong> On ne suppose PAS de lien entre la sante
                d'un etudiant et sa note de majeure (pas de regression, pas d'ecart). Les non-LAS sont dans d'autres
                filieres — leur performance en majeure n'a rien a voir avec leur sante.
                La majeure piochee ne depasse jamais {competitiveAnalysis.maxMaj.toFixed(2)} (max observe chez les LAS).
                Majeure moyenne des LAS : {competitiveAnalysis.meanMaj.toFixed(2)}.
              </p>
              <p>
                <strong>Le role de la sante :</strong> Meme si la majeure piochee est la meme pour tous,
                un concurrent avec une haute sante a un bonus 0.2 x sante plus grand, donc plus de chances de vous battre.
                C'est l'<strong>effet de levier inverse</strong> : la sante compte pour 20% mais fait la difference
                quand les majeures sont proches.
              </p>
              <p>
                <strong>P(depasser) par etudiant :</strong> C'est la frequence de depassement observee
                sur les {N_SIM.toLocaleString()} tirages aleatoires. Ce n'est pas une formule fixe.
              </p>
              <p>
                <strong>Rang :</strong> Dans chaque simulation, on classe tous les 323 etudiants et on note votre rang.
                L'histogramme montre la distribution des rangs obtenus. L'intervalle de confiance a 90%
                [{competitiveAnalysis.mcP5Rank} - {competitiveAnalysis.mcP95Rank}] signifie que 90% des simulations
                donnent un rang dans cette plage.
              </p>
              <p>
                <strong>Grand admis :</strong> P(grand admis) = fraction des simulations ou vous etes
                au-dessus du seuil ET dans le top {MAX_GRANDS_ADMIS} parmi ceux au-dessus.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>Correlation :</strong> {hypothesisValidation.correlation.toFixed(3)} entre sante et majeure.
                {hypothesisValidation.correlation <= 0.5 && " Faible, predictions peu fiables."}
              </p>
              <p>
                La regression suppose que la relation LAS Humanite s'applique a toutes les filieres.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
