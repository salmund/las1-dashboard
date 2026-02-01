import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ScatterChart, Scatter, ZAxis, Cell, ReferenceLine, LineChart, Line, RadarChart,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, PieChart, Pie
} from 'recharts';

// Couleurs personnalisées
const COLORS = {
  primary: '#3b82f6',
  secondary: '#10b981',
  accent: '#8b5cf6',
  warning: '#f59e0b',
  danger: '#ef4444',
  gray: '#6b7280',
};

// Histogramme de distribution des notes
export function DistributionChart({ data, title, color = COLORS.primary }) {
  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="range" tick={{ fontSize: 12 }} />
          <YAxis allowDecimals={false} />
          <Tooltip
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
          />
          <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} name="Étudiants">
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.range.startsWith('10') || entry.range.startsWith('12') || entry.range.startsWith('14') || entry.range.startsWith('16') || entry.range.startsWith('18')
                  ? COLORS.secondary
                  : entry.range.startsWith('8-')
                    ? COLORS.warning
                    : COLORS.danger}
              />
            ))}
          </Bar>
          <ReferenceLine y={0} stroke="#000" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Scatter plot pour corrélation Majeure/Santé
export function CorrelationChart({ data, correlation }) {
  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold text-gray-800">Corrélation Majeure / Santé</h3>
        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${correlation > 0.5 ? 'bg-green-100 text-green-700' : correlation > 0.3 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
          r = {correlation}
        </span>
      </div>
      <ResponsiveContainer width="100%" height={350}>
        <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis
            type="number"
            dataKey="majeure"
            name="Majeure"
            domain={[0, 20]}
            label={{ value: 'Moyenne Majeure', position: 'bottom', offset: 0 }}
          />
          <YAxis
            type="number"
            dataKey="sante"
            name="Santé"
            domain={[0, 20]}
            label={{ value: 'Moyenne Santé', angle: -90, position: 'insideLeft' }}
          />
          <ZAxis type="number" dataKey="semestre" range={[60, 200]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
            formatter={(value, name) => [value.toFixed(2), name]}
          />
          <ReferenceLine x={10} stroke={COLORS.warning} strokeDasharray="5 5" label="Moyenne" />
          <ReferenceLine y={10} stroke={COLORS.warning} strokeDasharray="5 5" />
          <Scatter data={data} fill={COLORS.primary}>
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.majeure >= 10 && entry.sante >= 10 ? COLORS.secondary : entry.majeure >= 10 || entry.sante >= 10 ? COLORS.warning : COLORS.danger}
              />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      <div className="mt-4 flex gap-4 justify-center text-sm">
        <span className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500"></div> Les deux ≥ 10
        </span>
        <span className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-yellow-500"></div> Une seule ≥ 10
        </span>
        <span className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500"></div> Aucune ≥ 10
        </span>
      </div>
    </div>
  );
}

// Graphique comparatif des moyennes
export function ComparisonChart({ students }) {
  const data = students
    .filter(s => s.moyenneSemestre > 0)
    .sort((a, b) => b.moyenneSemestre - a.moyenneSemestre)
    .slice(0, 15)
    .map(s => ({
      numero: s.numero.slice(-4),
      majeure: s.moyenneMajeure,
      sante: s.moyenneSante,
      semestre: s.moyenneSemestre,
    }));

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4">Top 15 - Comparaison des moyennes</h3>
      <ResponsiveContainer width="100%" height={350}>
        <BarChart data={data} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis type="number" domain={[0, 20]} />
          <YAxis dataKey="numero" type="category" width={60} tick={{ fontSize: 11 }} />
          <Tooltip
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
          />
          <Legend />
          <Bar dataKey="majeure" fill={COLORS.primary} name="Majeure" radius={[0, 4, 4, 0]} />
          <Bar dataKey="sante" fill={COLORS.secondary} name="Santé" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Graphique radar pour un étudiant
export function StudentRadarChart({ student }) {
  if (!student) return null;

  const data = [
    { subject: 'UE1 Racines', value: student.ue1 || 0, fullMark: 20 },
    { subject: 'UE2 Culture', value: student.ue2 || 0, fullMark: 20 },
    { subject: 'UE3 Langues', value: student.ue3 || 0, fullMark: 20 },
    { subject: 'Psychologie', value: student.psychologie ?? 0, fullMark: 20 },
    { subject: 'Anat. Humaine', value: student.anatomieHumaine ?? 0, fullMark: 20 },
    { subject: 'Bio. Cell.', value: student.biologieCellulaire ?? 0, fullMark: 20 },
  ];

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4">Profil de l'étudiant {student.numero}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <RadarChart data={data}>
          <PolarGrid />
          <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11 }} />
          <PolarRadiusAxis angle={30} domain={[0, 20]} />
          <Radar
            name={student.numero}
            dataKey="value"
            stroke={COLORS.primary}
            fill={COLORS.primary}
            fillOpacity={0.5}
          />
          <Tooltip />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Pie chart pour répartition des résultats
export function ResultsPieChart({ stats }) {
  const data = [
    { name: 'Moyenne semestre', value: stats.avecMoyenneSemestre, color: COLORS.secondary },
    { name: 'Sous la moyenne', value: stats.etudiantsActifs - stats.avecMoyenneSemestre, color: COLORS.danger },
    { name: 'Absents', value: stats.etudiantsAbsents, color: COLORS.gray },
  ];

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4">Répartition des résultats</h3>
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={90}
            paddingAngle={5}
            dataKey="value"
            label={({ name, value }) => `${name}: ${value}`}
            labelLine={{ stroke: '#6b7280', strokeWidth: 1 }}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// Box plot simplifié (statistiques par matière)
export function SubjectStatsChart({ students }) {
  const activeStudents = students.filter(s => s.moyenneSemestre > 0);

  const calcStats = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const median = sorted[Math.floor(sorted.length * 0.5)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    return { mean: Math.round(mean * 100) / 100, q1, median, q3, min: sorted[0], max: sorted[sorted.length - 1] };
  };

  const data = [
    { name: 'Psychologie', ...calcStats(activeStudents.map(s => s.psychologie ?? 0)) },
    { name: 'Anat. Humaine', ...calcStats(activeStudents.map(s => s.anatomieHumaine ?? 0)) },
    { name: 'Bio. Cell.', ...calcStats(activeStudents.map(s => s.biologieCellulaire ?? 0)) },
    { name: 'Moy. Majeure', ...calcStats(activeStudents.map(s => s.moyenneMajeure)) },
    { name: 'Moy. Santé', ...calcStats(activeStudents.map(s => s.moyenneSante)) },
  ];

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4">Statistiques par matière</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
          <YAxis domain={[0, 20]} />
          <Tooltip
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
            formatter={(value) => value.toFixed(2)}
          />
          <Legend />
          <Bar dataKey="mean" fill={COLORS.primary} name="Moyenne" radius={[4, 4, 0, 0]} />
          <Bar dataKey="median" fill={COLORS.accent} name="Médiane" radius={[4, 4, 0, 0]} />
          <ReferenceLine y={10} stroke={COLORS.warning} strokeDasharray="5 5" label={{ value: 'Seuil 10', position: 'right' }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
