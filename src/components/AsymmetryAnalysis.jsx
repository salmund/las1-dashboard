import { useMemo } from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, ReferenceLine, BarChart, Bar, Legend
} from 'recharts';

export default function AsymmetryAnalysis({ students }) {
  const analysis = useMemo(() => {
    const active = students.filter(s => s.moyenneSemestre > 0);

    // Groupes d'étudiants
    const avecMoyenneSante = active.filter(s => s.aMoyenneSante);
    const avecMoyenneMajeure = active.filter(s => s.aMoyenneMajeure);
    const sansSante = active.filter(s => !s.aMoyenneSante);
    const sansMajeure = active.filter(s => !s.aMoyenneMajeure);

    // Parmi ceux qui ont la moyenne en santé, combien ont la moyenne en majeure ?
    const santeEtMajeure = avecMoyenneSante.filter(s => s.aMoyenneMajeure);
    const santeSansMajeure = avecMoyenneSante.filter(s => !s.aMoyenneMajeure);

    // Parmi ceux qui ont la moyenne en majeure, combien ont la moyenne en santé ?
    const majeureEtSante = avecMoyenneMajeure.filter(s => s.aMoyenneSante);
    const majeureSansSante = avecMoyenneMajeure.filter(s => !s.aMoyenneSante);

    // Calcul des moyennes conditionnelles
    const moyenneMajeureDesCeuxAvecSante = avecMoyenneSante.length > 0
      ? avecMoyenneSante.reduce((sum, s) => sum + s.moyenneMajeure, 0) / avecMoyenneSante.length
      : 0;

    const moyenneSanteDesCeuxAvecMajeure = avecMoyenneMajeure.length > 0
      ? avecMoyenneMajeure.reduce((sum, s) => sum + s.moyenneSante, 0) / avecMoyenneMajeure.length
      : 0;

    const moyenneMajeureDesCeuxSansSante = sansSante.length > 0
      ? sansSante.reduce((sum, s) => sum + s.moyenneMajeure, 0) / sansSante.length
      : 0;

    const moyenneSanteDesCeuxSansMajeure = sansMajeure.length > 0
      ? sansMajeure.reduce((sum, s) => sum + s.moyenneSante, 0) / sansMajeure.length
      : 0;

    // Probabilités conditionnelles
    const probMajeureQuandSante = avecMoyenneSante.length > 0
      ? (santeEtMajeure.length / avecMoyenneSante.length) * 100
      : 0;

    const probSanteQuandMajeure = avecMoyenneMajeure.length > 0
      ? (majeureEtSante.length / avecMoyenneMajeure.length) * 100
      : 0;

    // Quadrants
    const quadrants = {
      santePlusMajeurePlus: active.filter(s => s.aMoyenneSante && s.aMoyenneMajeure),
      santePlusMajeureMoins: active.filter(s => s.aMoyenneSante && !s.aMoyenneMajeure),
      santeMoinsMajeurePlus: active.filter(s => !s.aMoyenneSante && s.aMoyenneMajeure),
      santeMoinsMajeureMoins: active.filter(s => !s.aMoyenneSante && !s.aMoyenneMajeure),
    };

    // Analyse par matière santé
    const moyenneParMatiere = {
      psychologie: {
        avecMoyenneMajeure: avecMoyenneMajeure.reduce((sum, s) => sum + (s.psychologie ?? 0), 0) / avecMoyenneMajeure.length,
        sansMoyenneMajeure: sansMajeure.length > 0 ? sansMajeure.reduce((sum, s) => sum + (s.psychologie ?? 0), 0) / sansMajeure.length : 0,
      },
      anatomieHumaine: {
        avecMoyenneMajeure: avecMoyenneMajeure.reduce((sum, s) => sum + (s.anatomieHumaine ?? 0), 0) / avecMoyenneMajeure.length,
        sansMoyenneMajeure: sansMajeure.length > 0 ? sansMajeure.reduce((sum, s) => sum + (s.anatomieHumaine ?? 0), 0) / sansMajeure.length : 0,
      },
      biologieCellulaire: {
        avecMoyenneMajeure: avecMoyenneMajeure.reduce((sum, s) => sum + (s.biologieCellulaire ?? 0), 0) / avecMoyenneMajeure.length,
        sansMoyenneMajeure: sansMajeure.length > 0 ? sansMajeure.reduce((sum, s) => sum + (s.biologieCellulaire ?? 0), 0) / sansMajeure.length : 0,
      },
    };

    return {
      total: active.length,
      avecMoyenneSante,
      avecMoyenneMajeure,
      santeEtMajeure,
      santeSansMajeure,
      majeureEtSante,
      majeureSansSante,
      moyenneMajeureDesCeuxAvecSante,
      moyenneSanteDesCeuxAvecMajeure,
      moyenneMajeureDesCeuxSansSante,
      moyenneSanteDesCeuxSansMajeure,
      probMajeureQuandSante,
      probSanteQuandMajeure,
      quadrants,
      moyenneParMatiere,
      asymetrie: probMajeureQuandSante - probSanteQuandMajeure,
    };
  }, [students]);

  // Données pour le scatter plot avec quadrants
  const scatterData = useMemo(() => {
    return students
      .filter(s => s.moyenneSemestre > 0)
      .map(s => ({
        numero: s.numero,
        majeure: s.moyenneMajeure,
        sante: s.moyenneSante,
        quadrant: s.aMoyenneSante && s.aMoyenneMajeure ? 'Les deux ≥10'
          : s.aMoyenneSante ? 'Santé seule ≥10'
          : s.aMoyenneMajeure ? 'Majeure seule ≥10'
          : 'Aucune ≥10'
      }));
  }, [students]);

  // Données pour le bar chart comparatif
  const comparisonData = [
    {
      name: 'Si moyenne santé',
      tauxMajeure: analysis.probMajeureQuandSante,
    },
    {
      name: 'Si moyenne majeure',
      tauxSante: analysis.probSanteQuandMajeure,
    },
  ];

  const quadrantColors = {
    'Les deux ≥10': '#22c55e',
    'Santé seule ≥10': '#eab308',
    'Majeure seule ≥10': '#f97316',
    'Aucune ≥10': '#ef4444',
  };

  return (
    <div className="space-y-6">
      {/* Titre et explication */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl p-6 text-white">
        <h2 className="text-2xl font-bold mb-2">Analyse de l'asymétrie Majeure / Santé</h2>
        <p className="opacity-90">
          Étude de la relation non-symétrique entre les performances en majeure humanité et en mineure santé
        </p>
      </div>

      {/* Constat principal */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Le constat</h3>
        <div className="grid md:grid-cols-2 gap-6">
          <div className={`p-4 rounded-lg ${analysis.probMajeureQuandSante > 70 ? 'bg-green-50 border-2 border-green-200' : 'bg-yellow-50 border-2 border-yellow-200'}`}>
            <div className="text-4xl font-bold text-green-700 mb-2">
              {analysis.probMajeureQuandSante.toFixed(0)}%
            </div>
            <p className="text-sm text-green-800">
              des étudiants avec la moyenne en <strong>santé</strong> ont aussi la moyenne en <strong>majeure</strong>
            </p>
            <p className="text-xs text-green-600 mt-2">
              ({analysis.santeEtMajeure.length} sur {analysis.avecMoyenneSante.length} étudiants)
            </p>
          </div>

          <div className={`p-4 rounded-lg ${analysis.probSanteQuandMajeure > 50 ? 'bg-green-50 border-2 border-green-200' : 'bg-red-50 border-2 border-red-200'}`}>
            <div className="text-4xl font-bold text-red-700 mb-2">
              {analysis.probSanteQuandMajeure.toFixed(0)}%
            </div>
            <p className="text-sm text-red-800">
              des étudiants avec la moyenne en <strong>majeure</strong> ont aussi la moyenne en <strong>santé</strong>
            </p>
            <p className="text-xs text-red-600 mt-2">
              ({analysis.majeureEtSante.length} sur {analysis.avecMoyenneMajeure.length} étudiants)
            </p>
          </div>
        </div>

        <div className="mt-6 p-4 bg-purple-50 rounded-lg border border-purple-200">
          <div className="flex items-center gap-3">
            <span className="text-3xl">📊</span>
            <div>
              <div className="font-bold text-purple-800">
                Asymétrie de {Math.abs(analysis.asymetrie).toFixed(0)} points
              </div>
              <p className="text-sm text-purple-700">
                {analysis.asymetrie > 0
                  ? "Être bon en santé prédit mieux la réussite en majeure que l'inverse"
                  : "Être bon en majeure prédit mieux la réussite en santé que l'inverse"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quadrants */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Répartition en quadrants</h3>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 bg-green-100 rounded-lg text-center border-2 border-green-300">
              <div className="text-3xl font-bold text-green-700">{analysis.quadrants.santePlusMajeurePlus.length}</div>
              <div className="text-sm text-green-800 font-medium">Santé ≥10 ET Majeure ≥10</div>
              <div className="text-xs text-green-600 mt-1">Les "complets"</div>
            </div>
            <div className="p-4 bg-yellow-100 rounded-lg text-center border-2 border-yellow-300">
              <div className="text-3xl font-bold text-yellow-700">{analysis.quadrants.santePlusMajeureMoins.length}</div>
              <div className="text-sm text-yellow-800 font-medium">Santé ≥10 MAIS Majeure {'<'}10</div>
              <div className="text-xs text-yellow-600 mt-1">Profil "scientifique"</div>
            </div>
            <div className="p-4 bg-orange-100 rounded-lg text-center border-2 border-orange-300">
              <div className="text-3xl font-bold text-orange-700">{analysis.quadrants.santeMoinsMajeurePlus.length}</div>
              <div className="text-sm text-orange-800 font-medium">Majeure ≥10 MAIS Santé {'<'}10</div>
              <div className="text-xs text-orange-600 mt-1">Profil "littéraire"</div>
            </div>
            <div className="p-4 bg-red-100 rounded-lg text-center border-2 border-red-300">
              <div className="text-3xl font-bold text-red-700">{analysis.quadrants.santeMoinsMajeureMoins.length}</div>
              <div className="text-sm text-red-800 font-medium">Santé {'<'}10 ET Majeure {'<'}10</div>
              <div className="text-xs text-red-600 mt-1">En difficulté</div>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={250}>
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="majeure"
                name="Majeure"
                domain={[0, 20]}
                label={{ value: 'Majeure', position: 'bottom', offset: 0 }}
              />
              <YAxis
                type="number"
                dataKey="sante"
                name="Santé"
                domain={[0, 20]}
                label={{ value: 'Santé', angle: -90, position: 'insideLeft' }}
              />
              <Tooltip formatter={(value) => value.toFixed(2)} />
              <ReferenceLine x={10} stroke="#666" strokeDasharray="5 5" />
              <ReferenceLine y={10} stroke="#666" strokeDasharray="5 5" />
              <Scatter data={scatterData}>
                {scatterData.map((entry, index) => (
                  <Cell key={index} fill={quadrantColors[entry.quadrant]} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Interprétation */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Interprétation</h3>

        <div className="space-y-4">
          <div className="p-4 bg-orange-50 rounded-lg border border-orange-200">
            <h4 className="font-bold text-orange-800 mb-2">Le groupe "Majeure seule" ({analysis.quadrants.santeMoinsMajeurePlus.length} étudiants)</h4>
            <p className="text-sm text-orange-700 mb-2">
              Ces étudiants réussissent bien en humanités mais peinent en matières scientifiques de santé.
              C'est le groupe le plus à risque pour MMOPK.
            </p>
            <div className="text-xs text-orange-600">
              Moyenne majeure : <strong>{(analysis.quadrants.santeMoinsMajeurePlus.reduce((s, e) => s + e.moyenneMajeure, 0) / (analysis.quadrants.santeMoinsMajeurePlus.length || 1)).toFixed(2)}</strong> |
              Moyenne santé : <strong>{(analysis.quadrants.santeMoinsMajeurePlus.reduce((s, e) => s + e.moyenneSante, 0) / (analysis.quadrants.santeMoinsMajeurePlus.length || 1)).toFixed(2)}</strong>
            </div>
          </div>

          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <h4 className="font-bold text-green-800 mb-2">Le groupe "Complet" ({analysis.quadrants.santePlusMajeurePlus.length} étudiants)</h4>
            <p className="text-sm text-green-700 mb-2">
              Profil polyvalent, à l'aise dans les deux domaines. Ce sont les meilleurs candidats pour MMOPK.
            </p>
            <div className="text-xs text-green-600">
              Moyenne majeure : <strong>{(analysis.quadrants.santePlusMajeurePlus.reduce((s, e) => s + e.moyenneMajeure, 0) / (analysis.quadrants.santePlusMajeurePlus.length || 1)).toFixed(2)}</strong> |
              Moyenne santé : <strong>{(analysis.quadrants.santePlusMajeurePlus.reduce((s, e) => s + e.moyenneSante, 0) / (analysis.quadrants.santePlusMajeurePlus.length || 1)).toFixed(2)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Analyse par matière santé */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Détail par matière santé</h3>
        <p className="text-sm text-gray-600 mb-4">
          Comparaison des notes en santé entre ceux qui ont la moyenne en majeure et ceux qui ne l'ont pas
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-4 py-2 text-left">Matière</th>
                <th className="px-4 py-2 text-right">Coef.</th>
                <th className="px-4 py-2 text-right">Moy. si Majeure ≥10</th>
                <th className="px-4 py-2 text-right">Moy. si Majeure {'<'}10</th>
                <th className="px-4 py-2 text-right">Écart</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              <tr>
                <td className="px-4 py-2 font-medium">Psychologie médicale</td>
                <td className="px-4 py-2 text-right text-gray-500">1</td>
                <td className="px-4 py-2 text-right">{analysis.moyenneParMatiere.psychologie.avecMoyenneMajeure.toFixed(2)}</td>
                <td className="px-4 py-2 text-right">{analysis.moyenneParMatiere.psychologie.sansMoyenneMajeure.toFixed(2)}</td>
                <td className={`px-4 py-2 text-right font-semibold ${analysis.moyenneParMatiere.psychologie.avecMoyenneMajeure > analysis.moyenneParMatiere.psychologie.sansMoyenneMajeure ? 'text-green-600' : 'text-red-600'}`}>
                  {(analysis.moyenneParMatiere.psychologie.avecMoyenneMajeure - analysis.moyenneParMatiere.psychologie.sansMoyenneMajeure).toFixed(2)}
                </td>
              </tr>
              <tr className="bg-gray-50">
                <td className="px-4 py-2 font-medium">Anatomie Humaine</td>
                <td className="px-4 py-2 text-right text-gray-500">2.5</td>
                <td className="px-4 py-2 text-right">{analysis.moyenneParMatiere.anatomieHumaine.avecMoyenneMajeure.toFixed(2)}</td>
                <td className="px-4 py-2 text-right">{analysis.moyenneParMatiere.anatomieHumaine.sansMoyenneMajeure.toFixed(2)}</td>
                <td className={`px-4 py-2 text-right font-semibold ${analysis.moyenneParMatiere.anatomieHumaine.avecMoyenneMajeure > analysis.moyenneParMatiere.anatomieHumaine.sansMoyenneMajeure ? 'text-green-600' : 'text-red-600'}`}>
                  {(analysis.moyenneParMatiere.anatomieHumaine.avecMoyenneMajeure - analysis.moyenneParMatiere.anatomieHumaine.sansMoyenneMajeure).toFixed(2)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-medium">Biologie Cellulaire</td>
                <td className="px-4 py-2 text-right text-gray-500">2.5</td>
                <td className="px-4 py-2 text-right">{analysis.moyenneParMatiere.biologieCellulaire.avecMoyenneMajeure.toFixed(2)}</td>
                <td className="px-4 py-2 text-right">{analysis.moyenneParMatiere.biologieCellulaire.sansMoyenneMajeure.toFixed(2)}</td>
                <td className={`px-4 py-2 text-right font-semibold ${analysis.moyenneParMatiere.biologieCellulaire.avecMoyenneMajeure > analysis.moyenneParMatiere.biologieCellulaire.sansMoyenneMajeure ? 'text-green-600' : 'text-red-600'}`}>
                  {(analysis.moyenneParMatiere.biologieCellulaire.avecMoyenneMajeure - analysis.moyenneParMatiere.biologieCellulaire.sansMoyenneMajeure).toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>Observation :</strong> L'anatomie humaine et la biologie cellulaire (coef. 2.5 chacune) sont les matières qui pèsent le plus
            dans la moyenne santé. Ce sont aussi souvent les plus difficiles pour les profils "littéraires".
          </p>
        </div>
      </div>

      {/* Liste des étudiants "Majeure seule" */}
      {analysis.quadrants.santeMoinsMajeurePlus.length > 0 && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-bold text-orange-600 mb-4">
            Détail : Profil "Littéraire" - Majeure ≥10 mais Santé {'<'}10 ({analysis.quadrants.santeMoinsMajeurePlus.length})
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            Ces étudiants ont de bons résultats en humanités mais doivent renforcer leurs matières scientifiques pour MMOPK.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-orange-100">
                <tr>
                  <th className="px-3 py-2 text-left">N° Étudiant</th>
                  <th className="px-3 py-2 text-right">Majeure</th>
                  <th className="px-3 py-2 text-right">Santé</th>
                  <th className="px-3 py-2 text-right">Psycho</th>
                  <th className="px-3 py-2 text-right">Anat. Hum.</th>
                  <th className="px-3 py-2 text-right">Bio. Cell.</th>
                  <th className="px-3 py-2 text-center">Point faible</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {analysis.quadrants.santeMoinsMajeurePlus
                  .sort((a, b) => b.moyenneMajeure - a.moyenneMajeure)
                  .map((student, idx) => {
                    const minNote = Math.min(student.psychologie ?? 0, student.anatomieHumaine ?? 0, student.biologieCellulaire ?? 0);
                    const pointFaible = (student.biologieCellulaire ?? 0) === minNote ? 'Bio. Cell.'
                      : (student.anatomieHumaine ?? 0) === minNote ? 'Anat. Hum.' : 'Psychologie';

                    return (
                      <tr key={student.numero} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-3 py-2 font-mono">{student.numero}</td>
                        <td className="px-3 py-2 text-right text-green-600 font-semibold">{student.moyenneMajeure.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right text-red-600 font-semibold">{student.moyenneSante.toFixed(2)}</td>
                        <td className={`px-3 py-2 text-right ${(student.psychologie ?? 0) < 10 ? 'text-red-500' : ''}`}>{student.psychologie != null ? student.psychologie.toFixed(2) : '-'}</td>
                        <td className={`px-3 py-2 text-right ${(student.anatomieHumaine ?? 0) < 10 ? 'text-red-500' : ''}`}>{student.anatomieHumaine != null ? student.anatomieHumaine.toFixed(2) : '-'}</td>
                        <td className={`px-3 py-2 text-right ${(student.biologieCellulaire ?? 0) < 10 ? 'text-red-500' : ''}`}>{student.biologieCellulaire != null ? student.biologieCellulaire.toFixed(2) : '-'}</td>
                        <td className="px-3 py-2 text-center">
                          <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-medium">
                            {pointFaible}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Conclusion */}
      <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-6 border border-purple-200">
        <h3 className="text-lg font-bold text-purple-800 mb-3">Conclusion de l'analyse</h3>
        <div className="space-y-3 text-sm text-purple-900">
          <p>
            <strong>1. Asymétrie confirmée :</strong> {analysis.probMajeureQuandSante.toFixed(0)}% des étudiants
            bons en santé sont aussi bons en majeure, mais seulement {analysis.probSanteQuandMajeure.toFixed(0)}%
            des bons en majeure le sont en santé.
          </p>
          <p>
            <strong>2. Profil à risque :</strong> {analysis.quadrants.santeMoinsMajeurePlus.length} étudiants
            ont un profil "littéraire" (majeure OK, santé KO). Ils représentent
            {((analysis.quadrants.santeMoinsMajeurePlus.length / analysis.total) * 100).toFixed(0)}% de la promo.
          </p>
          <p>
            <strong>3. Hypothèse :</strong> Les compétences pour réussir en santé (mémorisation, rigueur scientifique)
            semblent transférables à la majeure humanité. L'inverse est moins vrai : les compétences littéraires
            ne suffisent pas pour les matières scientifiques.
          </p>
          <p>
            <strong>4. Pour MMOPK :</strong> Seuls {analysis.avecMoyenneSante.length} étudiants sur {analysis.total} actifs
            ({((analysis.avecMoyenneSante.length / analysis.total) * 100).toFixed(0)}%) sont actuellement éligibles.
          </p>
        </div>
      </div>
    </div>
  );
}
