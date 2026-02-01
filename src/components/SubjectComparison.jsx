import { useMemo } from 'react';
import globalData from '../data/global_sante.json';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, ScatterChart, Scatter, Cell
} from 'recharts';

// --- Utility functions ---

function calcStats(values) {
  const filtered = values.filter(v => v !== null && v !== undefined);
  if (filtered.length === 0) return { mean: 0, median: 0, stdDev: 0, min: 0, max: 0, q1: 0, q3: 0, count: 0, aboveTen: 0 };
  const sorted = [...filtered].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const variance = sorted.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / n;
  const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];
  const q1 = sorted[Math.floor(n * 0.25)];
  const q3 = sorted[Math.floor(n * 0.75)];
  return {
    mean,
    median,
    stdDev: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[n - 1],
    q1,
    q3,
    count: n,
    aboveTen: filtered.filter(v => v >= 10).length,
  };
}

function buildDistribution(values, binSize = 2) {
  const filtered = values.filter(v => v !== null && v !== undefined);
  const bins = [];
  for (let start = 0; start < 20; start += binSize) {
    const end = start + binSize;
    bins.push({
      range: `${start}-${end}`,
      count: filtered.filter(v => v >= start && v < end).length,
    });
  }
  return bins;
}

function cohensD(group1, group2) {
  const n1 = group1.length;
  const n2 = group2.length;
  if (n1 === 0 || n2 === 0) return 0;
  const mean1 = group1.reduce((a, b) => a + b, 0) / n1;
  const mean2 = group2.reduce((a, b) => a + b, 0) / n2;
  const var1 = group1.reduce((acc, v) => acc + Math.pow(v - mean1, 2), 0) / n1;
  const var2 = group2.reduce((acc, v) => acc + Math.pow(v - mean2, 2), 0) / n2;
  const pooledSD = Math.sqrt(((n1 * var1) + (n2 * var2)) / (n1 + n2));
  if (pooledSD === 0) return 0;
  return (mean1 - mean2) / pooledSD;
}

function interpretCohensD(d) {
  const abs = Math.abs(d);
  if (abs < 0.2) return { label: 'Negligeable', color: 'text-gray-600', bg: 'bg-gray-100' };
  if (abs < 0.5) return { label: 'Petite', color: 'text-yellow-700', bg: 'bg-yellow-100' };
  if (abs < 0.8) return { label: 'Moyenne', color: 'text-orange-700', bg: 'bg-orange-100' };
  return { label: 'Grande', color: 'text-red-700', bg: 'bg-red-100' };
}

// Common Language Effect Size: P(random A > random B), with 0.5 for ties
function cles(group1, group2) {
  const n1 = group1.length;
  const n2 = group2.length;
  if (n1 === 0 || n2 === 0) return 0.5;
  let wins = 0;
  for (let i = 0; i < n1; i++) {
    for (let j = 0; j < n2; j++) {
      if (group1[i] > group2[j]) wins++;
      else if (group1[i] === group2[j]) wins += 0.5;
    }
  }
  return wins / (n1 * n2);
}

// Mann-Whitney U test (normal approximation for large n)
function mannWhitneyU(group1, group2) {
  const n1 = group1.length;
  const n2 = group2.length;
  if (n1 === 0 || n2 === 0) return { U: 0, z: 0, p: 1 };

  // Combine and rank
  const combined = [
    ...group1.map(v => ({ v, group: 1 })),
    ...group2.map(v => ({ v, group: 2 })),
  ].sort((a, b) => a.v - b.v);

  // Assign average ranks for ties
  const N = combined.length;
  const ranks = new Array(N);
  let i = 0;
  while (i < N) {
    let j = i;
    while (j < N && combined[j].v === combined[i].v) j++;
    const avgRank = (i + 1 + j) / 2; // 1-based average
    for (let k = i; k < j; k++) ranks[k] = avgRank;
    i = j;
  }

  // Sum ranks of group 1
  let R1 = 0;
  for (let k = 0; k < N; k++) {
    if (combined[k].group === 1) R1 += ranks[k];
  }

  const U1 = R1 - (n1 * (n1 + 1)) / 2;
  const U2 = n1 * n2 - U1;
  const U = Math.min(U1, U2);

  // Normal approximation
  const mu = (n1 * n2) / 2;
  const sigma = Math.sqrt((n1 * n2 * (n1 + n2 + 1)) / 12);
  const z = sigma > 0 ? (U1 - mu) / sigma : 0;

  // Two-tailed p-value approximation (using error function)
  const absZ = Math.abs(z);
  const p = 2 * (1 - normalCDF(absZ));

  return { U, z, p, U1, U2 };
}

