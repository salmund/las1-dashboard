import { useState, useMemo, useRef } from 'react';
import { ChevronUp, ChevronDown, Search, Pencil, Check, X } from 'lucide-react';
import { useStudentNames } from '../context/StudentNamesContext';

function InlineNameEditor({ numero }) {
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

  const cancel = () => {
    setEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') save();
    if (e.key === 'Escape') cancel();
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={save}
          className="w-32 px-2 py-1 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-none"
          placeholder="Nom..."
        />
        <button onClick={save} className="p-0.5 text-green-600 hover:text-green-800">
          <Check size={14} />
        </button>
        <button onMouseDown={(e) => { e.preventDefault(); cancel(); }} className="p-0.5 text-red-500 hover:text-red-700">
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={startEdit}
      className="group flex items-center gap-1.5 text-left w-full"
    >
      {currentName ? (
        <span className="text-sm text-gray-800">{currentName}</span>
      ) : (
        <span className="text-xs text-gray-300 italic">Ajouter un nom...</span>
      )}
      <Pencil size={12} className="text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
    </button>
  );
}

export default function StudentTable({ students }) {
  const { getName } = useStudentNames();
  const [sortConfig, setSortConfig] = useState({ key: 'classementSemestre', direction: 'asc' });
  const [searchTerm, setSearchTerm] = useState('');
  const [showOnlyActive, setShowOnlyActive] = useState(true);

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filteredAndSortedStudents = useMemo(() => {
    let result = [...students];

    if (showOnlyActive) {
      result = result.filter(s => s.moyenneSemestre > 0);
    }

    // Search by numero OR name
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(s =>
        s.numero.includes(searchTerm) ||
        (getName(s.numero) || '').toLowerCase().includes(term)
      );
    }

    // Sort
    result.sort((a, b) => {
      let aVal = a[sortConfig.key];
      let bVal = b[sortConfig.key];

      // Special case: sort by name
      if (sortConfig.key === 'name') {
        aVal = getName(a.numero).toLowerCase();
        bVal = getName(b.numero).toLowerCase();
      }

      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [students, sortConfig, searchTerm, showOnlyActive, getName]);

  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) return null;
    return sortConfig.direction === 'asc' ? (
      <ChevronUp className="inline w-4 h-4" />
    ) : (
      <ChevronDown className="inline w-4 h-4" />
    );
  };

  const getGradeColor = (value, threshold = 10) => {
    if (value >= threshold) return 'text-green-600 font-semibold';
    if (value >= threshold - 2) return 'text-orange-500';
    return 'text-red-500';
  };

  const columns = [
    { key: 'classementSemestre', label: 'Rang', short: true },
    { key: 'numero', label: 'N° Etudiant' },
    { key: 'name', label: 'Nom' },
    { key: 'moyenneMajeure', label: 'Majeure (80%)' },
    { key: 'moyenneSante', label: 'Sante (20%)' },
    { key: 'moyenneSemestre', label: 'Semestre' },
    { key: 'classementSante', label: 'Rang Sante', short: true },
  ];

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden">
      <div className="p-4 border-b bg-gray-50">
        <div className="flex flex-wrap gap-4 items-center justify-between">
          <h2 className="text-xl font-bold text-gray-800">Tableau des etudiants</h2>
          <div className="flex gap-4 items-center">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showOnlyActive}
                onChange={(e) => setShowOnlyActive(e.target.checked)}
                className="rounded"
              />
              Actifs uniquement
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Nom ou numero..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-100">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => requestSort(col.key)}
                  className={`px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-200 transition-colors ${col.short ? 'w-20' : ''}`}
                >
                  {col.label} <SortIcon columnKey={col.key} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredAndSortedStudents.map((student, idx) => (
              <tr key={student.numero} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="px-4 py-3 text-center font-bold text-gray-600">
                  {student.classementSemestre}
                </td>
                <td className="px-4 py-3 font-mono text-sm">{student.numero}</td>
                <td className="px-4 py-2">
                  <InlineNameEditor numero={student.numero} />
                </td>
                <td className={`px-4 py-3 ${getGradeColor(student.moyenneMajeure)}`}>
                  {student.moyenneMajeure.toFixed(2)}
                </td>
                <td className={`px-4 py-3 ${getGradeColor(student.moyenneSante)}`}>
                  {student.moyenneSante.toFixed(2)}
                </td>
                <td className={`px-4 py-3 font-bold ${getGradeColor(student.moyenneSemestre)}`}>
                  {student.moyenneSemestre.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-center text-gray-600">
                  {student.classementSante}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-4 border-t bg-gray-50 text-sm text-gray-600">
        {filteredAndSortedStudents.length} etudiant(s) affiche(s)
      </div>
    </div>
  );
}
