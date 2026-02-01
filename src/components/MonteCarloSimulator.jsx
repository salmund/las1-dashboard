import { useMemo, useState, useCallback } from 'react';
import globalData from '../data/global_sante.json';
import { getMajeureDistributionStats } from '../data/students';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, AreaChart, Area, LineChart, Line, Legend, ScatterChart, Scatter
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

// Générateur de nombres aléatoires normaux (Box-Muller)
function randomNormal(mean, std) {
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

// Clamp entre 0 et 20
function clamp(value) {
  return Math.max(0, Math.min(20, value));
}

// Contraintes réelles du concours LAS
const PLACES_TOTALES = 37; // 55 - 18 pharma (MMOA + MMOB uniquement)
const PLACES_MEDECINE = 28;
const PLACES_MAIEUTIQUE = 4;
const PLACES_ODONTOLOGIE = 5;
const MAX_GRANDS_ADMIS = 14; // Maximum de grands admis directs

export default function MonteCarloSimulator({ lasStudents }) {
  const [numSimulations, setNumSimulations] = useState(1000);
  const [seuilGrandAdmis, setSeuilGrandAdmis] = useState(15.5);
  const [selectedStudent, setSelectedStudent] = useState('22104148');
  const [varianceMode, setVarianceMode] = useState('observed'); // observed, high, low
  const [correlationMode, setCorrelationMode] = useState('independent'); // independent, weak, strong
  const [s2Scenario, setS2Scenario] = useState('maintien'); // maintien, progression, regression, mixed
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState(null);

  // Statistiques de distribution des majeures LAS
  const majeureStats = useMemo(() => {
    return getMajeureDistributionStats(lasStudents);
  }, [lasStudents]);

  // Statistiques de base des LAS (pour calibrer le modèle)
  const baseStats = useMemo(() => {
    const activeLAS = lasStudents.filter(s => s.moyenneSemestre > 0 && s.moyenneSante > 0);

    // Régression linéaire
    const n = activeLAS.length;
    const sumX = activeLAS.reduce((acc, s) => acc + s.moyenneSante, 0);
    const sumY = activeLAS.reduce((acc, s) => acc + s.moyenneMajeure, 0);
    const sumXY = activeLAS.reduce((acc, s) => acc + s.moyenneSante * s.moyenneMajeure, 0);
    const sumX2 = activeLAS.reduce((acc, s) => acc + s.moyenneSante ** 2, 0);

    const a = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX ** 2);
    const b = (sumY - a * sumX) / n;

    // Écart-type des résidus
    const residuals = activeLAS.map(s => s.moyenneMajeure - (a * s.moyenneSante + b));
    const meanResidual = residuals.reduce((acc, r) => acc + r, 0) / n;
    const stdResidual = Math.sqrt(residuals.reduce((acc, r) => acc + (r - meanResidual) ** 2, 0) / n);

    // Écart-type des différences (majeure - santé)
    const diffs = activeLAS.map(s => s.moyenneMajeure - s.moyenneSante);
    const meanDiff = diffs.reduce((a, b) => a + b, 0) / n;
    const stdDiff = Math.sqrt(diffs.reduce((acc, d) => acc + (d - meanDiff) ** 2, 0) / n);

    // Statistiques de progression typique (simulation S2)
    // On suppose que S2 peut varier de -2 à +2 points par rapport à S1
    const s2VariationStd = 1.5;

    return {
      regressionA: a,
      regressionB: b,
      stdResidual,
      meanDiff,
      stdDiff,
      s2VariationStd,
      activeLAS,
    };
  }, [lasStudents]);

  // Préparer les données des étudiants globaux
  const globalStudents = useMemo(() => {
    return globalData.map(s => {
      const moyenneSante = calculerMoyenneSante(s);
      const lasData = lasStudents.find(l => l.numero === s.numero);

      return {
        numero: s.numero,
        filiere: s.filiere,
        moyenneSanteS1: moyenneSante,
        isLAS: !!lasData,
        majeureReelleS1: lasData?.moyenneMajeure,
        moyenneFinaleReelleS1: lasData?.moyenneSemestre,
      };
    });
  }, [lasStudents]);

  // Fonction de simulation Monte-Carlo
  const runSimulation = useCallback(() => {
    setIsRunning(true);

    // Exécuter en asynchrone pour ne pas bloquer l'UI
    setTimeout(() => {
      const varianceMultiplier = varianceMode === 'high' ? 1.5 : varianceMode === 'low' ? 0.5 : 1;
      const effectiveStd = baseStats.stdResidual * varianceMultiplier;
      const majeureMean = majeureStats.mean;
      const majeureStd = majeureStats.std;

      // Résultats agrégés
      const grandsAdmisCount = [];
      const selectedRanks = [];
      const selectedFinals = [];
      const allStudentResults = {}; // Pour tracker chaque étudiant

      globalStudents.forEach(s => {
        allStudentResults[s.numero] = {
          grandAdmisCount: 0,
          admisOralCount: 0,
          top37Count: 0,
          ranks: [],
          finals: [],
        };
      });

      // Boucle Monte-Carlo
      for (let sim = 0; sim < numSimulations; sim++) {
        const simulatedStudents = globalStudents.map(s => {
          // S1: Majeure
          let majeureS1;
          if (s.isLAS && s.majeureReelleS1 !== undefined) {
            // On connaît la vraie majeure
            majeureS1 = s.majeureReelleS1;
          } else {
            // Échantillonner selon le mode de corrélation choisi
            switch (correlationMode) {
              case 'independent':
                // Majeure tirée de la distribution LAS, indépendamment de la santé
                majeureS1 = clamp(randomNormal(majeureMean, majeureStd));
                break;
              case 'weak':
                // Régression + bruit fort (sigma résiduel × 2)
                {
                  const predicted = baseStats.regressionA * s.moyenneSanteS1 + baseStats.regressionB;
                  majeureS1 = clamp(randomNormal(predicted, effectiveStd * 2));
                }
                break;
              case 'strong':
              default:
                // Régression + bruit observé (mode actuel)
                {
                  const predicted = baseStats.regressionA * s.moyenneSanteS1 + baseStats.regressionB;
                  majeureS1 = clamp(randomNormal(predicted, effectiveStd));
                }
                break;
            }
          }

          // S1: Moyenne finale
          const moyenneS1 = majeureS1 * 0.8 + s.moyenneSanteS1 * 0.2;

          // S2: Progression
          let majeureS2, santeS2;
          switch (s2Scenario) {
            case 'maintien':
              // S2 ~ S1 avec petite variation
              majeureS2 = clamp(randomNormal(majeureS1, 0.5));
              santeS2 = clamp(randomNormal(s.moyenneSanteS1, 0.5));
              break;
            case 'progression':
              // Tendance à progresser
              majeureS2 = clamp(randomNormal(majeureS1 + 0.5, 1));
              santeS2 = clamp(randomNormal(s.moyenneSanteS1 + 0.5, 1));
              break;
            case 'regression':
              // Tendance à régresser (effet "retour à la moyenne")
              const targetMajeure = (majeureS1 + 12) / 2; // Vers 12
              const targetSante = (s.moyenneSanteS1 + 12) / 2;
              majeureS2 = clamp(randomNormal(targetMajeure, 1.5));
              santeS2 = clamp(randomNormal(targetSante, 1.5));
              break;
            case 'mixed':
            default:
              // Grande variabilité
              majeureS2 = clamp(randomNormal(majeureS1, baseStats.s2VariationStd));
              santeS2 = clamp(randomNormal(s.moyenneSanteS1, baseStats.s2VariationStd));
              break;
          }

          const moyenneS2 = majeureS2 * 0.8 + santeS2 * 0.2;
          const moyenneAnnuelle = (moyenneS1 + moyenneS2) / 2;

          return {
            numero: s.numero,
            isLAS: s.isLAS,
            majeureS1,
            santeS1: s.moyenneSanteS1,
            moyenneS1,
            majeureS2,
            santeS2,
            moyenneS2,
            moyenneAnnuelle,
          };
        });

        // Trier par moyenne annuelle
        simulatedStudents.sort((a, b) => b.moyenneAnnuelle - a.moyenneAnnuelle);

        // Compter les étudiants au-dessus du seuil (potentiels grands admis)
        const auDessusSeuil = simulatedStudents.filter(s => s.moyenneAnnuelle >= seuilGrandAdmis).length;
        // Mais le nombre réel de grands admis est limité à 14
        const grandsAdmisReels = Math.min(auDessusSeuil, MAX_GRANDS_ADMIS);
        grandsAdmisCount.push(grandsAdmisReels);

        // Le seuil effectif de grand admis dans cette simulation
        // C'est la note du 14ème si plus de 14 au-dessus du seuil, sinon le seuil nominal
        const seuilEffectif = auDessusSeuil > MAX_GRANDS_ADMIS
          ? simulatedStudents[MAX_GRANDS_ADMIS - 1].moyenneAnnuelle
          : seuilGrandAdmis;

        // Enregistrer le rang de chaque étudiant
        simulatedStudents.forEach((s, idx) => {
          const rank = idx + 1;
          allStudentResults[s.numero].ranks.push(rank);
          allStudentResults[s.numero].finals.push(s.moyenneAnnuelle);

          // Grand admis = dans le top 14 ET au-dessus du seuil
          const isGrandAdmis = rank <= MAX_GRANDS_ADMIS && s.moyenneAnnuelle >= seuilGrandAdmis;
          if (isGrandAdmis) {
            allStudentResults[s.numero].grandAdmisCount++;
          }

          // Admis oral = rang 15-37 (les 23 places restantes)
          const isAdmisOral = rank > MAX_GRANDS_ADMIS && rank <= PLACES_TOTALES;
          if (isAdmisOral) {
            allStudentResults[s.numero].admisOralCount = (allStudentResults[s.numero].admisOralCount || 0) + 1;
          }

          // Top 37 = a une place (grand admis ou oral)
          if (rank <= PLACES_TOTALES) {
            allStudentResults[s.numero].top37Count = (allStudentResults[s.numero].top37Count || 0) + 1;
          }
        });

        // Pour l'étudiant sélectionné
        const selectedIdx = simulatedStudents.findIndex(s => s.numero === selectedStudent);
        if (selectedIdx >= 0) {
          const rank = selectedIdx + 1;
          selectedRanks.push(rank);
          selectedFinals.push(simulatedStudents[selectedIdx].moyenneAnnuelle);
        }
      }

      // Calculer les statistiques
      const mean = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
      const std = arr => {
        const m = mean(arr);
        return Math.sqrt(arr.reduce((acc, v) => acc + (v - m) ** 2, 0) / arr.length);
      };
      const percentile = (arr, p) => {
        const sorted = [...arr].sort((a, b) => a - b);
        const idx = Math.floor(sorted.length * p / 100);
        return sorted[idx];
      };

      // Distribution des grands admis
      const grandsAdmisDistribution = {};
      grandsAdmisCount.forEach(count => {
        grandsAdmisDistribution[count] = (grandsAdmisDistribution[count] || 0) + 1;
      });

      // Distribution pour graphique
      const grandsAdmisChartData = Object.entries(grandsAdmisDistribution)
        .map(([count, freq]) => ({ count: parseInt(count), frequency: freq }))
        .sort((a, b) => a.count - b.count);

      // Distribution des rangs de l'étudiant sélectionné
      const rankDistribution = {};
      selectedRanks.forEach(rank => {
        const bucket = Math.floor(rank / 10) * 10;
        rankDistribution[bucket] = (rankDistribution[bucket] || 0) + 1;
      });

      const rankChartData = Object.entries(rankDistribution)
        .map(([bucket, freq]) => ({
          range: `${bucket}-${parseInt(bucket) + 9}`,
          frequency: freq,
          bucket: parseInt(bucket)
        }))
        .sort((a, b) => a.bucket - b.bucket);

      // Top étudiants par probabilité de grand admis
      const studentProbabilities = Object.entries(allStudentResults)
        .map(([numero, data]) => ({
          numero,
          probGrandAdmis: (data.grandAdmisCount / numSimulations) * 100,
          probAdmisOral: ((data.admisOralCount || 0) / numSimulations) * 100,
          probTop37: ((data.top37Count || 0) / numSimulations) * 100,
          meanRank: mean(data.ranks),
          meanFinal: mean(data.finals),
          isLAS: globalStudents.find(s => s.numero === numero)?.isLAS,
        }))
        .sort((a, b) => b.probGrandAdmis - a.probGrandAdmis);

      // Calculer les probabilités pour l'étudiant sélectionné basées sur le rang
      const selectedStudentData = allStudentResults[selectedStudent];
      const probGrandAdmisSelected = selectedStudentData
        ? (selectedStudentData.grandAdmisCount / numSimulations) * 100
        : 0;
      const probAdmisOralSelected = selectedStudentData
        ? ((selectedStudentData.admisOralCount || 0) / numSimulations) * 100
        : 0;
      const probTop37Selected = selectedStudentData
        ? ((selectedStudentData.top37Count || 0) / numSimulations) * 100
        : 0;

      setResults({
        grandsAdmis: {
          mean: mean(grandsAdmisCount),
          std: std(grandsAdmisCount),
          min: Math.min(...grandsAdmisCount),
          max: Math.max(...grandsAdmisCount),
          p10: percentile(grandsAdmisCount, 10),
          p50: percentile(grandsAdmisCount, 50),
          p90: percentile(grandsAdmisCount, 90),
          distribution: grandsAdmisChartData,
        },
        selectedStudent: {
          meanRank: mean(selectedRanks),
          stdRank: std(selectedRanks),
          minRank: Math.min(...selectedRanks),
          maxRank: Math.max(...selectedRanks),
          p10Rank: percentile(selectedRanks, 10),
          p50Rank: percentile(selectedRanks, 50),
          p90Rank: percentile(selectedRanks, 90),
          meanFinal: mean(selectedFinals),
          stdFinal: std(selectedFinals),
          probGrandAdmis: probGrandAdmisSelected,
          probAdmisOral: probAdmisOralSelected,
          probTop37: probTop37Selected,
          rankDistribution: rankChartData,
        },
        topStudents: studentProbabilities.slice(0, 50),
        allStudentProbabilities: studentProbabilities,
        constraints: {
          maxGrandsAdmis: MAX_GRANDS_ADMIS,
          placesTotales: PLACES_TOTALES,
          placesMedecine: PLACES_MEDECINE,
          placesMaieutique: PLACES_MAIEUTIQUE,
          placesOdontologie: PLACES_ODONTOLOGIE,
        },
      });

      setIsRunning(false);
    }, 100);
  }, [numSimulations, seuilGrandAdmis, selectedStudent, varianceMode, correlationMode, s2Scenario, baseStats, majeureStats, globalStudents]);

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl p-6 text-white">
        <h2 className="text-2xl font-bold mb-2">Simulation Monte-Carlo</h2>
        <p className="opacity-90 mb-4">
          Exploration probabiliste des scénarios possibles pour estimer les chances de grand admis
        </p>
        <div className="bg-white/20 rounded-lg p-3 text-sm">
          <strong>Principe :</strong> On génère des milliers de scénarios aléatoires en tenant compte de l'incertitude
          sur les majeures et sur la progression au S2. Chaque simulation donne un classement différent, et on observe
          la distribution des résultats.
        </div>
      </div>

      {/* Contraintes du concours */}
      <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4">
        <h3 className="font-bold text-amber-800 mb-3">Contraintes du concours LAS (MMOA + MMOB)</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
          <div className="bg-white rounded-lg p-3 shadow-sm">
            <div className="text-2xl font-bold text-green-600">{MAX_GRANDS_ADMIS}</div>
            <div className="text-xs text-gray-600">Grands admis max</div>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm">
            <div className="text-2xl font-bold text-blue-600">{PLACES_TOTALES - MAX_GRANDS_ADMIS}</div>
            <div className="text-xs text-gray-600">Places oraux</div>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm">
            <div className="text-2xl font-bold text-purple-600">{PLACES_TOTALES}</div>
            <div className="text-xs text-gray-600">Places totales</div>
          </div>
          <div className="bg-white rounded-lg p-3 shadow-sm col-span-2 md:col-span-2">
            <div className="text-sm text-gray-700">
              <span className="font-semibold">Médecine:</span> {PLACES_MEDECINE} |
              <span className="font-semibold"> Maïeutique:</span> {PLACES_MAIEUTIQUE} |
              <span className="font-semibold"> Odonto:</span> {PLACES_ODONTOLOGIE}
            </div>
            <div className="text-xs text-gray-500">(Hors Pharma: 18 places séparées)</div>
          </div>
        </div>
      </div>

      {/* Paramètres */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Paramètres de simulation</h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Nombre de simulations</label>
            <select
              value={numSimulations}
              onChange={(e) => setNumSimulations(parseInt(e.target.value))}
              className="w-full px-3 py-2 border rounded-lg"
            >
              <option value={100}>100 (rapide)</option>
              <option value={500}>500</option>
              <option value={1000}>1 000 (recommandé)</option>
              <option value={5000}>5 000 (précis)</option>
              <option value={10000}>10 000 (très précis)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Hypothese correlation</label>
            <select
              value={correlationMode}
              onChange={(e) => setCorrelationMode(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            >
              <option value="independent">Independant (recommande)</option>
              <option value="weak">Correlation faible</option>
              <option value="strong">Correlation forte (ancien)</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              {correlationMode === 'independent'
                ? `Majeure ~ N(${majeureStats.mean.toFixed(1)}, ${majeureStats.std.toFixed(1)}), independante de la sante`
                : correlationMode === 'weak'
                ? `Regression + bruit x2 (sigma = ${(baseStats.stdResidual * (varianceMode === 'high' ? 1.5 : varianceMode === 'low' ? 0.5 : 1) * 2).toFixed(2)})`
                : `Regression + bruit observe (sigma = ${(baseStats.stdResidual * (varianceMode === 'high' ? 1.5 : varianceMode === 'low' ? 0.5 : 1)).toFixed(2)})`
              }
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Variance majeure</label>
            <select
              value={varianceMode}
              onChange={(e) => setVarianceMode(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              disabled={correlationMode === 'independent'}
            >
              <option value="low">Faible (confiance dans l'hypothese)</option>
              <option value="observed">Observee (donnees LAS)</option>
              <option value="high">Elevee (grande incertitude)</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              {correlationMode === 'independent'
                ? 'Non applicable en mode independant'
                : `Ecart-type: ±${(baseStats.stdResidual * (varianceMode === 'high' ? 1.5 : varianceMode === 'low' ? 0.5 : 1)).toFixed(2)} points`
              }
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Scénario S2</label>
            <select
              value={s2Scenario}
              onChange={(e) => setS2Scenario(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            >
              <option value="maintien">Maintien (S2 proche de S1)</option>
              <option value="progression">Progression générale (+0.5 en moyenne)</option>
              <option value="regression">Retour à la moyenne (vers 12)</option>
              <option value="mixed">Mixte (grande variabilité)</option>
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
                    seuilGrandAdmis === s ? 'bg-purple-600 text-white' : 'bg-gray-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Étudiant de référence</label>
            <select
              value={selectedStudent}
              onChange={(e) => setSelectedStudent(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            >
              {lasStudents.filter(s => s.moyenneSemestre > 0).map(s => (
                <option key={s.numero} value={s.numero}>
                  {s.numero} ({s.moyenneSemestre.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={runSimulation}
              disabled={isRunning}
              className={`w-full px-6 py-2 rounded-lg font-bold text-white transition-all ${
                isRunning ? 'bg-gray-400 cursor-wait' : 'bg-purple-600 hover:bg-purple-700'
              }`}
            >
              {isRunning ? 'Simulation en cours...' : 'Lancer la simulation'}
            </button>
          </div>
        </div>
      </div>

      {/* Résultats */}
      {results && (
        <>
          {/* Statistiques clés */}
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
              <div className="text-3xl font-bold text-green-700">
                {results.grandsAdmis.mean.toFixed(1)}/{MAX_GRANDS_ADMIS}
              </div>
              <div className="text-sm text-green-600">Grands admis en moyenne</div>
              <div className="text-xs text-green-500">
                (max {MAX_GRANDS_ADMIS} places)
              </div>
            </div>

            <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4">
              <div className="text-3xl font-bold text-amber-700">
                {results.selectedStudent.p50Rank}
              </div>
              <div className="text-sm text-amber-600">Rang médian prédit</div>
              <div className="text-xs text-amber-500">
                IC 80%: [{results.selectedStudent.p10Rank} - {results.selectedStudent.p90Rank}]
              </div>
            </div>

            <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4">
              <div className="text-3xl font-bold text-purple-700">
                {results.selectedStudent.meanFinal.toFixed(2)}
              </div>
              <div className="text-sm text-purple-600">Moyenne annuelle prédite</div>
              <div className="text-xs text-purple-500">
                ±{results.selectedStudent.stdFinal.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Probabilités pour l'étudiant sélectionné */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              Probabilités pour {selectedStudent}
            </h3>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="relative w-32 h-32 mx-auto mb-3">
                  <svg className="w-full h-full" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="45" fill="none" stroke="#e5e7eb" strokeWidth="10" />
                    <circle
                      cx="50" cy="50" r="45" fill="none" stroke="#22c55e" strokeWidth="10"
                      strokeDasharray={`${results.selectedStudent.probGrandAdmis * 2.83} 283`}
                      strokeLinecap="round"
                      transform="rotate(-90 50 50)"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-bold text-green-600">
                      {results.selectedStudent.probGrandAdmis.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="font-semibold text-green-700">Grand Admis</div>
                <div className="text-xs text-gray-500">Top {MAX_GRANDS_ADMIS} + seuil {seuilGrandAdmis}</div>
              </div>

              <div className="text-center">
                <div className="relative w-32 h-32 mx-auto mb-3">
                  <svg className="w-full h-full" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="45" fill="none" stroke="#e5e7eb" strokeWidth="10" />
                    <circle
                      cx="50" cy="50" r="45" fill="none" stroke="#3b82f6" strokeWidth="10"
                      strokeDasharray={`${results.selectedStudent.probAdmisOral * 2.83} 283`}
                      strokeLinecap="round"
                      transform="rotate(-90 50 50)"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-bold text-blue-600">
                      {results.selectedStudent.probAdmisOral.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="font-semibold text-blue-700">Admis Oral</div>
                <div className="text-xs text-gray-500">Rangs {MAX_GRANDS_ADMIS + 1}-{PLACES_TOTALES}</div>
              </div>

              <div className="text-center">
                <div className="relative w-32 h-32 mx-auto mb-3">
                  <svg className="w-full h-full" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="45" fill="none" stroke="#e5e7eb" strokeWidth="10" />
                    <circle
                      cx="50" cy="50" r="45" fill="none" stroke="#8b5cf6" strokeWidth="10"
                      strokeDasharray={`${results.selectedStudent.probTop37 * 2.83} 283`}
                      strokeLinecap="round"
                      transform="rotate(-90 50 50)"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-bold text-purple-600">
                      {results.selectedStudent.probTop37.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="font-semibold text-purple-700">A une place</div>
                <div className="text-xs text-gray-500">Top {PLACES_TOTALES} (GA ou oral)</div>
              </div>
            </div>

            <div className="mt-4 p-3 bg-gray-50 rounded-lg text-sm text-center">
              <strong>Résumé :</strong> Sur {numSimulations.toLocaleString()} simulations,
              vous êtes grand admis <strong>{(results.selectedStudent.probGrandAdmis * numSimulations / 100).toFixed(0)}</strong> fois,
              admis à l'oral <strong>{(results.selectedStudent.probAdmisOral * numSimulations / 100).toFixed(0)}</strong> fois,
              et hors classement <strong>{((100 - results.selectedStudent.probTop37) * numSimulations / 100).toFixed(0)}</strong> fois.
            </div>
          </div>

          {/* Graphiques */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Distribution du nombre de grands admis */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">
                Distribution du nombre de grands admis
              </h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={results.grandsAdmis.distribution}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="count" label={{ value: 'Nombre de grands admis', position: 'bottom' }} />
                  <YAxis label={{ value: 'Fréquence', angle: -90, position: 'insideLeft' }} />
                  <Tooltip
                    formatter={(value) => [`${value} simulations`, 'Fréquence']}
                    labelFormatter={(label) => `${label} grands admis`}
                  />
                  <Bar dataKey="frequency" fill="#22c55e" />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-2 text-sm text-gray-600 text-center">
                Moyenne: {results.grandsAdmis.mean.toFixed(1)} |
                Min: {results.grandsAdmis.min} |
                Max: {results.grandsAdmis.max}
              </div>
            </div>

            {/* Distribution du rang de l'étudiant */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">
                Distribution du rang ({selectedStudent})
              </h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={results.selectedStudent.rankDistribution}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" label={{ value: 'Rang', position: 'bottom' }} />
                  <YAxis label={{ value: 'Fréquence', angle: -90, position: 'insideLeft' }} />
                  <Tooltip
                    formatter={(value) => [`${value} simulations`, 'Fréquence']}
                  />
                  <Bar dataKey="frequency" fill="#3b82f6">
                    {results.selectedStudent.rankDistribution.map((entry, index) => (
                      <Cell
                        key={index}
                        fill={entry.bucket < results.grandsAdmis.mean ? '#22c55e' : '#3b82f6'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-2 text-sm text-gray-600 text-center">
                Médiane: {results.selectedStudent.p50Rank} |
                Meilleur: {results.selectedStudent.minRank} |
                Pire: {results.selectedStudent.maxRank}
              </div>
            </div>
          </div>

          {/* Top étudiants par probabilité */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              Top 50 - Probabilités d'admission
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-2 py-2 text-left">#</th>
                    <th className="px-2 py-2 text-left">N° Étudiant</th>
                    <th className="px-2 py-2 text-right">P(Grand Admis)</th>
                    <th className="px-2 py-2 text-right">P(Oral)</th>
                    <th className="px-2 py-2 text-right">P(Top 37)</th>
                    <th className="px-2 py-2 text-right">Rang moy.</th>
                    <th className="px-2 py-2 text-center">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {results.topStudents.slice(0, 50).map((s, idx) => (
                    <tr
                      key={s.numero}
                      className={`${s.numero === selectedStudent ? 'bg-purple-100 font-bold' : s.isLAS ? 'bg-orange-50' : ''} ${idx < MAX_GRANDS_ADMIS ? 'border-l-4 border-green-400' : idx < PLACES_TOTALES ? 'border-l-4 border-blue-400' : ''}`}
                    >
                      <td className="px-2 py-2">{idx + 1}</td>
                      <td className="px-2 py-2 font-mono text-xs">
                        {s.numero.slice(-6)}
                        {s.numero === selectedStudent && <span className="ml-1 text-purple-600">*</span>}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <span className={s.probGrandAdmis >= 50 ? 'text-green-600 font-semibold' : s.probGrandAdmis >= 20 ? 'text-green-500' : ''}>
                          {s.probGrandAdmis.toFixed(0)}%
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <span className={s.probAdmisOral >= 30 ? 'text-blue-600' : ''}>
                          {s.probAdmisOral.toFixed(0)}%
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <span className={s.probTop37 >= 50 ? 'text-purple-600 font-semibold' : ''}>
                          {s.probTop37.toFixed(0)}%
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right">{s.meanRank.toFixed(0)}</td>
                      <td className="px-2 py-2 text-center">
                        {s.isLAS ? (
                          <span className="px-1 py-0.5 bg-orange-100 text-orange-700 rounded text-xs">LAS</span>
                        ) : (
                          <span className="px-1 py-0.5 bg-gray-100 text-gray-500 rounded text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex gap-4 text-xs text-gray-600">
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 border-l-4 border-green-400"></div> Zone grand admis (1-{MAX_GRANDS_ADMIS})
              </span>
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 border-l-4 border-blue-400"></div> Zone oral ({MAX_GRANDS_ADMIS + 1}-{PLACES_TOTALES})
              </span>
            </div>
            {results.allStudentProbabilities.find(s => s.numero === selectedStudent) && (
              <div className="mt-4 p-3 bg-purple-50 rounded-lg">
                <strong>Position de {selectedStudent} :</strong> Rang {results.allStudentProbabilities.findIndex(s => s.numero === selectedStudent) + 1}
                sur {results.allStudentProbabilities.length} par probabilité de grand admis
              </div>
            )}
          </div>

          {/* Interprétation */}
          <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-6 border border-purple-200">
            <h3 className="text-lg font-bold text-purple-800 mb-3">Interprétation des résultats</h3>
            <div className="space-y-3 text-sm text-purple-900">
              <p>
                <strong>Simulations réalisées :</strong> {numSimulations.toLocaleString()} scénarios aléatoires générés
              </p>
              <p>
                <strong>Contrainte :</strong> Maximum <strong>{MAX_GRANDS_ADMIS}</strong> grands admis et <strong>{PLACES_TOTALES}</strong> places totales.
                En moyenne, <strong>{results.grandsAdmis.mean.toFixed(1)}</strong> étudiants remplissent les critères de grand admis (seuil {seuilGrandAdmis}/20 + top {MAX_GRANDS_ADMIS}).
              </p>
              <p>
                <strong>Pour {selectedStudent} :</strong>
              </p>
              <ul className="list-disc list-inside ml-2 space-y-1">
                <li><strong>{results.selectedStudent.probGrandAdmis.toFixed(1)}%</strong> de chances d'être grand admis (top {MAX_GRANDS_ADMIS})</li>
                <li><strong>{results.selectedStudent.probAdmisOral.toFixed(1)}%</strong> de chances d'être admis à l'oral (rangs {MAX_GRANDS_ADMIS + 1}-{PLACES_TOTALES})</li>
                <li><strong>{results.selectedStudent.probTop37.toFixed(1)}%</strong> de chances d'avoir une place (grand admis OU oral)</li>
                <li>Rang médian: <strong>{results.selectedStudent.p50Rank}</strong> (varie de {results.selectedStudent.p10Rank} à {results.selectedStudent.p90Rank})</li>
              </ul>
              <div className="mt-3 p-3 bg-white/50 rounded-lg">
                <strong>Hypothèses du modèle :</strong>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  <li>Correlation "{correlationMode === 'independent' ? 'Independant' : correlationMode === 'weak' ? 'Faible' : 'Forte'}": {
                    correlationMode === 'independent'
                      ? `majeure ~ N(${majeureStats.mean.toFixed(1)}, ${majeureStats.std.toFixed(1)}), independante de la sante`
                      : correlationMode === 'weak'
                      ? `regression + bruit double (sigma residuel x2)`
                      : `regression + bruit observe (sigma = ${(baseStats.stdResidual * (varianceMode === 'high' ? 1.5 : varianceMode === 'low' ? 0.5 : 1)).toFixed(2)})`
                  }</li>
                  {correlationMode !== 'independent' && (
                    <li>Variance "{varianceMode}": ecart-type de +/-{(baseStats.stdResidual * (varianceMode === 'high' ? 1.5 : varianceMode === 'low' ? 0.5 : 1)).toFixed(2)} sur la majeure</li>
                  )}
                  <li>Scenario S2 "{s2Scenario}": {
                    s2Scenario === 'maintien' ? 'notes S2 proches de S1' :
                    s2Scenario === 'progression' ? 'legere amelioration generale' :
                    s2Scenario === 'regression' ? 'retour vers la moyenne (12)' :
                    'grande variabilite individuelle'
                  }</li>
                  <li>Pour les LAS Humanite, on utilise les vraies notes de majeure S1</li>
                  <li>Les 323 etudiants MMOA/MMOB sont tous en competition</li>
                </ul>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Instructions si pas de résultats */}
      {!results && (
        <div className="bg-gray-50 rounded-xl p-8 text-center">
          <div className="text-4xl mb-4">🎲</div>
          <h3 className="text-lg font-bold text-gray-700 mb-2">Prêt à simuler</h3>
          <p className="text-gray-600 mb-4">
            Configurez les paramètres ci-dessus et cliquez sur "Lancer la simulation" pour explorer
            les différents scénarios possibles.
          </p>
          <p className="text-sm text-gray-500">
            Chaque simulation génère aléatoirement les majeures inconnues et les notes S2,
            puis calcule le classement. En répétant l'opération des milliers de fois,
            on obtient des probabilités fiables.
          </p>
        </div>
      )}
    </div>
  );
}
