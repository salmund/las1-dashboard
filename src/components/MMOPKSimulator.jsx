import { useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ScatterChart, Scatter, Cell, ReferenceLine, LineChart, Line, Area, AreaChart
} from 'recharts';

// Seuils historiques grand admis
const SEUILS = {
  optimiste: 15,
  moyen: 15.5,
  pessimiste: 16,
};

export default function MMOPKSimulator({ students, stats }) {
  const [selectedSeuil, setSelectedSeuil] = useState('moyen');
  const [scenarioS2, setScenarioS2] = useState('maintien'); // maintien, progression, excellence

  const seuil = SEUILS[selectedSeuil];

  // Calculs pour chaque étudiant
  const analyses = useMemo(() => {
    const activeStudents = students.filter(s => s.moyenneSemestre > 0);

    return activeStudents.map(student => {
      const moyenneMajeureS1 = student.moyenneMajeure;
      const moyenneSanteS1 = student.moyenneSante;

      // Scénarios S2 pour la majeure
      const scenariosMajeure = {
        maintien: moyenneMajeureS1,
        progression: Math.min(20, moyenneMajeureS1 + 1.5),
        excellence: Math.min(20, moyenneMajeureS1 + 3),
        chute: Math.max(0, moyenneMajeureS1 - 2),
      };

      // Scénarios S2 pour la santé
      const scenariosSante = {
        maintien: moyenneSanteS1,
        progression: Math.min(20, moyenneSanteS1 + 2),
        excellence: Math.min(20, moyenneSanteS1 + 4),
        chute: Math.max(0, moyenneSanteS1 - 2),
      };

      // Calcul de la moyenne annuelle selon scénario
      const calculMoyenneAnnuelle = (majeureS2, santeS2) => {
        const moyenneMajeureAnnee = (moyenneMajeureS1 + majeureS2) / 2;
        const moyenneSanteAnnee = (moyenneSanteS1 + santeS2) / 2;
        return moyenneMajeureAnnee * 0.8 + moyenneSanteAnnee * 0.2;
      };

      // Projections selon différents scénarios
      const projections = {
        maintien: calculMoyenneAnnuelle(scenariosMajeure.maintien, scenariosSante.maintien),
        progression: calculMoyenneAnnuelle(scenariosMajeure.progression, scenariosSante.progression),
        excellence: calculMoyenneAnnuelle(scenariosMajeure.excellence, scenariosSante.excellence),
        chute: calculMoyenneAnnuelle(scenariosMajeure.chute, scenariosSante.chute),
      };

      // Calcul inverse : que faut-il au S2 pour atteindre le seuil ?
      // Moyenne annuelle = 0.8 * (S1m + S2m)/2 + 0.2 * (S1s + S2s)/2 = seuil
      // Si on maintient la majeure et qu'on cherche la santé nécessaire :
      const santeNecessairePourSeuil = (seuilCible) => {
        // moyAnnuelle = 0.8 * (m1+m2)/2 + 0.2 * (s1+s2)/2
        // seuilCible = 0.4*m1 + 0.4*m2 + 0.1*s1 + 0.1*s2
        // 0.1*s2 = seuilCible - 0.4*m1 - 0.4*m2 - 0.1*s1
        // s2 = (seuilCible - 0.4*m1 - 0.4*m2 - 0.1*s1) / 0.1
        const majeureS2 = scenariosMajeure[scenarioS2];
        const s2 = (seuilCible - 0.4 * moyenneMajeureS1 - 0.4 * majeureS2 - 0.1 * moyenneSanteS1) / 0.1;
        return s2;
      };

      const majeureNecessairePourSeuil = (seuilCible) => {
        const santeS2 = scenariosSante[scenarioS2];
        const m2 = (seuilCible - 0.4 * moyenneMajeureS1 - 0.1 * moyenneSanteS1 - 0.1 * santeS2) / 0.4;
        return m2;
      };

      // Objectifs pour différents seuils
      const objectifs = {
        seuil15: {
          santeNecessaire: santeNecessairePourSeuil(15),
          majeureNecessaire: majeureNecessairePourSeuil(15),
        },
        seuil155: {
          santeNecessaire: santeNecessairePourSeuil(15.5),
          majeureNecessaire: majeureNecessairePourSeuil(15.5),
        },
        seuil16: {
          santeNecessaire: santeNecessairePourSeuil(16),
          majeureNecessaire: majeureNecessairePourSeuil(16),
        },
      };

      // Statut MMOPK
      const aProblemeSecondChance = !student.aMoyenneSante;
      const projectionActuelle = projections[scenarioS2];

      let categorie, couleur, description;
      if (aProblemeSecondChance) {
        // Doit choisir entre seconde chance ou risquer
        const objectifSanteS2PourMoyenne = 20 - moyenneSanteS1; // Pour avoir 10 de moyenne annuelle en santé
        if (objectifSanteS2PourMoyenne > 20) {
          categorie = 'Seconde chance obligatoire';
          couleur = 'red';
          description = 'Impossible de compenser au S2, la seconde chance est la seule option';
        } else if (objectifSanteS2PourMoyenne > 16) {
          categorie = 'Seconde chance recommandée';
          couleur = 'orange';
          description = `Objectif S2 santé : ${objectifSanteS2PourMoyenne.toFixed(1)}/20 (très difficile)`;
        } else {
          categorie = 'Compensation possible';
          couleur = 'yellow';
          description = `Objectif S2 santé : ${objectifSanteS2PourMoyenne.toFixed(1)}/20 pour être éligible MMOPK`;
        }
      } else if (projectionActuelle >= SEUILS.pessimiste) {
        categorie = 'Grand admis probable';
        couleur = 'green';
        description = 'Excellentes chances même avec un seuil élevé';
      } else if (projectionActuelle >= SEUILS.optimiste) {
        categorie = 'Grand admis possible';
        couleur = 'lime';
        description = 'Bonnes chances si le seuil reste autour de 15';
      } else if (projectionActuelle >= 12) {
        categorie = 'Oral probable';
        couleur = 'blue';
        description = 'Devrait accéder aux oraux, grand admis peu probable';
      } else if (projectionActuelle >= 10) {
        categorie = 'Passage incertain';
        couleur = 'purple';
        description = 'Doit progresser significativement au S2';
      } else {
        categorie = 'En difficulté';
        couleur = 'red';
        description = 'Situation critique, progression majeure nécessaire';
      }

      return {
        ...student,
        projections,
        objectifs,
        categorie,
        couleur,
        description,
        aProblemeSecondChance,
        projectionActuelle,
        objectifSanteS2PourMoyenne: aProblemeSecondChance ? 20 - moyenneSanteS1 : null,
      };
    }).sort((a, b) => b.projectionActuelle - a.projectionActuelle);
  }, [students, scenarioS2]);

  // Statistiques globales
  const statsMMOPK = useMemo(() => {
    const total = analyses.length;
    const grandAdmisProbable = analyses.filter(a => a.categorie === 'Grand admis probable').length;
    const grandAdmisPossible = analyses.filter(a => a.categorie === 'Grand admis possible').length;
    const oralProbable = analyses.filter(a => a.categorie === 'Oral probable').length;
    const passageIncertain = analyses.filter(a => a.categorie === 'Passage incertain').length;
    const enDifficulte = analyses.filter(a => a.categorie === 'En difficulté').length;
    const secondeChanceObligatoire = analyses.filter(a => a.categorie === 'Seconde chance obligatoire').length;
    const secondeChanceRecommandee = analyses.filter(a => a.categorie === 'Seconde chance recommandée').length;
    const compensationPossible = analyses.filter(a => a.categorie === 'Compensation possible').length;

    const eligiblesMMOPK = analyses.filter(a => !a.aProblemeSecondChance || a.categorie === 'Compensation possible').length;

    return {
      total,
      grandAdmisProbable,
      grandAdmisPossible,
      oralProbable,
      passageIncertain,
      enDifficulte,
      secondeChanceObligatoire,
      secondeChanceRecommandee,
      compensationPossible,
      eligiblesMMOPK,
      problemesSante: analyses.filter(a => a.aProblemeSecondChance).length,
    };
  }, [analyses]);

  // Données pour graphique de distribution des projections
  const distributionData = useMemo(() => {
    const ranges = [
      { label: '<8', min: 0, max: 8 },
      { label: '8-10', min: 8, max: 10 },
      { label: '10-12', min: 10, max: 12 },
      { label: '12-14', min: 12, max: 14 },
      { label: '14-15', min: 14, max: 15 },
      { label: '15-16', min: 15, max: 16 },
      { label: '16-18', min: 16, max: 18 },
      { label: '18+', min: 18, max: 21 },
    ];

    return ranges.map(range => ({
      range: range.label,
      maintien: analyses.filter(a => a.projections.maintien >= range.min && a.projections.maintien < range.max).length,
      progression: analyses.filter(a => a.projections.progression >= range.min && a.projections.progression < range.max).length,
      excellence: analyses.filter(a => a.projections.excellence >= range.min && a.projections.excellence < range.max).length,
    }));
  }, [analyses]);

  // Données pour scatter plot
  const scatterData = useMemo(() => {
    return analyses.map(a => ({
      numero: a.numero,
      moyenneS1: a.moyenneSemestre,
      projection: a.projectionActuelle,
      categorie: a.categorie,
      couleur: a.couleur,
    }));
  }, [analyses]);

  const getCategorieColor = (categorie) => {
    const colors = {
      'Grand admis probable': '#22c55e',
      'Grand admis possible': '#84cc16',
      'Oral probable': '#3b82f6',
      'Passage incertain': '#8b5cf6',
      'En difficulté': '#ef4444',
      'Seconde chance obligatoire': '#dc2626',
      'Seconde chance recommandée': '#f97316',
      'Compensation possible': '#eab308',
    };
    return colors[categorie] || '#6b7280';
  };

  return (
    <div className="space-y-6">
      {/* En-tête avec explications */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-6 text-white">
        <h2 className="text-2xl font-bold mb-2">Simulateur MMOPK - Prédictions 2ème année</h2>
        <p className="opacity-90 mb-4">
          Analyse prédictive des chances d'admission en filières de santé (Médecine, Maïeutique, Odontologie, Pharmacie, Kinésithérapie)
        </p>
        <div className="grid md:grid-cols-3 gap-4 text-sm">
          <div className="bg-white/20 rounded-lg p-3">
            <div className="font-semibold">Formule de classement</div>
            <p className="opacity-90">80% Majeure annuelle + 20% Santé annuelle</p>
          </div>
          <div className="bg-white/20 rounded-lg p-3">
            <div className="font-semibold">Seuil Grand Admis</div>
            <p className="opacity-90">Variable selon les années : 15 à 16/20</p>
          </div>
          <div className="bg-white/20 rounded-lg p-3">
            <div className="font-semibold">Condition Santé</div>
            <p className="opacity-90">Moyenne annuelle santé ≥ 10 (sans seconde chance)</p>
          </div>
        </div>
      </div>

      {/* Contrôles de simulation */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Paramètres de simulation</h3>
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Seuil Grand Admis estimé
            </label>
            <div className="flex gap-2">
              {Object.entries(SEUILS).map(([key, value]) => (
                <button
                  key={key}
                  onClick={() => setSelectedSeuil(key)}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    selectedSeuil === key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {value}/20 ({key})
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Scénario S2 des étudiants
            </label>
            <div className="flex gap-2">
              {[
                { key: 'chute', label: 'Chute', desc: '-2 pts' },
                { key: 'maintien', label: 'Maintien', desc: '= S1' },
                { key: 'progression', label: 'Progression', desc: '+1.5/+2 pts' },
                { key: 'excellence', label: 'Excellence', desc: '+3/+4 pts' },
              ].map(s => (
                <button
                  key={s.key}
                  onClick={() => setScenarioS2(s.key)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    scenarioS2 === s.key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <div>{s.label}</div>
                  <div className="text-xs opacity-70">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Statistiques globales */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
          <div className="text-3xl font-bold text-green-700">{statsMMOPK.grandAdmisProbable}</div>
          <div className="text-sm text-green-600">Grand admis probable</div>
        </div>
        <div className="bg-lime-50 border-2 border-lime-200 rounded-xl p-4">
          <div className="text-3xl font-bold text-lime-700">{statsMMOPK.grandAdmisPossible}</div>
          <div className="text-sm text-lime-600">Grand admis possible</div>
        </div>
        <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
          <div className="text-3xl font-bold text-blue-700">{statsMMOPK.oralProbable}</div>
          <div className="text-sm text-blue-600">Oral probable</div>
        </div>
        <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4">
          <div className="text-3xl font-bold text-orange-700">{statsMMOPK.problemesSante}</div>
          <div className="text-sm text-orange-600">Problème santé S1</div>
        </div>
        <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4">
          <div className="text-3xl font-bold text-purple-700">{statsMMOPK.eligiblesMMOPK}</div>
          <div className="text-sm text-purple-600">Éligibles MMOPK</div>
        </div>
      </div>

      {/* Graphiques */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Distribution des projections */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Distribution des projections annuelles</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={distributionData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="range" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="maintien" fill="#6b7280" name="Maintien" />
              <Bar dataKey="progression" fill="#3b82f6" name="Progression" />
              <Bar dataKey="excellence" fill="#22c55e" name="Excellence" />
              <ReferenceLine x="15-16" stroke="#ef4444" strokeDasharray="5 5" label="Zone Grand Admis" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Scatter S1 vs Projection */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Moyenne S1 vs Projection annuelle</h3>
          <ResponsiveContainer width="100%" height={300}>
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" dataKey="moyenneS1" name="Moyenne S1" domain={[0, 20]} />
              <YAxis type="number" dataKey="projection" name="Projection" domain={[0, 20]} />
              <Tooltip formatter={(value) => value.toFixed(2)} />
              <ReferenceLine y={seuil} stroke="#ef4444" strokeDasharray="5 5" label={`Seuil ${seuil}`} />
              <ReferenceLine y={10} stroke="#f97316" strokeDasharray="3 3" />
              <Scatter data={scatterData}>
                {scatterData.map((entry, index) => (
                  <Cell key={index} fill={getCategorieColor(entry.categorie)} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Répartition par catégorie */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Répartition par catégorie</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { cat: 'Grand admis probable', color: 'bg-green-500', count: statsMMOPK.grandAdmisProbable },
            { cat: 'Grand admis possible', color: 'bg-lime-500', count: statsMMOPK.grandAdmisPossible },
            { cat: 'Oral probable', color: 'bg-blue-500', count: statsMMOPK.oralProbable },
            { cat: 'Passage incertain', color: 'bg-purple-500', count: statsMMOPK.passageIncertain },
            { cat: 'En difficulté', color: 'bg-red-500', count: statsMMOPK.enDifficulte },
            { cat: 'Compensation possible', color: 'bg-yellow-500', count: statsMMOPK.compensationPossible },
            { cat: 'Seconde chance recommandée', color: 'bg-orange-500', count: statsMMOPK.secondeChanceRecommandee },
            { cat: 'Seconde chance obligatoire', color: 'bg-red-600', count: statsMMOPK.secondeChanceObligatoire },
          ].map(item => (
            <div key={item.cat} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
              <div className={`w-4 h-4 rounded-full ${item.color}`}></div>
              <div className="flex-1 text-sm">{item.cat}</div>
              <div className="font-bold">{item.count}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tableau détaillé */}
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="p-4 border-b bg-gray-50">
          <h3 className="text-lg font-bold text-gray-800">Analyse détaillée par étudiant</h3>
          <p className="text-sm text-gray-500">Scénario : {scenarioS2} | Seuil grand admis : {seuil}/20</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-3 py-2 text-left">N° Étudiant</th>
                <th className="px-3 py-2 text-right">Moy S1</th>
                <th className="px-3 py-2 text-right">Santé S1</th>
                <th className="px-3 py-2 text-right">Projection</th>
                <th className="px-3 py-2 text-right">Écart seuil</th>
                <th className="px-3 py-2 text-center">Catégorie</th>
                <th className="px-3 py-2 text-left">Analyse</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {analyses.map((student, idx) => {
                const ecartSeuil = student.projectionActuelle - seuil;
                return (
                  <tr key={student.numero} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-3 py-2 font-mono">{student.numero}</td>
                    <td className="px-3 py-2 text-right">{student.moyenneSemestre.toFixed(2)}</td>
                    <td className={`px-3 py-2 text-right ${student.aMoyenneSante ? 'text-green-600' : 'text-red-600 font-semibold'}`}>
                      {student.moyenneSante.toFixed(2)}
                      {!student.aMoyenneSante && ' ⚠️'}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">{student.projectionActuelle.toFixed(2)}</td>
                    <td className={`px-3 py-2 text-right font-semibold ${ecartSeuil >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {ecartSeuil >= 0 ? '+' : ''}{ecartSeuil.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className="px-2 py-1 rounded text-xs font-semibold text-white"
                        style={{ backgroundColor: getCategorieColor(student.categorie) }}
                      >
                        {student.categorie}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-600 max-w-xs">{student.description}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section étudiants avec problème santé */}
      {statsMMOPK.problemesSante > 0 && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-bold text-red-600 mb-4">
            ⚠️ Analyse détaillée - Étudiants sans moyenne santé S1 ({statsMMOPK.problemesSante})
          </h3>

          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-red-800 font-medium mb-2">Rappel des règles :</p>
            <ul className="text-sm text-red-700 space-y-1 list-disc list-inside">
              <li>Pour candidater en MMOPK, il faut avoir la moyenne en santé sur l'année (S1+S2)</li>
              <li>La seconde chance permet de repasser les examens mais <strong>interdit la candidature MMOPK cette année</strong></li>
              <li>Sans seconde chance, il faut compenser au S2 avec une note suffisante</li>
            </ul>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-red-100">
                <tr>
                  <th className="px-3 py-2 text-left">N° Étudiant</th>
                  <th className="px-3 py-2 text-right">Santé S1</th>
                  <th className="px-3 py-2 text-right">Écart</th>
                  <th className="px-3 py-2 text-right">Objectif S2</th>
                  <th className="px-3 py-2 text-center">Faisabilité</th>
                  <th className="px-3 py-2 text-center">Recommandation</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {analyses
                  .filter(s => s.aProblemeSecondChance)
                  .sort((a, b) => b.moyenneSante - a.moyenneSante)
                  .map((student, idx) => {
                    const objectif = student.objectifSanteS2PourMoyenne;
                    let faisabilite, faisColor, recommandation;

                    if (objectif > 20) {
                      faisabilite = 'Impossible';
                      faisColor = 'bg-red-600';
                      recommandation = 'Seconde chance obligatoire';
                    } else if (objectif > 17) {
                      faisabilite = 'Quasi impossible';
                      faisColor = 'bg-red-500';
                      recommandation = 'Seconde chance fortement recommandée';
                    } else if (objectif > 15) {
                      faisabilite = 'Très difficile';
                      faisColor = 'bg-orange-500';
                      recommandation = 'Risque élevé, seconde chance conseillée';
                    } else if (objectif > 12) {
                      faisabilite = 'Difficile';
                      faisColor = 'bg-yellow-500';
                      recommandation = 'Possible avec efforts importants';
                    } else {
                      faisabilite = 'Faisable';
                      faisColor = 'bg-green-500';
                      recommandation = 'Compensation réaliste';
                    }

                    return (
                      <tr key={student.numero} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-3 py-2 font-mono">{student.numero}</td>
                        <td className="px-3 py-2 text-right text-red-600 font-semibold">{student.moyenneSante.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right text-red-500">-{(10 - student.moyenneSante).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {objectif > 20 ? '>20 ❌' : `${objectif.toFixed(1)}/20`}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span className={`px-2 py-1 rounded text-xs font-semibold text-white ${faisColor}`}>
                            {faisabilite}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs">{recommandation}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Résumé et recommandations */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-6 border border-indigo-200">
        <h3 className="text-lg font-bold text-indigo-800 mb-4">Résumé des prédictions (scénario {scenarioS2})</h3>
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-semibold text-indigo-700 mb-2">Chances MMOPK</h4>
            <ul className="text-sm space-y-2">
              <li className="flex justify-between">
                <span>Grand admis très probable :</span>
                <strong className="text-green-600">{statsMMOPK.grandAdmisProbable} étudiants</strong>
              </li>
              <li className="flex justify-between">
                <span>Grand admis possible (seuil bas) :</span>
                <strong className="text-lime-600">{statsMMOPK.grandAdmisPossible} étudiants</strong>
              </li>
              <li className="flex justify-between">
                <span>Oral probable :</span>
                <strong className="text-blue-600">{statsMMOPK.oralProbable} étudiants</strong>
              </li>
              <li className="flex justify-between border-t pt-2">
                <span>Total éligibles potentiels :</span>
                <strong>{statsMMOPK.grandAdmisProbable + statsMMOPK.grandAdmisPossible + statsMMOPK.oralProbable} étudiants</strong>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-red-700 mb-2">Points d'attention</h4>
            <ul className="text-sm space-y-2">
              <li className="flex justify-between">
                <span>Problème santé S1 :</span>
                <strong className="text-orange-600">{statsMMOPK.problemesSante} étudiants</strong>
              </li>
              <li className="flex justify-between">
                <span>Seconde chance recommandée/obligatoire :</span>
                <strong className="text-red-600">{statsMMOPK.secondeChanceObligatoire + statsMMOPK.secondeChanceRecommandee} étudiants</strong>
              </li>
              <li className="flex justify-between">
                <span>Compensation S2 possible :</span>
                <strong className="text-yellow-600">{statsMMOPK.compensationPossible} étudiants</strong>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