// Standard normal CDF approximation (Abramowitz & Stegun)
function normalCDF(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

// Distribution overlap: build normalized histograms, sum min of each bin
function distributionOverlap(group1, group2, binSize = 1) {
  if (group1.length === 0 || group2.length === 0) return 0;
  const bins = [];
  for (let start = 0; start < 20; start += binSize) {
    const p1 = group1.filter(v => v >= start && v < start + binSize).length / group1.length;
    const p2 = group2.filter(v => v >= start && v < start + binSize).length / group2.length;
    bins.push(Math.min(p1, p2));
  }
  return bins.reduce((a, b) => a + b, 0);
}

// Full comparison: combines all metrics into one object
function fullComparison(group1, group2, statsA, statsB) {
  const d = cohensD(group1, group2);
  const dInterp = interpretCohensD(d);
  const clsVal = cles(group1, group2);
  const mwu = mannWhitneyU(group1, group2);
  const overlap = distributionOverlap(group1, group2);
  const medianDiff = statsA.median - statsB.median;
  const passRateA = statsA.count > 0 ? statsA.aboveTen / statsA.count : 0;
  const passRateB = statsB.count > 0 ? statsB.aboveTen / statsB.count : 0;
  const passRateDiff = passRateA - passRateB;

  // Global verdict based on multiple criteria convergence
  let convergence = 0; // count how many metrics agree on a difference
  if (Math.abs(d) >= 0.2) convergence++;
  if (Math.abs(clsVal - 0.5) >= 0.06) convergence++;
  if (mwu.p < 0.05) convergence++;
  if (Math.abs(medianDiff) >= 0.5) convergence++;
  if (Math.abs(passRateDiff) >= 0.05) convergence++;

  let verdict, verdictColor, verdictBg;
  if (convergence <= 1) {
    verdict = 'Pas de difference significative';
    verdictColor = 'text-green-700';
    verdictBg = 'bg-green-50 border-green-200';
  } else if (convergence <= 2) {
    verdict = 'Legere difference';
    verdictColor = 'text-yellow-700';
    verdictBg = 'bg-yellow-50 border-yellow-200';
  } else if (convergence <= 3) {
    verdict = 'Difference confirmee';
    verdictColor = 'text-orange-700';
    verdictBg = 'bg-orange-50 border-orange-200';
  } else {
    verdict = 'Difference nette sur tous les criteres';
    verdictColor = 'text-red-700';
    verdictBg = 'bg-red-50 border-red-200';
  }

  // Who is higher?
  const higher = statsA.mean >= statsB.mean ? 'A' : 'B';

  return {
    d, dInterp,
    cles: clsVal,
    mwu,
    overlap,
    medianDiff,
    passRateA, passRateB, passRateDiff,
    convergence,
    verdict, verdictColor, verdictBg,
    higher,
  };
}

// --- Stat comparison table component ---
function StatsTable({ statsA, statsB, labelA, labelB, colorA = 'text-blue-600', colorB = 'text-violet-600' }) {
  const rows = [
    { label: 'N (valides)', a: statsA.count, b: statsB.count, fmt: v => v },
    { label: 'Moyenne', a: statsA.mean, b: statsB.mean, fmt: v => v.toFixed(2) },
    { label: 'Mediane', a: statsA.median, b: statsB.median, fmt: v => v.toFixed(2) },
    { label: 'Ecart-type', a: statsA.stdDev, b: statsB.stdDev, fmt: v => v.toFixed(2) },
    { label: 'Min - Max', a: `${statsA.min.toFixed(1)} - ${statsA.max.toFixed(1)}`, b: `${statsB.min.toFixed(1)} - ${statsB.max.toFixed(1)}`, fmt: v => v },
    { label: 'Taux >= 10', a: `${statsA.aboveTen}/${statsA.count} (${statsA.count > 0 ? Math.round(statsA.aboveTen / statsA.count * 100) : 0}%)`, b: `${statsB.aboveTen}/${statsB.count} (${statsB.count > 0 ? Math.round(statsB.aboveTen / statsB.count * 100) : 0}%)`, fmt: v => v },
  ];

  return (
    <table className="w-full text-sm">
      <thead className="bg-gray-100">
        <tr>
          <th className="px-3 py-2 text-left">Statistique</th>
          <th className={`px-3 py-2 text-right ${colorA}`}>{labelA}</th>
          <th className={`px-3 py-2 text-right ${colorB}`}>{labelB}</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {rows.map((row, i) => (
          <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
            <td className="px-3 py-2 font-medium text-gray-700">{row.label}</td>
            <td className={`px-3 py-2 text-right font-semibold ${colorA}`}>{typeof row.a === 'number' ? row.fmt(row.a) : row.a}</td>
            <td className={`px-3 py-2 text-right font-semibold ${colorB}`}>{typeof row.b === 'number' ? row.fmt(row.b) : row.b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// --- Comprehensive comparison dashboard ---
function ComparisonDashboard({ comp, labelA, labelB }) {
  const higherLabel = comp.higher === 'A' ? labelA : labelB;
  const pStr = comp.mwu.p < 0.001 ? '< 0.001' : comp.mwu.p < 0.01 ? '< 0.01' : comp.mwu.p.toFixed(3);

  return (
    <div className="space-y-3">
      {/* Verdict global */}
      <div className={`p-4 rounded-lg border-2 ${comp.verdictBg}`}>
        <div className="flex items-center gap-3 mb-2">
          <div className={`text-lg font-bold ${comp.verdictColor}`}>{comp.verdict}</div>
          <span className="text-xs text-gray-500 bg-white/60 px-2 py-0.5 rounded-full">{comp.convergence}/5 criteres convergent</span>
        </div>
        <p className="text-sm text-gray-700">
          {comp.convergence >= 2
            ? `${higherLabel} a des resultats superieurs selon la majorite des indicateurs.`
            : `Les deux groupes sont comparables — aucun indicateur ne montre de difference claire.`}
        </p>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {/* Cohen's d */}
        <div className={`p-3 rounded-lg text-center ${comp.dInterp.bg}`}>
          <div className="text-xs text-gray-500 mb-1">Cohen's d</div>
          <div className="text-xl font-bold text-gray-800">{comp.d.toFixed(2)}</div>
          <div className={`text-xs font-semibold ${comp.dInterp.color}`}>{comp.dInterp.label}</div>
          <div className="text-xs text-gray-400 mt-1">Ecart des moyennes / ecart-type</div>
        </div>

        {/* CLES */}
        <div className={`p-3 rounded-lg text-center ${Math.abs(comp.cles - 0.5) >= 0.06 ? 'bg-amber-100' : 'bg-gray-100'}`}>
          <div className="text-xs text-gray-500 mb-1">CLES</div>
          <div className="text-xl font-bold text-gray-800">{(comp.cles * 100).toFixed(1)}%</div>
          <div className="text-xs text-gray-600">P({labelA} {'>'} {labelB})</div>
          <div className="text-xs text-gray-400 mt-1">Toutes les paires comparees</div>
        </div>

        {/* Mann-Whitney p-value */}
        <div className={`p-3 rounded-lg text-center ${comp.mwu.p < 0.05 ? 'bg-red-100' : 'bg-gray-100'}`}>
          <div className="text-xs text-gray-500 mb-1">Mann-Whitney U</div>
          <div className="text-xl font-bold text-gray-800">p = {pStr}</div>
          <div className={`text-xs font-semibold ${comp.mwu.p < 0.05 ? 'text-red-600' : 'text-green-600'}`}>
            {comp.mwu.p < 0.05 ? 'Significatif' : 'Non significatif'}
          </div>
          <div className="text-xs text-gray-400 mt-1">Test non-parametrique (rangs)</div>
        </div>

        {/* Overlap */}
        <div className={`p-3 rounded-lg text-center ${comp.overlap < 0.7 ? 'bg-orange-100' : 'bg-gray-100'}`}>
          <div className="text-xs text-gray-500 mb-1">Chevauchement</div>
          <div className="text-xl font-bold text-gray-800">{(comp.overlap * 100).toFixed(0)}%</div>
          <div className="text-xs text-gray-600">{comp.overlap >= 0.85 ? 'Quasi identiques' : comp.overlap >= 0.7 ? 'Largement superposes' : 'Distributions distinctes'}</div>
          <div className="text-xs text-gray-400 mt-1">Recouvrement des distributions</div>
        </div>

        {/* Median + Pass rate */}
        <div className="p-3 rounded-lg text-center bg-gray-100">
          <div className="text-xs text-gray-500 mb-1">Medianes</div>
          <div className="text-xl font-bold text-gray-800">{comp.medianDiff >= 0 ? '+' : ''}{comp.medianDiff.toFixed(2)}</div>
          <div className="text-xs text-gray-600">Taux {'>'}=10 : {(comp.passRateDiff * 100).toFixed(0)} pts</div>
          <div className="text-xs text-gray-400 mt-1">Robuste aux valeurs extremes</div>
        </div>
      </div>
    </div>
  );
}

export default function SubjectComparison() {
  const analysis = useMemo(() => {
    const mmoa = globalData.filter(s => s.filiere === 'MMOA');
    const mmob = globalData.filter(s => s.filiere === 'MMOB');

    // Extract non-null values per subject per filiere
    const bioCell = mmoa.map(s => s.biologie_cellulaire).filter(v => v !== null && v !== undefined);
    const santePub = mmob.map(s => s.sante_publique).filter(v => v !== null && v !== undefined);
    const anatMMOA = mmoa.map(s => s.anatomie_humaine).filter(v => v !== null && v !== undefined);
    const anatMMOB = mmob.map(s => s.anatomie_humaine).filter(v => v !== null && v !== undefined);
    const psychoMMOA = mmoa.map(s => s.psychologie).filter(v => v !== null && v !== undefined);
    const psychoMMOB = mmob.map(s => s.psychologie).filter(v => v !== null && v !== undefined);

    // Stats
    const bioCellStats = calcStats(bioCell);
    const santePubStats = calcStats(santePub);
    const anatMMOAStats = calcStats(anatMMOA);
    const anatMMOBStats = calcStats(anatMMOB);
    const psychoMMOAStats = calcStats(psychoMMOA);
    const psychoMMOBStats = calcStats(psychoMMOB);

    // Cohen's d
    const dBioVsSante = cohensD(bioCell, santePub);
    const dAnat = cohensD(anatMMOA, anatMMOB);
    const dPsycho = cohensD(psychoMMOA, psychoMMOB);

    // Full multi-criteria comparisons
    const compBioVsSante = fullComparison(bioCell, santePub, bioCellStats, santePubStats);
    const compAnat = fullComparison(anatMMOA, anatMMOB, anatMMOAStats, anatMMOBStats);
    const compPsycho = fullComparison(psychoMMOA, psychoMMOB, psychoMMOAStats, psychoMMOBStats);

    // Distributions for histograms
    const bioCellDist = buildDistribution(bioCell);
    const santePubDist = buildDistribution(santePub);
    const anatMMOADist = buildDistribution(anatMMOA);
    const anatMMOBDist = buildDistribution(anatMMOB);
    const psychoMMOADist = buildDistribution(psychoMMOA);
    const psychoMMOBDist = buildDistribution(psychoMMOB);

    // Merged distributions
    const thirdSubjectDist = bioCellDist.map((bin, i) => ({
      range: bin.range,
      'Bio. Cell. (MMOA)': bin.count,
      'Sante Pub. (MMOB)': santePubDist[i].count,
    }));

    const anatDist = anatMMOADist.map((bin, i) => ({
      range: bin.range,
      'MMOA': bin.count,
      'MMOB': anatMMOBDist[i].count,
    }));

    const psychoDist = psychoMMOADist.map((bin, i) => ({
      range: bin.range,
      'MMOA': bin.count,
      'MMOB': psychoMMOBDist[i].count,
    }));

    // Area chart data for anatomy (smooth curves)
    const anatAreaData = [];
    for (let note = 0; note <= 20; note += 0.5) {
      anatAreaData.push({
        note,
        MMOA: anatMMOA.filter(v => v >= note && v < note + 0.5).length,
        MMOB: anatMMOB.filter(v => v >= note && v < note + 0.5).length,
      });
    }

    // Radar chart data (normalized means per subject)
    const radarData = [
      {
        subject: 'Psychologie',
        MMOA: psychoMMOAStats.mean,
        MMOB: psychoMMOBStats.mean,
      },
      {
        subject: 'Anatomie',
        MMOA: anatMMOAStats.mean,
        MMOB: anatMMOBStats.mean,
      },
      {
        subject: '3eme matiere',
        MMOA: bioCellStats.mean,
        MMOB: santePubStats.mean,
      },
    ];

    // Impact table: decompose the gap by subject x coefficient
    const subjects = [
      { name: 'Psychologie', coef: 1, moyMMOA: psychoMMOAStats.mean, moyMMOB: psychoMMOBStats.mean },
      { name: 'Anatomie Humaine', coef: 2.5, moyMMOA: anatMMOAStats.mean, moyMMOB: anatMMOBStats.mean },
      { name: '3eme matiere', coef: 2.5, moyMMOA: bioCellStats.mean, moyMMOB: santePubStats.mean },
    ];
    const totalCoef = 6;
    const impactTable = subjects.map(s => ({
      ...s,
      poids: s.coef / totalCoef,
      ecartBrut: s.moyMMOA - s.moyMMOB,
      ecartPondere: ((s.moyMMOA - s.moyMMOB) * s.coef) / totalCoef,
    }));
    const totalEcartPondere = impactTable.reduce((sum, r) => sum + r.ecartPondere, 0);

    // Scatter: Psycho vs Anatomie, all students
    const scatterData = globalData
      .filter(s => s.psychologie !== null && s.anatomie_humaine !== null)
      .map(s => ({
        psycho: s.psychologie,
        anat: s.anatomie_humaine,
        filiere: s.filiere,
        numero: s.numero,
      }));

    return {
      mmoa, mmob,
      bioCellStats, santePubStats,
      anatMMOAStats, anatMMOBStats,
      psychoMMOAStats, psychoMMOBStats,
      dBioVsSante, dAnat, dPsycho,
      compBioVsSante, compAnat, compPsycho,
      thirdSubjectDist, anatDist, psychoDist, anatAreaData,
      radarData, impactTable, totalEcartPondere,
      scatterData,
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Section A — Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-violet-600 rounded-xl p-6 text-white">
        <h2 className="text-2xl font-bold mb-2">Comparaison des matieres entre filieres</h2>
        <p className="opacity-90">
          Analyse matiere par matiere des {globalData.length} etudiants : {analysis.mmoa.length} MMOA vs {analysis.mmob.length} MMOB.
          Biologie Cellulaire (MMOA) vs Sante Publique (MMOB), et comparaison directe d'Anatomie et Psychologie entre filieres.
        </p>
      </div>

      {/* Section B — Bio Cell vs Sante Pub */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-1">3eme matiere : Biologie Cellulaire (MMOA) vs Sante Publique (MMOB)</h3>
        <p className="text-sm text-gray-500 mb-4">Coefficient 2.5 — C'est la seule matiere qui differe entre les deux filieres</p>

        <div className="grid lg:grid-cols-2 gap-6">
          <StatsTable
            statsA={analysis.bioCellStats}
            statsB={analysis.santePubStats}
            labelA="Bio. Cell. (MMOA)"
            labelB="Sante Pub. (MMOB)"
          />

          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={analysis.thirdSubjectDist}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="range" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="Bio. Cell. (MMOA)" fill="#3b82f6" />
              <Bar dataKey="Sante Pub. (MMOB)" fill="#8b5cf6" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4">
          <ComparisonDashboard comp={analysis.compBioVsSante} labelA="Bio. Cell." labelB="Sante Pub." />
        </div>
      </div>

      {/* Section C — Anatomie Humaine MMOA vs MMOB */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-1">Anatomie Humaine : MMOA vs MMOB</h3>
        <p className="text-sm text-gray-500 mb-4">Meme examen pour les deux filieres — coefficient 2.5 — comparaison directe</p>

        <div className="grid lg:grid-cols-2 gap-6">
          <StatsTable
            statsA={analysis.anatMMOAStats}
            statsB={analysis.anatMMOBStats}
            labelA="MMOA"
            labelB="MMOB"
          />

          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={analysis.anatAreaData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="note" tick={{ fontSize: 10 }} label={{ value: 'Note', position: 'insideBottom', offset: -5 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip labelFormatter={v => `${v}/20`} />
              <Legend />
              <Area type="monotone" dataKey="MMOA" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
              <Area type="monotone" dataKey="MMOB" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4">
          <ComparisonDashboard comp={analysis.compAnat} labelA="MMOA" labelB="MMOB" />
        </div>
      </div>

      {/* Section D — Psychologie MMOA vs MMOB */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-1">Psychologie Medicale : MMOA vs MMOB</h3>
        <p className="text-sm text-gray-500 mb-4">Meme examen pour les deux filieres — coefficient 1 (le plus faible)</p>

        <div className="grid lg:grid-cols-2 gap-6">
          <StatsTable
            statsA={analysis.psychoMMOAStats}
            statsB={analysis.psychoMMOBStats}
            labelA="MMOA"
            labelB="MMOB"
          />

          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={analysis.psychoDist}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="range" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="MMOA" fill="#3b82f6" />
              <Bar dataKey="MMOB" fill="#8b5cf6" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 space-y-3">
          <ComparisonDashboard comp={analysis.compPsycho} labelA="MMOA" labelB="MMOB" />
          <div className="p-3 bg-violet-50 rounded-lg text-sm text-violet-800 border border-violet-200">
            <strong>Impact reel :</strong> Avec un coefficient de 1 (poids 1/6 = {(1/6*100).toFixed(1)}%),
            un ecart de {Math.abs(analysis.psychoMMOAStats.mean - analysis.psychoMMOBStats.mean).toFixed(2)} pts en psychologie
            ne pese que <strong>{(Math.abs(analysis.psychoMMOAStats.mean - analysis.psychoMMOBStats.mean) / 6).toFixed(2)}</strong> pts
            sur la moyenne sante finale. En anatomie (coef 2.5) le meme ecart peserait <strong>{(Math.abs(analysis.psychoMMOAStats.mean - analysis.psychoMMOBStats.mean) * 2.5 / 6).toFixed(2)}</strong> pts.
          </div>
        </div>
      </div>

      {/* Section E — Analyses avancees */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Aller plus loin</h3>

        {/* E1 — Radar Chart */}
        <div className="mb-8">
          <h4 className="font-semibold text-gray-700 mb-2">Profil moyen par filiere (RadarChart)</h4>
          <p className="text-sm text-gray-500 mb-3">Moyenne par matiere pour MMOA (bleu) et MMOB (violet) sur 3 axes</p>
          <div className="flex justify-center">
            <ResponsiveContainer width="100%" height={350}>
              <RadarChart data={analysis.radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 12 }} />
                <PolarRadiusAxis angle={90} domain={[0, 20]} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => v.toFixed(2)} />
                <Legend />
                <Radar name="MMOA" dataKey="MMOA" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                <Radar name="MMOB" dataKey="MMOB" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.3} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* E2 — Impact table */}
        <div className="mb-8">
          <h4 className="font-semibold text-gray-700 mb-2">Decomposition de l'ecart MMOA - MMOB par matiere</h4>
          <p className="text-sm text-gray-500 mb-3">Ponderation par coefficient pour comprendre d'ou vient la difference de moyenne sante finale</p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2 text-left">Matiere</th>
                  <th className="px-3 py-2 text-right">Coef</th>
                  <th className="px-3 py-2 text-right">Poids (coef/6)</th>
                  <th className="px-3 py-2 text-right text-blue-600">Moy MMOA</th>
                  <th className="px-3 py-2 text-right text-violet-600">Moy MMOB</th>
                  <th className="px-3 py-2 text-right">Ecart brut</th>
                  <th className="px-3 py-2 text-right">Ecart pondere</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {analysis.impactTable.map((row, i) => (
                  <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-3 py-2 font-medium">{row.name}</td>
                    <td className="px-3 py-2 text-right text-gray-500">{row.coef}</td>
                    <td className="px-3 py-2 text-right text-gray-500">{(row.poids * 100).toFixed(1)}%</td>
                    <td className="px-3 py-2 text-right text-blue-600 font-semibold">{row.moyMMOA.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right text-violet-600 font-semibold">{row.moyMMOB.toFixed(2)}</td>
                    <td className={`px-3 py-2 text-right font-semibold ${row.ecartBrut >= 0 ? 'text-blue-600' : 'text-violet-600'}`}>
                      {row.ecartBrut >= 0 ? '+' : ''}{row.ecartBrut.toFixed(2)}
                    </td>
                    <td className={`px-3 py-2 text-right font-bold ${row.ecartPondere >= 0 ? 'text-blue-700' : 'text-violet-700'}`}>
                      {row.ecartPondere >= 0 ? '+' : ''}{row.ecartPondere.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-200 font-bold">
                <tr>
                  <td className="px-3 py-2" colSpan={6}>Total (ecart sur la moyenne sante finale)</td>
                  <td className={`px-3 py-2 text-right ${analysis.totalEcartPondere >= 0 ? 'text-blue-700' : 'text-violet-700'}`}>
                    {analysis.totalEcartPondere >= 0 ? '+' : ''}{analysis.totalEcartPondere.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* E3 — Scatter Psycho vs Anatomie */}
        <div>
          <h4 className="font-semibold text-gray-700 mb-2">Psychologie vs Anatomie : tous les etudiants</h4>
          <p className="text-sm text-gray-500 mb-3">Chaque point = un etudiant. Montre la correlation entre les deux matieres communes.</p>

          <ResponsiveContainer width="100%" height={350}>
            <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="psycho"
                name="Psychologie"
                domain={[0, 20]}
                label={{ value: 'Psychologie', position: 'insideBottom', offset: -5 }}
                tick={{ fontSize: 10 }}
              />
              <YAxis
                type="number"
                dataKey="anat"
                name="Anatomie"
                domain={[0, 20]}
                label={{ value: 'Anatomie', angle: -90, position: 'insideLeft' }}
                tick={{ fontSize: 10 }}
              />
              <Tooltip
                formatter={(value) => value.toFixed(2)}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="bg-white border rounded-lg shadow-lg p-2 text-xs">
                      <div className="font-bold">{d.numero} ({d.filiere})</div>
                      <div>Psycho: {d.psycho.toFixed(2)}</div>
                      <div>Anat: {d.anat.toFixed(2)}</div>
                    </div>
                  );
                }}
              />
              <Legend />
              <Scatter name="MMOA" data={analysis.scatterData.filter(s => s.filiere === 'MMOA')} fill="#3b82f6" fillOpacity={0.6} />
              <Scatter name="MMOB" data={analysis.scatterData.filter(s => s.filiere === 'MMOB')} fill="#8b5cf6" fillOpacity={0.6} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section F — Conclusion */}
      <div className="bg-gradient-to-r from-blue-50 to-violet-50 rounded-xl p-6 border border-blue-200">
        <h3 className="text-lg font-bold text-gray-800 mb-3">Conclusion</h3>
        <div className="space-y-3 text-sm text-gray-800">
          <p>
            <strong>1. 3eme matiere :</strong> {analysis.compBioVsSante.verdict.toLowerCase()} ({analysis.compBioVsSante.convergence}/5 criteres).
            {' '}CLES = {(analysis.compBioVsSante.cles * 100).toFixed(0)}% (proba qu'un MMOA batte un MMOB),
            Mann-Whitney p = {analysis.compBioVsSante.mwu.p < 0.001 ? '< 0.001' : analysis.compBioVsSante.mwu.p.toFixed(3)},
            chevauchement = {(analysis.compBioVsSante.overlap * 100).toFixed(0)}%.
          </p>
          <p>
            <strong>2. Anatomie Humaine :</strong> Meme examen, {analysis.compAnat.verdict.toLowerCase()} ({analysis.compAnat.convergence}/5).
            Ecart medianes = {Math.abs(analysis.compAnat.medianDiff).toFixed(2)} pts,
            CLES = {(analysis.compAnat.cles * 100).toFixed(0)}%,
            p = {analysis.compAnat.mwu.p < 0.001 ? '< 0.001' : analysis.compAnat.mwu.p.toFixed(3)}.
          </p>
          <p>
            <strong>3. Psychologie :</strong> {analysis.compPsycho.verdict.toLowerCase()} ({analysis.compPsycho.convergence}/5).
            Meme si un ecart existe (d = {analysis.dPsycho.toFixed(2)}), avec un coef de 1/6 l'impact reel est limite
            a {Math.abs((analysis.psychoMMOAStats.mean - analysis.psychoMMOBStats.mean) / 6).toFixed(2)} pts sur la moyenne finale.
          </p>
          <p>
            <strong>4. Bilan global :</strong> L'ecart pondere total est
            de {analysis.totalEcartPondere >= 0 ? '+' : ''}{analysis.totalEcartPondere.toFixed(2)} pts
            sur la moyenne sante finale ({analysis.totalEcartPondere >= 0 ? 'avantage MMOA' : 'avantage MMOB'}).
            {Math.abs(analysis.totalEcartPondere) < 0.5
              ? ' Les deux filieres sont globalement equilibrees en sante.'
              : Math.abs(analysis.totalEcartPondere) < 1
                ? ' Un leger avantage existe mais reste modere.'
                : ' Un ecart notable qui peut influer sur le classement.'}
          </p>
        </div>
      </div>
    </div>
  );
}
