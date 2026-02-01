import { createContext, useContext, useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'las1-student-names';

const StudentNamesContext = createContext(null);

export function StudentNamesProvider({ children }) {
  const [names, setNames] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Persist to localStorage on every change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(names));
  }, [names]);

  const getName = useCallback((numero) => names[numero] || '', [names]);

  const setName = useCallback((numero, name) => {
    setNames(prev => {
      const next = { ...prev };
      if (name && name.trim()) {
        next[numero] = name.trim();
      } else {
        delete next[numero];
      }
      return next;
    });
  }, []);

  const exportNames = useCallback(() => {
    const blob = new Blob([JSON.stringify(names, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `las1-noms-etudiants-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [names]);

  const importNames = useCallback((file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = JSON.parse(e.target.result);
          if (typeof imported !== 'object' || Array.isArray(imported)) {
            reject(new Error('Format invalide'));
            return;
          }
          setNames(prev => ({ ...prev, ...imported }));
          resolve(Object.keys(imported).length);
        } catch {
          reject(new Error('JSON invalide'));
        }
      };
      reader.onerror = () => reject(new Error('Erreur de lecture'));
      reader.readAsText(file);
    });
  }, []);

  const filledCount = Object.keys(names).length;

  return (
    <StudentNamesContext.Provider value={{ names, getName, setName, exportNames, importNames, filledCount }}>
      {children}
    </StudentNamesContext.Provider>
  );
}

export function useStudentNames() {
  const ctx = useContext(StudentNamesContext);
  if (!ctx) throw new Error('useStudentNames must be used within StudentNamesProvider');
  return ctx;
}
