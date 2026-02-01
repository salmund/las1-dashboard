import { useState, useMemo, useRef } from 'react';
import { getStudentsData, getStatistics, getDistributionData, getCorrelationData, calculateCorrelation } from './data/students';
import StatCard from './components/StatCard';
import StudentTable from './components/StudentTable';
import StudentDetail from './components/StudentDetail';
import ExportButton from './components/ExportButton';
import MMOPKSimulator from './components/MMOPKSimulator';
import AsymmetryAnalysis from './components/AsymmetryAnalysis';
import GlobalRanking from './components/GlobalRanking';
import PredictiveSimulator from './components/PredictiveSimulator';
import MonteCarloSimulator from './components/MonteCarloSimulator';
import SubjectComparison from './components/SubjectComparison';
import { StudentNamesProvider, useStudentNames } from './context/StudentNamesContext';
import {
  DistributionChart,
  CorrelationChart,
  ComparisonChart,
  ResultsPieChart,
  SubjectStatsChart
} from './components/Charts';
import {
  LayoutDashboard, Users, Trophy, Stethoscope, TrendingUp, Dice5,
  BookOpen, ArrowLeftRight, BarChart3, FlaskConical, ChevronLeft, ChevronRight,
  Download, Upload, UserCheck
} from 'lucide-react';

function App() {
  return (
    <StudentNamesProvider>
      <AppContent />
    </StudentNamesProvider>
  );
}

