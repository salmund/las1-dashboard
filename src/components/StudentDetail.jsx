import { useState, useRef } from 'react';
import { Pencil, Check } from 'lucide-react';
import { StudentRadarChart } from './Charts';
import { useStudentNames } from '../context/StudentNamesContext';

function EditableName({ numero }) {
  const { getName, setName } = useStudentNames();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);

  const currentName = getName(numero);

  const startEdit = () => {
    setDraft(currentName);
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const save = () => {
    setName(numero, draft);
    setEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') save();
    if (e.key === 'Escape') setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={save}
          className="px-3 py-1 text-lg border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
          placeholder="Nom de l'etudiant..."
        />
        <button onClick={save} className="p-1 text-green-600 hover:text-green-800">
          <Check size={18} />
        </button>
      </div>
    );
  }

  return (
    <button onClick={startEdit} className="group flex items-center gap-2">
      {currentName ? (
        <span className="text-lg font-semibold text-gray-700">{currentName}</span>
      ) : (
        <span className="text-sm text-gray-400 italic">Cliquer pour ajouter un nom</span>
      )}
      <Pencil size={14} className="text-gray-300 group-hover:text-blue-500 transition-colors" />
    </button>
  );
}

export default function StudentDetail({ student, onClose }) {
  if (!student) return null;

  const getGradeClass = (value, threshold = 10) => {
    if (value >= threshold) return 'text-green-600 bg-green-50';
    if (value >= threshold - 2) return 'text-orange-600 bg-orange-50';
    return 'text-red-600 bg-red-50';
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-gray-800">
                {student.numero}
              </h2>
              <span className="text-gray-300">|</span>
              <EditableName numero={student.numero} />
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Classements */}
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-xl">
              <div className="text-3xl font-bold text-blue-700">{student.classementSemestre}</div>
              <div className="text-sm text-blue-600">Rang Semestre</div>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-xl">
              <div className="text-3xl font-bold text-purple-700">{student.classementMajeure}</div>
              <div className="text-sm text-purple-600">Rang Majeure</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-xl">
              <div className="text-3xl font-bold text-green-700">{student.classementSante}</div>
              <div className="text-sm text-green-600">Rang Sante</div>
            </div>
          </div>

          {/* Moyennes principales */}
          <div className="grid grid-cols-3 gap-4">
            <div className={`text-center p-4 rounded-xl ${getGradeClass(student.moyenneMajeure)}`}>
              <div className="text-3xl font-bold">{student.moyenneMajeure.toFixed(2)}</div>
              <div className="text-sm">Moyenne Majeure (80%)</div>
            </div>
            <div className={`text-center p-4 rounded-xl ${getGradeClass(student.moyenneSante)}`}>
              <div className="text-3xl font-bold">{student.moyenneSante.toFixed(2)}</div>
              <div className="text-sm">Moyenne Sante (20%)</div>
            </div>
            <div className={`text-center p-4 rounded-xl ${getGradeClass(student.moyenneSemestre)}`}>
              <div className="text-3xl font-bold">{student.moyenneSemestre.toFixed(2)}</div>
              <div className="text-sm">Moyenne Semestre</div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Detail Majeure */}
            <div className="bg-gray-50 rounded-xl p-4">
              <h3 className="font-bold text-gray-800 mb-3">Detail Majeure Humanite</h3>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">UE1 - Racines Europe</span>
                  <span className={`px-2 py-1 rounded ${getGradeClass(student.ue1)}`}>
                    {student.ue1?.toFixed(2) || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">UE2 - Culture politique</span>
                  <span className={`px-2 py-1 rounded ${getGradeClass(student.ue2)}`}>
                    {student.ue2?.toFixed(2) || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">UE3 - Langues</span>
                  <span className={`px-2 py-1 rounded ${getGradeClass(student.ue3)}`}>
                    {student.ue3?.toFixed(2) || 'N/A'}
                  </span>
                </div>
                {student.ue4 !== null && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">UE4 - Outils/Methodes</span>
                    <span className={`px-2 py-1 rounded ${getGradeClass(student.ue4)}`}>
                      {student.ue4?.toFixed(2) || 'N/A'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Detail Sante */}
            <div className="bg-gray-50 rounded-xl p-4">
              <h3 className="font-bold text-gray-800 mb-3">Detail Mineure Sante</h3>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Psychologie medicale <span className="text-xs text-gray-400">(coef. 1)</span></span>
                  <span className={`px-2 py-1 rounded ${getGradeClass(student.psychologie ?? 0)}`}>
                    {student.psychologie != null ? student.psychologie.toFixed(2) : '-'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Anatomie Humaine <span className="text-xs text-gray-400">(coef. 2.5)</span></span>
                  <span className={`px-2 py-1 rounded ${getGradeClass(student.anatomieHumaine ?? 0)}`}>
                    {student.anatomieHumaine != null ? student.anatomieHumaine.toFixed(2) : '-'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Biologie Cellulaire <span className="text-xs text-gray-400">(coef. 2.5)</span></span>
                  <span className={`px-2 py-1 rounded ${getGradeClass(student.biologieCellulaire ?? 0)}`}>
                    {student.biologieCellulaire != null ? student.biologieCellulaire.toFixed(2) : '-'}
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-200">
                <p className="text-xs text-gray-500">
                  Calcul : (Psycho x 1 + Anat. Hum. x 2.5 + Bio. Cell. x 2.5) / 6 = {student.moyenneSante.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {/* Graphique radar */}
          <StudentRadarChart student={student} />

          {/* Analyse */}
          <div className="bg-blue-50 rounded-xl p-4">
            <h3 className="font-bold text-blue-800 mb-2">Analyse</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              {student.moyenneSemestre >= 10 ? (
                <li>Semestre valide avec une moyenne de {student.moyenneSemestre.toFixed(2)}/20</li>
              ) : (
                <li>Semestre non valide - il manque {(10 - student.moyenneSemestre).toFixed(2)} points</li>
              )}
              {student.moyenneMajeure >= 10 && student.moyenneSante < 10 && (
                <li>Point d'attention : Bons resultats en majeure mais la mineure sante tire la moyenne vers le bas</li>
              )}
              {student.moyenneSante >= 10 && student.moyenneMajeure < 10 && (
                <li>Point d'attention : Bons resultats en sante mais la majeure tire la moyenne vers le bas</li>
              )}
              {(student.biologieCellulaire ?? 0) < (student.anatomieHumaine ?? 0) && (student.biologieCellulaire ?? 0) < (student.psychologie ?? 0) && (
                <li>La biologie cellulaire est la matiere la plus faible en sante</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
