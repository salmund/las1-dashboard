import { useMemo, useState } from 'react';
import globalData from '../data/global_sante.json';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, ReferenceLine, ScatterChart, Scatter, Legend, AreaChart, Area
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

// Nom de la 3eme matiere selon la filiere
function getThirdSubjectName(student) {
  return student.biologie_cellulaire !== undefined ? 'Bio. Cell.' : 'Sante Pub.';
}
function getThirdSubjectValue(student) {
  return student.biologie_cellulaire ?? student.sante_publique ?? 0;
}

export default function GlobalRanking({ lasStudents }) {
  const [highlightLAS, setHighlightLAS] = useState(true);
  const [filterFiliere, setFilterFiliere] = useState('all');

  // Traitement des données globales
  const globalAnalysis = useMemo(() => {
    // Calculer la moyenne pour tous les étudiants globaux
    const allStudents = globalData.map(s => ({
      numero: s.numero,
      filiere: s.filiere,
      psychologie: s.psychologie || 0,
      anatomieHumaine: s.anatomie_humaine || 0,
      thirdSubject: s.biologie_cellulaire ?? s.sante_publique ?? 0,
      thirdSubjectName: s.biologie_cellulaire !== undefined ? 'Bio. Cell.' : 'Sante Pub.',
      moyenneSante: calculerMoyenneSante(s),
      isLAS: false,
      lasType: null,
    }));

    // Identifier les étudiants LAS Humanité dans les données globales
    const lasNums = new Set(lasStudents.filter(s => s.moyenneSemestre > 0).map(s => s.numero));

    // Marquer les étudiants LAS
    allStudents.forEach(s => {
      if (lasNums.has(s.numero)) {
        s.isLAS = true;
        s.lasType = 'Humanité';
        // Récupérer les données LAS pour cet étudiant
        const lasData = lasStudents.find(l => l.numero === s.numero);
        if (lasData) {
          s.moyenneMajeure = lasData.moyenneMajeure;
          s.moyenneSemestre = lasData.moyenneSemestre;
        }
      }
    });

    // Trier par moyenne santé décroissante
    const sorted = [...allStudents].sort((a, b) => b.moyenneSante - a.moyenneSante);

    // Attribuer les rangs
    sorted.forEach((s, idx) => {
      s.rangGlobal = idx + 1;
    });

    // Statistiques par filière
    const mmoa = allStudents.filter(s => s.filiere === 'MMOA');
    const mmob = allStudents.filter(s => s.filiere === 'MMOB');
    const lasInGlobal = allStudents.filter(s => s.isLAS);

    const calcStats = (arr) => {
      if (arr.length === 0) return { moyenne: 0, mediane: 0, min: 0, max: 0, ecartType: 0 };
      const moyennes = arr.map(s => s.moyenneSante);
      const sortedMoy = [...moyennes].sort((a, b) => a - b);
      const sum = moyennes.reduce((a, b) => a + b, 0);
      const mean = sum / moyennes.length;
      const variance = moyennes.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / moyennes.length;
      return {
        moyenne: mean,
        mediane: sortedMoy[Math.floor(sortedMoy.length / 2)],
        min: Math.min(...moyennes),
        max: Math.max(...moyennes),
        ecartType: Math.sqrt(variance),
        avecMoyenne: arr.filter(s => s.moyenneSante >= 10).length,
      };
    };

    // Seuils de competitivite
    const thresholds = [8, 10, 12, 14, 15, 15.5, 16, 17, 18];
    const thresholdCounts = thresholds.map(seuil => {
      const above = allStudents.filter(s => s.moyenneSante >= seuil);
      return {
        seuil,
        total: above.length,
        pct: Math.round(above.length / allStudents.length * 1000) / 10,
        mmoa: above.filter(s => s.filiere === 'MMOA').length,
        mmob: above.filter(s => s.filiere === 'MMOB').length,
        las: above.filter(s => s.isLAS).length,
      };
    });

    // Courbe cumulative (pas de 0.5)
    const cumulativeCurve = [];
    for (let note = 0; note <= 20; note += 0.5) {
      const above = allStudents.filter(s => s.moyenneSante >= note);
      cumulativeCurve.push({
        note,
        total: above.length,
        MMOA: above.filter(s => s.filiere === 'MMOA').length,
        MMOB: above.filter(s => s.filiere === 'MMOB').length,
        LAS: above.filter(s => s.isLAS).length,
      });
    }

    return {
      all: sorted,
      total: allStudents.length,
      mmoa: { students: mmoa, stats: calcStats(mmoa), count: mmoa.length },
      mmob: { students: mmob, stats: calcStats(mmob), count: mmob.length },
      las: { students: lasInGlobal, stats: calcStats(lasInGlobal), count: lasInGlobal.length },
      globalStats: calcStats(allStudents),
      thresholdCounts,
      cumulativeCurve,
    };
  }, [lasStudents]);

  // Distribution pour histogramme
  const distributionData = useMemo(() => {
    const ranges = [
      { label: '0-2', min: 0, max: 2 },
      { label: '2-4', min: 2, max: 4 },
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
      MMOA: globalAnalysis.mmoa.students.filter(s => s.moyenneSante >= range.min && s.moyenneSante < range.max).length,
      MMOB: globalAnalysis.mmob.students.filter(s => s.moyenneSante >= range.min && s.moyenneSante < range.max).length,
      LAS: globalAnalysis.las.students.filter(s => s.moyenneSante >= range.min && s.moyenneSante < range.max).length,
    }));
  }, [globalAnalysis]);

  // Données filtrées pour le tableau
  const filteredStudents = useMemo(() => {
    let data = globalAnalysis.all;
    if (filterFiliere === 'mmoa') data = data.filter(s => s.filiere === 'MMOA');
    if (filterFiliere === 'mmob') data = data.filter(s => s.filiere === 'MMOB');
    if (filterFiliere === 'las') data = data.filter(s => s.isLAS);
    return data;
  }, [globalAnalysis, filterFiliere]);

  // Rangs des étudiants LAS
  const lasRanks = useMemo(() => {
    return globalAnalysis.all
      .filter(s => s.isLAS)
      .sort((a, b) => a.rangGlobal - b.rangGlobal);
  }, [globalAnalysis]);

  const getColorForRank = (rank, total) => {
    const percentile = (rank / total) * 100;
    if (percentile <= 10) return '#22c55e'; // Top 10%
    if (percentile <= 25) return '#84cc16'; // Top 25%
    if (percentile <= 50) return '#eab308'; // Top 50%
    if (percentile <= 75) return '#f97316'; // Top 75%
    return '#ef4444'; // Bottom 25%
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl p-6 text-white">
        <h2 className="text-2xl font-bold mb-2">Classement Global Mineure Santé</h2>
        <p className="opacity-90 mb-4">
          Positionnement des étudiants LAS Humanité parmi tous les étudiants de mineure santé (MMOA + MMOB)
        </p>
        <div className="grid md:grid-cols-4 gap-4 text-sm">
          <div className="bg-white/20 rounded-lg p-3">
            <div className="text-2xl font-bold">{globalAnalysis.total}</div>
            <div className="opacity-90">Étudiants total</div>
          </div>
          <div className="bg-white/20 rounded-lg p-3">
            <div className="text-2xl font-bold">{globalAnalysis.mmoa.count}</div>
            <div className="opacity-90">MMOA</div>
          </div>
          <div className="bg-white/20 rounded-lg p-3">
            <div className="text-2xl font-bold">{globalAnalysis.mmob.count}</div>
            <div className="opacity-90">MMOB</div>
          </div>
          <div className="bg-white/20 rounded-lg p-3">
            <div className="text-2xl font-bold">{globalAnalysis.las.count}</div>
            <div className="opacity-90">LAS Humanité identifiés</div>
          </div>
        </div>
      </div>

      {/* Seuils de competitivite */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-2">Seuils de competitivite — Mineure Sante</h3>
        <p className="text-sm text-gray-600 mb-4">
          Combien d'etudiants parmi les {globalAnalysis.total} ont une moyenne de sante
          au-dessus de chaque seuil ? Permet de voir rapidement le niveau de competition.
        </p>

        {/* Cards seuils principaux */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
          {globalAnalysis.thresholdCounts.filter(t => [8, 10, 12, 14, 15, 16, 18].includes(t.seuil)).map(t => {
            const color = t.seuil >= 16 ? 'emerald' : t.seuil >= 14 ? 'blue' : t.seuil >= 10 ? 'amber' : 'gray';
            const bgClass = `bg-${color}-50`;
            const textClass = `text-${color}-700`;
            const borderClass = `border-${color}-300`;
            return (
              <div key={t.seuil} className={`p-3 rounded-lg border-2 text-center ${
                t.seuil >= 16 ? 'bg-emerald-50 border-emerald-300' :
                t.seuil >= 14 ? 'bg-blue-50 border-blue-300' :
                t.seuil >= 10 ? 'bg-amber-50 border-amber-300' :
                'bg-gray-50 border-gray-300'
              }`}>
                <div className={`text-xs font-semibold mb-1 ${
                  t.seuil >= 16 ? 'text-emerald-600' :
                  t.seuil >= 14 ? 'text-blue-600' :
                  t.seuil >= 10 ? 'text-amber-600' :
                  'text-gray-600'
                }`}>
                  &ge; {t.seuil}/20
                </div>
                <div className={`text-2xl font-black ${
                  t.seuil >= 16 ? 'text-emerald-700' :
                  t.seuil >= 14 ? 'text-blue-700' :
                  t.seuil >= 10 ? 'text-amber-700' :
                  'text-gray-700'
                }`}>
                  {t.total}
                </div>
                <div className="text-xs text-gray-500">{t.pct}%</div>
                <div className="mt-1 text-xs text-gray-400">
                  {t.mmoa}A / {t.mmob}B / {t.las}L
                </div>
              </div>
            );
          })}
        </div>

        {/* Tableau detaille */}
        <div className="overflow-x-auto mb-6">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-3 py-2 text-left">Seuil</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-right">%</th>
                <th className="px-3 py-2 text-right">MMOA</th>
                <th className="px-3 py-2 text-right">MMOB</th>
                <th className="px-3 py-2 text-right">LAS</th>
                <th className="px-3 py-2 text-left">Visualisation</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {globalAnalysis.thresholdCounts.map(t => (
                <tr key={t.seuil} className={t.seuil === 10 ? 'bg-amber-50' : t.seuil === 15 || t.seuil === 16 ? 'bg-emerald-50' : ''}>
                  <td className="px-3 py-2 font-bold">&ge; {t.seuil}</td>
                  <td className="px-3 py-2 text-right font-bold">{t.total}</td>
                  <td className="px-3 py-2 text-right">{t.pct}%</td>
                  <td className="px-3 py-2 text-right text-blue-600">{t.mmoa}</td>
                  <td className="px-3 py-2 text-right text-purple-600">{t.mmob}</td>
                  <td className="px-3 py-2 text-right text-orange-600 font-semibold">{t.las}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <div className="flex-1 bg-gray-200 rounded-full h-4 overflow-hidden flex">
                        <div className="bg-blue-400 h-full" style={{ width: `${t.mmoa / globalAnalysis.total * 100}%` }}
                          title={`MMOA: ${t.mmoa}`}></div>
                        <div className="bg-purple-400 h-full" style={{ width: `${t.mmob / globalAnalysis.total * 100}%` }}
                          title={`MMOB: ${t.mmob}`}></div>
                        <div className="bg-orange-400 h-full" style={{ width: `${t.las / globalAnalysis.total * 100}%` }}
                          title={`LAS: ${t.las}`}></div>
                      </div>
                      <span className="text-xs text-gray-400 w-10 text-right">{t.total}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Courbe cumulative */}
        <h4 className="font-semibold text-gray-700 mb-2">Courbe cumulative : nombre d'etudiants au-dessus de chaque note</h4>
        <p className="text-xs text-gray-500 mb-3">
          Plus la courbe descend vite, plus la competition se rarefie a ce niveau de note.
        </p>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={globalAnalysis.cumulativeCurve}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="note" tick={{ fontSize: 10 }}
              label={{ value: 'Note sante minimum', position: 'insideBottom', offset: -5 }} />
            <YAxis tick={{ fontSize: 10 }}
              label={{ value: 'Nb etudiants au-dessus', angle: -90, position: 'insideLeft' }} />
            <Tooltip
              formatter={(value, name) => [`${value} etudiants`, name]}
              labelFormatter={v => `≥ ${v}/20`}
            />
            <Legend />
            <Area type="monotone" dataKey="total" name="Total" stroke="#374151" fill="#e5e7eb" fillOpacity={0.3} strokeWidth={2} />
            <Area type="monotone" dataKey="MMOA" name="MMOA" stroke="#3b82f6" fill="#93c5fd" fillOpacity={0.3} />
            <Area type="monotone" dataKey="MMOB" name="MMOB" stroke="#8b5cf6" fill="#c4b5fd" fillOpacity={0.3} />
            <Area type="monotone" dataKey="LAS" name="LAS" stroke="#f97316" fill="#fdba74" fillOpacity={0.3} />
            <ReferenceLine x={10} stroke="#ef4444" strokeWidth={2} strokeDasharray="5 5"
              label={{ value: 'Moyenne (10)', fill: '#ef4444', fontSize: 10 }} />
            <ReferenceLine x={15} stroke="#22c55e" strokeWidth={1} strokeDasharray="5 5"
              label={{ value: '15', fill: '#22c55e', fontSize: 10 }} />
            <ReferenceLine x={16} stroke="#059669" strokeWidth={1} strokeDasharray="5 5"
              label={{ value: '16', fill: '#059669', fontSize: 10 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Comparaison des filières */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-blue-500">
          <h3 className="font-bold text-gray-800 mb-3">MMOA ({globalAnalysis.mmoa.count})</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Moyenne</span>
              <span className="font-semibold">{globalAnalysis.mmoa.stats.moyenne.toFixed(2)}/20</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Médiane</span>
              <span className="font-semibold">{globalAnalysis.mmoa.stats.mediane.toFixed(2)}/20</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Écart-type</span>
              <span className="font-semibold">{globalAnalysis.mmoa.stats.ecartType.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Avec moyenne</span>
              <span className="font-semibold text-green-600">{globalAnalysis.mmoa.stats.avecMoyenne} ({((globalAnalysis.mmoa.stats.avecMoyenne / globalAnalysis.mmoa.count) * 100).toFixed(0)}%)</span>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-3 pt-3 border-t">Psycho + Anat. Hum. + Bio. Cell.</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-purple-500">
          <h3 className="font-bold text-gray-800 mb-3">MMOB ({globalAnalysis.mmob.count})</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Moyenne</span>
              <span className="font-semibold">{globalAnalysis.mmob.stats.moyenne.toFixed(2)}/20</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Médiane</span>
              <span className="font-semibold">{globalAnalysis.mmob.stats.mediane.toFixed(2)}/20</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Écart-type</span>
              <span className="font-semibold">{globalAnalysis.mmob.stats.ecartType.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Avec moyenne</span>
              <span className="font-semibold text-green-600">{globalAnalysis.mmob.stats.avecMoyenne} ({((globalAnalysis.mmob.stats.avecMoyenne / globalAnalysis.mmob.count) * 100).toFixed(0)}%)</span>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-3 pt-3 border-t">Psycho + Anat. Hum. + Santé Pub.</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-orange-500">
          <h3 className="font-bold text-gray-800 mb-3">LAS Humanité ({globalAnalysis.las.count})</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Moyenne</span>
              <span className="font-semibold">{globalAnalysis.las.stats.moyenne.toFixed(2)}/20</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Médiane</span>
              <span className="font-semibold">{globalAnalysis.las.stats.mediane.toFixed(2)}/20</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Écart-type</span>
              <span className="font-semibold">{globalAnalysis.las.stats.ecartType.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Avec moyenne</span>
              <span className="font-semibold text-green-600">{globalAnalysis.las.stats.avecMoyenne} ({globalAnalysis.las.count > 0 ? ((globalAnalysis.las.stats.avecMoyenne / globalAnalysis.las.count) * 100).toFixed(0) : 0}%)</span>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-3 pt-3 border-t">Sous-groupe MMOA</p>
        </div>
      </div>

      {/* Position des LAS dans le classement */}
      {lasRanks.length > 0 && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Position des LAS Humanité dans le classement global</h3>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Tableau des rangs */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-3 py-2 text-left">N° Étudiant</th>
                    <th className="px-3 py-2 text-right">Moy. Santé</th>
                    <th className="px-3 py-2 text-center">Rang Global</th>
                    <th className="px-3 py-2 text-center">Percentile</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {lasRanks.map((student, idx) => {
                    const percentile = ((globalAnalysis.total - student.rangGlobal + 1) / globalAnalysis.total * 100);
                    return (
                      <tr key={student.numero} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-3 py-2 font-mono">{student.numero}</td>
                        <td className={`px-3 py-2 text-right font-semibold ${student.moyenneSante >= 10 ? 'text-green-600' : 'text-red-600'}`}>
                          {student.moyenneSante.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className="px-2 py-1 rounded font-bold text-white"
                            style={{ backgroundColor: getColorForRank(student.rangGlobal, globalAnalysis.total) }}
                          >
                            {student.rangGlobal}/{globalAnalysis.total}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          Top {(100 - percentile + 1).toFixed(0)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Visualisation des positions */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-700 mb-3">Répartition dans le classement</h4>
              <div className="relative h-8 bg-gradient-to-r from-green-500 via-yellow-500 to-red-500 rounded-full overflow-hidden">
                {lasRanks.map((student) => {
                  const position = (student.rangGlobal / globalAnalysis.total) * 100;
                  return (
                    <div
                      key={student.numero}
                      className="absolute top-0 bottom-0 w-1 bg-black border border-white"
                      style={{ left: `${position}%` }}
                      title={`${student.numero}: Rang ${student.rangGlobal}`}
                    />
                  );
                })}
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>1er</span>
                <span>{globalAnalysis.total}ème</span>
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-500 rounded"></div>
                  <span>Top 25% ({Math.ceil(globalAnalysis.total * 0.25)} premiers)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                  <span>25-50%</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-orange-500 rounded"></div>
                  <span>50-75%</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-500 rounded"></div>
                  <span>Derniers 25%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Insights sur les LAS */}
          <div className="mt-4 grid md:grid-cols-3 gap-3">
            <div className="p-3 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-700">
                {lasRanks.filter(s => s.rangGlobal <= globalAnalysis.total * 0.25).length}
              </div>
              <div className="text-sm text-green-600">LAS dans le Top 25%</div>
            </div>
            <div className="p-3 bg-yellow-50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-700">
                {lasRanks.filter(s => s.rangGlobal <= globalAnalysis.total * 0.5).length}
              </div>
              <div className="text-sm text-yellow-600">LAS dans le Top 50%</div>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-700">
                {lasRanks.length > 0 ? Math.round(lasRanks.reduce((s, a) => s + a.rangGlobal, 0) / lasRanks.length) : 0}
              </div>
              <div className="text-sm text-blue-600">Rang moyen des LAS</div>
            </div>
          </div>
        </div>
      )}

      {/* Distribution comparative */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Distribution des moyennes santé par filière</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={distributionData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="range" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="MMOA" fill="#3b82f6" name="MMOA" stackId="a" />
            <Bar dataKey="MMOB" fill="#8b5cf6" name="MMOB" stackId="a" />
            <ReferenceLine x="10-12" stroke="#22c55e" strokeWidth={2} label="Moyenne" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Classement complet */}
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-gray-800">Classement complet</h3>
          <div className="flex gap-2">
            <select
              value={filterFiliere}
              onChange={(e) => setFilterFiliere(e.target.value)}
              className="px-3 py-1 border rounded-lg text-sm"
            >
              <option value="all">Toutes filières ({globalAnalysis.total})</option>
              <option value="mmoa">MMOA uniquement ({globalAnalysis.mmoa.count})</option>
              <option value="mmob">MMOB uniquement ({globalAnalysis.mmob.count})</option>
              <option value="las">LAS Humanité ({globalAnalysis.las.count})</option>
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={highlightLAS}
                onChange={(e) => setHighlightLAS(e.target.checked)}
                className="rounded"
              />
              Surligner LAS
            </label>
          </div>
        </div>

        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="px-3 py-2 text-center">Rang</th>
                <th className="px-3 py-2 text-left">N° Étudiant</th>
                <th className="px-3 py-2 text-center">Filière</th>
                <th className="px-3 py-2 text-right">Psycho</th>
                <th className="px-3 py-2 text-right">Anat. Hum.</th>
                <th className="px-3 py-2 text-right">3eme mat.</th>
                <th className="px-3 py-2 text-right">Moyenne</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredStudents.slice(0, 100).map((student, idx) => (
                <tr
                  key={student.numero}
                  className={`${highlightLAS && student.isLAS ? 'bg-orange-100 font-semibold' : idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
                >
                  <td className="px-3 py-2 text-center font-bold" style={{ color: getColorForRank(student.rangGlobal, globalAnalysis.total) }}>
                    {student.rangGlobal}
                  </td>
                  <td className="px-3 py-2 font-mono">
                    {student.numero}
                    {student.isLAS && <span className="ml-2 px-1 py-0.5 bg-orange-500 text-white text-xs rounded">LAS</span>}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span className={`px-2 py-0.5 rounded text-xs ${student.filiere === 'MMOA' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                      {student.filiere}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">{student.psychologie.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right">{student.anatomieHumaine.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right" title={student.thirdSubjectName}>{student.thirdSubject.toFixed(2)}</td>
                  <td className={`px-3 py-2 text-right font-bold ${student.moyenneSante >= 10 ? 'text-green-600' : 'text-red-600'}`}>
                    {student.moyenneSante.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredStudents.length > 100 && (
            <div className="p-3 bg-gray-100 text-center text-sm text-gray-500">
              Affichage limité aux 100 premiers. Total : {filteredStudents.length} étudiants.
            </div>
          )}
        </div>
      </div>

      {/* Conclusion */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-6 border border-emerald-200">
        <h3 className="text-lg font-bold text-emerald-800 mb-3">Analyse comparative</h3>
        <div className="grid md:grid-cols-2 gap-4 text-sm text-emerald-900">
          <div>
            <p className="mb-2">
              <strong>Position des LAS Humanité :</strong> Sur {globalAnalysis.las.count} étudiants identifiés,
              {lasRanks.filter(s => s.rangGlobal <= globalAnalysis.total / 2).length} sont dans la première moitié du classement.
            </p>
            <p>
              <strong>Moyenne comparative :</strong> Les LAS Humanité ont une moyenne de {globalAnalysis.las.stats.moyenne.toFixed(2)}/20
              contre {globalAnalysis.globalStats.moyenne.toFixed(2)}/20 pour l'ensemble
              ({globalAnalysis.las.stats.moyenne > globalAnalysis.globalStats.moyenne ? 'au-dessus' : 'en-dessous'} de la moyenne globale).
            </p>
          </div>
          <div>
            <p className="mb-2">
              <strong>MMOA vs MMOB :</strong> Les MMOA ({globalAnalysis.mmoa.stats.moyenne.toFixed(2)}/20) ont une moyenne
              {globalAnalysis.mmoa.stats.moyenne > globalAnalysis.mmob.stats.moyenne ? ' supérieure ' : ' inférieure '}
              aux MMOB ({globalAnalysis.mmob.stats.moyenne.toFixed(2)}/20).
            </p>
            <p>
              <strong>Taux de réussite :</strong> {((globalAnalysis.globalStats.avecMoyenne / globalAnalysis.total) * 100).toFixed(0)}%
              des étudiants ont la moyenne en santé globalement.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