function AppContent() {
  const { getName, exportNames, importNames, filledCount } = useStudentNames();
  const importRef = useRef(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const count = await importNames(file);
      alert(`${count} nom(s) importes avec succes`);
    } catch (err) {
      alert(`Erreur: ${err.message}`);
    }
    e.target.value = '';
  };

  const students = useMemo(() => getStudentsData(), []);
  const stats = useMemo(() => getStatistics(students), [students]);
  const distributionSemestre = useMemo(() => getDistributionData(students, 'moyenneSemestre'), [students]);
  const distributionSante = useMemo(() => getDistributionData(students, 'moyenneSante'), [students]);
  const distributionMajeure = useMemo(() => getDistributionData(students, 'moyenneMajeure'), [students]);
  const correlationData = useMemo(() => getCorrelationData(students), [students]);
  const correlation = useMemo(() => calculateCorrelation(students), [students]);

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Etudiants', icon: Users },
    { id: 'global', label: 'Classement Global', icon: Trophy },
    { id: 'mmopk', label: 'MMOPK', icon: Stethoscope },
    { id: 'predictions', label: 'Predictions', icon: TrendingUp },
    { id: 'montecarlo', label: 'Monte-Carlo', icon: Dice5 },
    { id: 'subjects', label: 'Matieres', icon: BookOpen },
    { id: 'asymmetry', label: 'Asymetrie', icon: ArrowLeftRight },
    { id: 'distributions', label: 'Distributions', icon: BarChart3 },
    { id: 'analysis', label: 'Analyses', icon: FlaskConical },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full z-40 bg-white border-r border-slate-200 flex flex-col transition-all duration-300 ${sidebarCollapsed ? 'w-16' : 'w-56'}`}>
        {/* Logo area */}
        <div className="px-4 py-5 border-b border-slate-200">
          {!sidebarCollapsed && (
            <div>
              <h1 className="text-base font-bold text-slate-800 leading-tight">LAS1 Humanite</h1>
              <p className="text-xs text-slate-400 mt-0.5">Semestre 1 — 33 etudiants</p>
            </div>
          )}
          {sidebarCollapsed && (
            <div className="text-center">
              <span className="text-base font-black text-blue-600">L1</span>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                title={sidebarCollapsed ? tab.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon size={18} className={isActive ? 'text-blue-600' : 'text-slate-400'} />
                {!sidebarCollapsed && <span>{tab.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Names management + collapse toggle */}
        <div className="border-t border-slate-200 px-2 py-3 space-y-1">
          {!sidebarCollapsed && (
            <>
              <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-500">
                <UserCheck size={14} />
                <span>{filledCount} nom(s) enregistre(s)</span>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={exportNames}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors"
                  title="Exporter les noms en JSON"
                >
                  <Download size={13} />
                  <span>Exporter</span>
                </button>
                <button
                  onClick={() => importRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors"
                  title="Importer des noms depuis un JSON"
                >
                  <Upload size={13} />
                  <span>Importer</span>
                </button>
                <input ref={importRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
              </div>
              <ExportButton
                targetId="main-content"
                filename={`LAS1_${activeTab}`}
                stats={stats}
                students={students}
              />
            </>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-colors"
          >
            {sidebarCollapsed ? <ChevronRight size={16} /> : <><ChevronLeft size={16} /><span>Reduire</span></>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main
        id="main-content"
        className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? 'ml-16' : 'ml-56'}`}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-sm border-b border-slate-200 px-6 py-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              {tabs.find(t => t.id === activeTab)?.label}
            </h2>
          </div>
          <div className="text-xs text-slate-400">
            {stats.etudiantsActifs} actifs / {stats.totalEtudiants} inscrits
          </div>
        </header>

        <div className="p-6 max-w-7xl mx-auto">
        {/* Dashboard */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              <StatCard
                title="Etudiants actifs"
                value={stats.etudiantsActifs}
                subtitle={`sur ${stats.totalEtudiants} inscrits`}
                color="blue"
              />
              <StatCard
                title="Moyenne semestre"
                value={stats.avecMoyenneSemestre}
                subtitle={`${Math.round(stats.avecMoyenneSemestre / stats.etudiantsActifs * 100)}% de reussite`}
                color="green"
              />
              <StatCard
                title="Moyenne majeure"
                value={stats.avecMoyenneMajeure}
                subtitle="etudiants >= 10"
                color="purple"
              />
              <StatCard
                title="Moyenne sante"
                value={stats.avecMoyenneSante}
                subtitle="etudiants >= 10"
                color="orange"
              />
              <StatCard
                title="Absents/Defaillants"
                value={stats.etudiantsAbsents}
                subtitle="0 a tous les examens"
                color="red"
              />
            </div>

            {/* Statistiques detaillees */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Moyenne Semestre</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Moyenne</span>
                    <span className="font-semibold">{stats.statsSemestre.moyenne}/20</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Mediane</span>
                    <span className="font-semibold">{stats.statsSemestre.mediane}/20</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Ecart-type</span>
                    <span className="font-semibold">{stats.statsSemestre.ecartType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Min - Max</span>
                    <span className="font-semibold">{stats.statsSemestre.min} - {stats.statsSemestre.max}</span>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t">
                  <p className="text-xs text-gray-500">
                    Formule : 80% Majeure + 20% Sante
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Majeure Humanite (80%)</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Moyenne</span>
                    <span className="font-semibold">{stats.statsMajeure.moyenne}/20</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Mediane</span>
                    <span className="font-semibold">{stats.statsMajeure.mediane}/20</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Ecart-type</span>
                    <span className="font-semibold">{stats.statsMajeure.ecartType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Min - Max</span>
                    <span className="font-semibold">{stats.statsMajeure.min} - {stats.statsMajeure.max}</span>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t">
                  <p className="text-xs text-gray-500">
                    4 UE a coefficients egaux
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Mineure Sante (20%)</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Moyenne</span>
                    <span className="font-semibold">{stats.statsSante.moyenne}/20</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Mediane</span>
                    <span className="font-semibold">{stats.statsSante.mediane}/20</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Ecart-type</span>
                    <span className="font-semibold">{stats.statsSante.ecartType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Min - Max</span>
                    <span className="font-semibold">{stats.statsSante.min} - {stats.statsSante.max}</span>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t">
                  <p className="text-xs text-gray-500">
                    Psycho (coef 1) + Bio (coef 2.5) + Anat (coef 2.5)
                  </p>
                </div>
              </div>
            </div>

            {/* Alerte MMOPK */}
            {(() => {
              const studentsAtRisk = students.filter(s => s.moyenneSemestre > 0 && !s.aMoyenneSante);
              if (studentsAtRisk.length === 0) return null;
              return (
                <div className="bg-gradient-to-r from-red-500 to-orange-500 rounded-xl shadow-lg p-6 text-white">
                  <div className="flex items-start gap-4">
                    <div className="text-4xl">&#9888;&#65039;</div>
                    <div className="flex-1">
                      <h3 className="text-xl font-bold mb-2">Alerte Candidature MMOPK</h3>
                      <p className="mb-3">
                        <strong>{studentsAtRisk.length} etudiant(s)</strong> n'ont pas la moyenne en mineure sante au S1.
                      </p>
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        <div className="bg-white/20 rounded-lg p-3">
                          <div className="font-semibold mb-1">Option 1 : Seconde chance</div>
                          <p className="opacity-90">Repasser les examens sante, mais <span className="underline font-semibold">interdit la candidature MMOPK cette annee</span></p>
                        </div>
                        <div className="bg-white/20 rounded-lg p-3">
                          <div className="font-semibold mb-1">Option 2 : Prendre le risque</div>
                          <p className="opacity-90">Esperer compenser au S2 avec une excellente moyenne sante <span className="font-semibold">(strategie risquee)</span></p>
                        </div>
                      </div>
                      <p className="text-sm mt-3 bg-black/20 rounded p-2">
                        Pour candidater en MMOPK, il faut avoir la moyenne en sante sur l'annee (S1+S2) sans passer par la seconde chance.
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Graphiques principaux */}
            <div className="grid lg:grid-cols-2 gap-6">
              <ResultsPieChart stats={stats} />
              <CorrelationChart data={correlationData} correlation={correlation} />
            </div>

            {/* Top 10 etudiants */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">Top 10 - Classement Semestre</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="px-4 py-2 text-left">Rang</th>
                      <th className="px-4 py-2 text-left">N° Etudiant</th>
                      <th className="px-4 py-2 text-right">Majeure</th>
                      <th className="px-4 py-2 text-right">Sante</th>
                      <th className="px-4 py-2 text-right">Semestre</th>
                      <th className="px-4 py-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students
                      .filter(s => s.moyenneSemestre > 0)
                      .sort((a, b) => b.moyenneSemestre - a.moyenneSemestre)
                      .slice(0, 10)
                      .map((student, idx) => (
                        <tr key={student.numero} className={idx % 2 === 0 ? 'bg-gray-50' : ''}>
                          <td className="px-4 py-2 font-bold text-blue-600">{idx + 1}</td>
                          <td className="px-4 py-2">
                            <span className="font-mono text-sm">{student.numero}</span>
                            {getName(student.numero) && (
                              <span className="ml-2 text-sm text-gray-600">{getName(student.numero)}</span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-right">{student.moyenneMajeure.toFixed(2)}</td>
                          <td className="px-4 py-2 text-right">{student.moyenneSante.toFixed(2)}</td>
                          <td className="px-4 py-2 text-right font-semibold text-green-600">
                            {student.moyenneSemestre.toFixed(2)}
                          </td>
                          <td className="px-4 py-2 text-center">
                            <button
                              onClick={() => setSelectedStudent(student)}
                              className="text-blue-500 hover:text-blue-700 text-sm"
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Liste des etudiants */}
        {activeTab === 'students' && (
          <div className="space-y-6">
            <StudentTable students={students} />

            {/* Clickable student cards */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {students
                .filter(s => s.moyenneSemestre > 0)
                .sort((a, b) => b.moyenneSemestre - a.moyenneSemestre)
                .map(student => (
                  <div
                    key={student.numero}
                    onClick={() => setSelectedStudent(student)}
                    className="bg-white rounded-xl shadow-md p-4 cursor-pointer hover:shadow-lg transition-all hover:-translate-y-1"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="text-xs text-gray-500">N° {student.numero}</div>
                        {getName(student.numero) && (
                          <div className="text-sm font-medium text-gray-700 truncate max-w-[140px]">{getName(student.numero)}</div>
                        )}
                        <div className="text-2xl font-bold text-gray-800">
                          #{student.classementSemestre}
                        </div>
                      </div>
                      <div className={`px-2 py-1 rounded text-sm font-semibold ${
                        student.aMoyenneSemestre ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {student.moyenneSemestre.toFixed(2)}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-gray-500">Majeure:</span>
                        <span className={`ml-1 font-medium ${student.aMoyenneMajeure ? 'text-green-600' : 'text-red-600'}`}>
                          {student.moyenneMajeure.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">Sante:</span>
                        <span className={`ml-1 font-medium ${student.aMoyenneSante ? 'text-green-600' : 'text-red-600'}`}>
                          {student.moyenneSante.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Classement Global */}
        {activeTab === 'global' && (
          <GlobalRanking lasStudents={students} />
        )}

        {/* Simulations MMOPK */}
        {activeTab === 'mmopk' && (
          <MMOPKSimulator students={students} stats={stats} />
        )}

        {/* Predictions */}
        {activeTab === 'predictions' && (
          <PredictiveSimulator lasStudents={students} />
        )}

        {/* Simulation Monte-Carlo */}
        {activeTab === 'montecarlo' && (
          <MonteCarloSimulator lasStudents={students} />
        )}

        {/* Comparaison des matieres */}
        {activeTab === 'subjects' && (
          <SubjectComparison />
        )}

        {/* Analyse Asymetrie */}
        {activeTab === 'asymmetry' && (
          <AsymmetryAnalysis students={students} />
        )}

        {/* Distributions */}
        {activeTab === 'distributions' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              <DistributionChart
                data={distributionSemestre}
                title="Distribution des moyennes du semestre"
              />
              <DistributionChart
                data={distributionMajeure}
                title="Distribution des moyennes de la majeure"
              />
            </div>
            <div className="grid lg:grid-cols-2 gap-6">
              <DistributionChart
                data={distributionSante}
                title="Distribution des moyennes sante"
              />
              <SubjectStatsChart students={students} />
            </div>
          </div>
        )}

        {/* Analyses */}
        {activeTab === 'analysis' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              <CorrelationChart data={correlationData} correlation={correlation} />
              <ComparisonChart students={students} />
            </div>

            {/* Insights */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">Insights statistiques</h3>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-semibold text-blue-800 mb-2">Correlation Majeure/Sante</h4>
                    <p className="text-sm text-blue-700">
                      Le coefficient de correlation de Pearson est de <strong>{correlation}</strong>.
                      {correlation > 0.7 && " Il y a une forte correlation positive entre les performances en majeure et en sante."}
                      {correlation > 0.4 && correlation <= 0.7 && " Il y a une correlation moderee entre les deux domaines."}
                      {correlation <= 0.4 && " La correlation est faible, les performances dans les deux domaines sont relativement independantes."}
                    </p>
                  </div>

                  <div className="p-4 bg-green-50 rounded-lg">
                    <h4 className="font-semibold text-green-800 mb-2">Taux de reussite</h4>
                    <p className="text-sm text-green-700">
                      <strong>{Math.round(stats.avecMoyenneSemestre / stats.etudiantsActifs * 100)}%</strong> des etudiants actifs
                      ont obtenu la moyenne au semestre.
                      <strong> {stats.avecMoyenneMajeure}</strong> ont la moyenne en majeure et
                      <strong> {stats.avecMoyenneSante}</strong> en sante.
                    </p>
                  </div>

                  <div className="p-4 bg-purple-50 rounded-lg">
                    <h4 className="font-semibold text-purple-800 mb-2">Ecart-types</h4>
                    <p className="text-sm text-purple-700">
                      L'ecart-type en sante ({stats.statsSante.ecartType}) est
                      {stats.statsSante.ecartType > stats.statsMajeure.ecartType ? ' plus eleve' : ' plus faible'}
                      qu'en majeure ({stats.statsMajeure.ecartType}), indiquant une
                      {stats.statsSante.ecartType > stats.statsMajeure.ecartType ? ' plus grande' : ' moindre'}
                      dispersion des notes.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-orange-50 rounded-lg">
                    <h4 className="font-semibold text-orange-800 mb-2">Impact de la sante</h4>
                    <p className="text-sm text-orange-700">
                      La mineure sante (20%) a un impact significatif sur le classement final.
                      Les etudiants avec une bonne moyenne en sante gagnent en moyenne
                      <strong> {((stats.statsSante.max - stats.statsSante.min) * 0.2).toFixed(1)} points</strong> d'ecart
                      par rapport aux plus faibles.
                    </p>
                  </div>

                  <div className="p-4 bg-red-50 rounded-lg">
                    <h4 className="font-semibold text-red-800 mb-2">Points d'attention</h4>
                    <p className="text-sm text-red-700">
                      <strong>{stats.etudiantsAbsents}</strong> etudiants sont defaillants (0 partout).
                      <strong> {stats.etudiantsActifs - stats.avecMoyenneSemestre}</strong> etudiants actifs
                      n'ont pas la moyenne au semestre.
                    </p>
                  </div>

                  <div className="p-4 bg-gray-50 rounded-lg">
                    <h4 className="font-semibold text-gray-800 mb-2">Mediane vs Moyenne</h4>
                    <p className="text-sm text-gray-700">
                      La mediane ({stats.statsSemestre.mediane}) est
                      {stats.statsSemestre.mediane > stats.statsSemestre.moyenne ? ' superieure' : ' inferieure'}
                      a la moyenne ({stats.statsSemestre.moyenne}), ce qui indique une distribution
                      {stats.statsSemestre.mediane > stats.statsSemestre.moyenne ? ' legerement tiree vers le bas' : ' legerement tiree vers le haut'}.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Section etudiants a risque MMOPK */}
            {(() => {
              const studentsAtRisk = students
                .filter(s => s.moyenneSemestre > 0 && !s.aMoyenneSante)
                .sort((a, b) => b.moyenneSante - a.moyenneSante);

              if (studentsAtRisk.length === 0) return null;

              return (
                <div className="bg-white rounded-xl shadow-lg p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-2xl">&#9888;&#65039;</span>
                    <h3 className="text-lg font-bold text-red-600">
                      Etudiants a risque pour MMOPK ({studentsAtRisk.length})
                    </h3>
                  </div>

                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                    <p className="text-sm text-red-800">
                      Ces etudiants n'ont pas la moyenne en sante au S1. Ils doivent choisir entre :
                    </p>
                    <ul className="text-sm text-red-700 mt-2 space-y-1 list-disc list-inside">
                      <li><strong>Seconde chance :</strong> Repasser les examens — Pas de candidature MMOPK cette annee</li>
                      <li><strong>Parier sur le S2 :</strong> Obtenir une excellente note en sante au S2 pour compenser (risque)</li>
                    </ul>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-red-100">
                        <tr>
                          <th className="px-3 py-2 text-left">N° Etudiant</th>
                          <th className="px-3 py-2 text-right">Sante S1</th>
                          <th className="px-3 py-2 text-right">Ecart</th>
                          <th className="px-3 py-2 text-right">Objectif S2</th>
                          <th className="px-3 py-2 text-center">Difficulte</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {studentsAtRisk.map((student, idx) => {
                          const ecart = 10 - student.moyenneSante;
                          const objectifS2 = Math.min(20, 10 + ecart);
                          const difficulte = objectifS2 >= 16 ? 'Tres difficile' : objectifS2 >= 13 ? 'Difficile' : 'Faisable';
                          const diffColor = objectifS2 >= 16 ? 'bg-red-100 text-red-700' : objectifS2 >= 13 ? 'bg-orange-100 text-orange-700' : 'bg-yellow-100 text-yellow-700';

                          return (
                            <tr key={student.numero} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                              <td className="px-3 py-2 font-mono">{student.numero}</td>
                              <td className="px-3 py-2 text-right text-red-600 font-semibold">{student.moyenneSante.toFixed(2)}</td>
                              <td className="px-3 py-2 text-right text-red-500">-{ecart.toFixed(2)}</td>
                              <td className="px-3 py-2 text-right font-semibold">{objectifS2.toFixed(1)}/20</td>
                              <td className="px-3 py-2 text-center">
                                <span className={`px-2 py-1 rounded text-xs font-semibold ${diffColor}`}>
                                  {difficulte}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">
                      <strong>Note :</strong> L'objectif S2 est calcule pour obtenir 10/20 de moyenne annuelle en sante
                      (moyenne S1 + S2). Certains objectifs peuvent etre irrealistes (superieurs a 20), necessitant alors le choix de la seconde chance.
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
        </div>
      </main>

      {/* Modal detail etudiant */}
      {selectedStudent && (
        <StudentDetail
          student={selectedStudent}
          onClose={() => setSelectedStudent(null)}
        />
      )}
    </div>
  );
}

export default App;
