import { useState } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

export default function ExportButton({ targetId, filename = 'export', stats, students }) {
  const [isExporting, setIsExporting] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Export en image PNG
  const exportAsImage = async () => {
    setIsExporting(true);
    setShowMenu(false);
    try {
      const element = document.getElementById(targetId);
      if (!element) return;

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#f1f5f9',
      });

      const link = document.createElement('a');
      link.download = `${filename}_${new Date().toISOString().split('T')[0]}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (error) {
      console.error('Erreur export image:', error);
    }
    setIsExporting(false);
  };

  // Export en PDF
  const exportAsPDF = async () => {
    setIsExporting(true);
    setShowMenu(false);
    try {
      const element = document.getElementById(targetId);
      if (!element) return;

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#f1f5f9',
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [canvas.width, canvas.height]
      });

      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(`${filename}_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Erreur export PDF:', error);
    }
    setIsExporting(false);
  };

  // Export rapport PDF complet
  const exportFullReport = async () => {
    setIsExporting(true);
    setShowMenu(false);
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 15;
      let y = margin;

      // Titre
      pdf.setFontSize(20);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(30, 64, 175);
      pdf.text('LAS1 - Rapport Statistiques', pageWidth / 2, y, { align: 'center' });
      y += 10;

      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Semestre 1 - Généré le ${new Date().toLocaleDateString('fr-FR')}`, pageWidth / 2, y, { align: 'center' });
      y += 15;

      // Ligne de séparation
      pdf.setDrawColor(200, 200, 200);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 10;

      // Section: Vue d'ensemble
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(0, 0, 0);
      pdf.text('Vue d\'ensemble', margin, y);
      y += 8;

      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      const overview = [
        `Étudiants inscrits: ${stats.totalEtudiants}`,
        `Étudiants actifs: ${stats.etudiantsActifs}`,
        `Étudiants défaillants: ${stats.etudiantsAbsents}`,
        `Taux de réussite: ${Math.round(stats.avecMoyenneSemestre / stats.etudiantsActifs * 100)}%`,
      ];
      overview.forEach(line => {
        pdf.text(line, margin + 5, y);
        y += 6;
      });
      y += 5;

      // Section: Statistiques Semestre
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Moyenne Semestre (80% Majeure + 20% Santé)', margin, y);
      y += 8;

      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      const semestreStats = [
        `Moyenne: ${stats.statsSemestre.moyenne}/20`,
        `Médiane: ${stats.statsSemestre.mediane}/20`,
        `Écart-type: ${stats.statsSemestre.ecartType}`,
        `Min - Max: ${stats.statsSemestre.min} - ${stats.statsSemestre.max}`,
        `Étudiants >= 10: ${stats.avecMoyenneSemestre}`,
      ];
      semestreStats.forEach(line => {
        pdf.text(line, margin + 5, y);
        y += 6;
      });
      y += 5;

      // Section: Statistiques Majeure
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Majeure Humanité (80%)', margin, y);
      y += 8;

      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      const majeureStats = [
        `Moyenne: ${stats.statsMajeure.moyenne}/20`,
        `Médiane: ${stats.statsMajeure.mediane}/20`,
        `Écart-type: ${stats.statsMajeure.ecartType}`,
        `Min - Max: ${stats.statsMajeure.min} - ${stats.statsMajeure.max}`,
        `Étudiants >= 10: ${stats.avecMoyenneMajeure}`,
      ];
      majeureStats.forEach(line => {
        pdf.text(line, margin + 5, y);
        y += 6;
      });
      y += 5;

      // Section: Statistiques Santé
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Mineure Santé (20%)', margin, y);
      y += 8;

      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      const santeStats = [
        `Moyenne: ${stats.statsSante.moyenne}/20`,
        `Médiane: ${stats.statsSante.mediane}/20`,
        `Écart-type: ${stats.statsSante.ecartType}`,
        `Min - Max: ${stats.statsSante.min} - ${stats.statsSante.max}`,
        `Étudiants >= 10: ${stats.avecMoyenneSante}`,
        `Coefficients: Psycho (1) + Bio (2.5) + Anat (2.5)`,
      ];
      santeStats.forEach(line => {
        pdf.text(line, margin + 5, y);
        y += 6;
      });
      y += 10;

      // Nouvelle page pour le classement
      pdf.addPage();
      y = margin;

      pdf.setFontSize(16);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(30, 64, 175);
      pdf.text('Classement des étudiants', pageWidth / 2, y, { align: 'center' });
      y += 15;

      // En-tête du tableau
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(255, 255, 255);
      pdf.setFillColor(59, 130, 246);
      pdf.rect(margin, y - 5, pageWidth - 2 * margin, 8, 'F');

      const colWidths = [15, 35, 30, 30, 30, 25];
      let x = margin + 2;
      const headers = ['Rang', 'N° Étudiant', 'Majeure', 'Santé', 'Semestre', 'Statut'];
      headers.forEach((header, i) => {
        pdf.text(header, x, y);
        x += colWidths[i];
      });
      y += 8;

      // Données du tableau
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(0, 0, 0);

      const sortedStudents = students
        .filter(s => s.moyenneSemestre > 0)
        .sort((a, b) => b.moyenneSemestre - a.moyenneSemestre);

      sortedStudents.forEach((student, idx) => {
        if (y > pageHeight - 20) {
          pdf.addPage();
          y = margin;
        }

        // Alternance de couleur
        if (idx % 2 === 0) {
          pdf.setFillColor(243, 244, 246);
          pdf.rect(margin, y - 4, pageWidth - 2 * margin, 6, 'F');
        }

        x = margin + 2;
        pdf.setTextColor(0, 0, 0);
        pdf.text(`${idx + 1}`, x, y);
        x += colWidths[0];
        pdf.text(student.numero, x, y);
        x += colWidths[1];
        pdf.text(student.moyenneMajeure.toFixed(2), x, y);
        x += colWidths[2];
        pdf.text(student.moyenneSante.toFixed(2), x, y);
        x += colWidths[3];

        // Couleur selon la moyenne
        if (student.moyenneSemestre >= 10) {
          pdf.setTextColor(22, 163, 74);
        } else {
          pdf.setTextColor(220, 38, 38);
        }
        pdf.text(student.moyenneSemestre.toFixed(2), x, y);
        x += colWidths[4];

        pdf.text(student.moyenneSemestre >= 10 ? 'Validé' : 'Non validé', x, y);

        y += 6;
      });

      // Footer
      const totalPages = pdf.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setFontSize(8);
        pdf.setTextColor(150, 150, 150);
        pdf.text(
          `Page ${i}/${totalPages} - LAS1 Humanité - Semestre 1`,
          pageWidth / 2,
          pageHeight - 10,
          { align: 'center' }
        );
      }

      pdf.save(`Rapport_LAS1_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Erreur export rapport:', error);
    }
    setIsExporting(false);
  };

  // Export HTML autonome
  const exportAsHTML = () => {
    setShowMenu(false);

    const sortedStudents = students
      .filter(s => s.moyenneSemestre > 0)
      .sort((a, b) => b.moyenneSemestre - a.moyenneSemestre);

    const studentsAtRisk = sortedStudents.filter(s => !s.aMoyenneSante);

    const htmlContent = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LAS1 Humanité - Résultats S1</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    @media print { .no-print { display: none !important; } }
    .tooltip { position: relative; }
    .tooltip:hover::after { content: attr(data-tip); position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); background: #1f2937; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px; white-space: nowrap; z-index: 10; }
  </style>
</head>
<body class="bg-gradient-to-br from-slate-100 to-slate-200 min-h-screen">
  <header class="bg-white shadow-md sticky top-0 z-40 no-print">
    <div class="max-w-7xl mx-auto px-4 py-4">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-800">LAS1 - Licence Accès Santé Humanité</h1>
          <p class="text-sm text-gray-500">Résultats du premier semestre - Généré le ${new Date().toLocaleDateString('fr-FR')}</p>
        </div>
        <button onclick="window.print()" class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          Imprimer
        </button>
      </div>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <!-- Stats Cards -->
    <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
      <div class="p-4 rounded-xl border-2 bg-blue-50 border-blue-200">
        <div class="text-sm font-medium text-blue-700 opacity-80">Étudiants actifs</div>
        <div class="text-3xl font-bold text-blue-700">${stats.etudiantsActifs}</div>
        <div class="text-sm text-blue-700 opacity-70">sur ${stats.totalEtudiants} inscrits</div>
      </div>
      <div class="p-4 rounded-xl border-2 bg-green-50 border-green-200">
        <div class="text-sm font-medium text-green-700 opacity-80">Moyenne semestre</div>
        <div class="text-3xl font-bold text-green-700">${stats.avecMoyenneSemestre}</div>
        <div class="text-sm text-green-700 opacity-70">${Math.round(stats.avecMoyenneSemestre / stats.etudiantsActifs * 100)}% de réussite</div>
      </div>
      <div class="p-4 rounded-xl border-2 bg-purple-50 border-purple-200">
        <div class="text-sm font-medium text-purple-700 opacity-80">Moyenne majeure</div>
        <div class="text-3xl font-bold text-purple-700">${stats.avecMoyenneMajeure}</div>
        <div class="text-sm text-purple-700 opacity-70">étudiants >= 10</div>
      </div>
      <div class="p-4 rounded-xl border-2 bg-orange-50 border-orange-200">
        <div class="text-sm font-medium text-orange-700 opacity-80">Moyenne santé</div>
        <div class="text-3xl font-bold text-orange-700">${stats.avecMoyenneSante}</div>
        <div class="text-sm text-orange-700 opacity-70">étudiants >= 10</div>
      </div>
      <div class="p-4 rounded-xl border-2 bg-red-50 border-red-200">
        <div class="text-sm font-medium text-red-700 opacity-80">À risque MMOPK</div>
        <div class="text-3xl font-bold text-red-700">${studentsAtRisk.length}</div>
        <div class="text-sm text-red-700 opacity-70">santé < 10</div>
      </div>
    </div>

    <!-- Statistiques détaillées -->
    <div class="grid md:grid-cols-3 gap-4">
      <div class="bg-white rounded-xl shadow-lg p-6">
        <h3 class="text-lg font-bold text-gray-800 mb-4">Moyenne Semestre</h3>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between"><span class="text-gray-600">Moyenne</span><span class="font-semibold">${stats.statsSemestre.moyenne}/20</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Médiane</span><span class="font-semibold">${stats.statsSemestre.mediane}/20</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Écart-type</span><span class="font-semibold">${stats.statsSemestre.ecartType}</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Min - Max</span><span class="font-semibold">${stats.statsSemestre.min} - ${stats.statsSemestre.max}</span></div>
        </div>
        <p class="text-xs text-gray-500 mt-4 pt-4 border-t">Formule : 80% Majeure + 20% Santé</p>
      </div>
      <div class="bg-white rounded-xl shadow-lg p-6">
        <h3 class="text-lg font-bold text-gray-800 mb-4">Majeure Humanité (80%)</h3>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between"><span class="text-gray-600">Moyenne</span><span class="font-semibold">${stats.statsMajeure.moyenne}/20</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Médiane</span><span class="font-semibold">${stats.statsMajeure.mediane}/20</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Écart-type</span><span class="font-semibold">${stats.statsMajeure.ecartType}</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Min - Max</span><span class="font-semibold">${stats.statsMajeure.min} - ${stats.statsMajeure.max}</span></div>
        </div>
        <p class="text-xs text-gray-500 mt-4 pt-4 border-t">4 UE à coefficients égaux</p>
      </div>
      <div class="bg-white rounded-xl shadow-lg p-6">
        <h3 class="text-lg font-bold text-gray-800 mb-4">Mineure Santé (20%)</h3>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between"><span class="text-gray-600">Moyenne</span><span class="font-semibold">${stats.statsSante.moyenne}/20</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Médiane</span><span class="font-semibold">${stats.statsSante.mediane}/20</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Écart-type</span><span class="font-semibold">${stats.statsSante.ecartType}</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Min - Max</span><span class="font-semibold">${stats.statsSante.min} - ${stats.statsSante.max}</span></div>
        </div>
        <p class="text-xs text-gray-500 mt-4 pt-4 border-t">Psycho (coef 1) + Bio (coef 2.5) + Anat (coef 2.5)</p>
      </div>
    </div>

    <!-- Alerte MMOPK -->
    <div class="bg-gradient-to-r from-red-500 to-orange-500 rounded-xl shadow-lg p-6 text-white">
      <div class="flex items-start gap-4">
        <div class="text-4xl">⚠️</div>
        <div>
          <h3 class="text-xl font-bold mb-2">Alerte Candidature MMOPK</h3>
          <p class="mb-3"><strong>${studentsAtRisk.length} étudiant(s)</strong> n'ont pas la moyenne en mineure santé au S1.</p>
          <p class="text-sm opacity-90 mb-2">Ces étudiants ont deux options :</p>
          <ul class="text-sm list-disc list-inside space-y-1 opacity-90">
            <li><strong>Seconde chance :</strong> Repasser les examens santé, mais cela <span class="underline">interdit la candidature MMOPK cette année</span></li>
            <li><strong>Prendre le risque :</strong> Espérer compenser au S2 avec une excellente moyenne santé (stratégie risquée)</li>
          </ul>
          <p class="text-sm mt-3 bg-white/20 rounded p-2">💡 Pour candidater en MMOPK, il faut avoir la moyenne en santé sur l'année (S1+S2) sans passer par la seconde chance.</p>
        </div>
      </div>
    </div>

    <!-- Graphiques -->
    <div class="grid lg:grid-cols-2 gap-6">
      <div class="bg-white rounded-xl shadow-lg p-6">
        <h3 class="text-lg font-bold text-gray-800 mb-4">Distribution des moyennes</h3>
        <canvas id="distributionChart" height="200"></canvas>
      </div>
      <div class="bg-white rounded-xl shadow-lg p-6">
        <h3 class="text-lg font-bold text-gray-800 mb-4">Répartition des résultats</h3>
        <canvas id="pieChart" height="200"></canvas>
      </div>
    </div>

    <!-- Tableau des étudiants -->
    <div class="bg-white rounded-xl shadow-lg overflow-hidden">
      <div class="p-4 border-b bg-gray-50">
        <h3 class="text-lg font-bold text-gray-800">Classement complet des étudiants</h3>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-gray-100">
            <tr>
              <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">Rang</th>
              <th class="px-4 py-3 text-left text-sm font-semibold text-gray-700">N° Étudiant</th>
              <th class="px-4 py-3 text-right text-sm font-semibold text-gray-700">Majeure</th>
              <th class="px-4 py-3 text-right text-sm font-semibold text-gray-700">Santé</th>
              <th class="px-4 py-3 text-right text-sm font-semibold text-gray-700">Semestre</th>
              <th class="px-4 py-3 text-center text-sm font-semibold text-gray-700">Statut</th>
              <th class="px-4 py-3 text-center text-sm font-semibold text-gray-700">MMOPK</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            ${sortedStudents.map((s, idx) => `
            <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
              <td class="px-4 py-3 font-bold text-blue-600">${idx + 1}</td>
              <td class="px-4 py-3 font-mono text-sm">${s.numero}</td>
              <td class="px-4 py-3 text-right ${s.aMoyenneMajeure ? 'text-green-600' : 'text-red-500'}">${s.moyenneMajeure.toFixed(2)}</td>
              <td class="px-4 py-3 text-right ${s.aMoyenneSante ? 'text-green-600' : 'text-red-500'}">${s.moyenneSante.toFixed(2)}</td>
              <td class="px-4 py-3 text-right font-semibold ${s.aMoyenneSemestre ? 'text-green-600' : 'text-red-500'}">${s.moyenneSemestre.toFixed(2)}</td>
              <td class="px-4 py-3 text-center">
                <span class="px-2 py-1 rounded text-xs font-semibold ${s.aMoyenneSemestre ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
                  ${s.aMoyenneSemestre ? 'Validé' : 'Non validé'}
                </span>
              </td>
              <td class="px-4 py-3 text-center">
                <span class="px-2 py-1 rounded text-xs font-semibold ${s.aMoyenneSante ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}">
                  ${s.aMoyenneSante ? 'Éligible' : 'À risque'}
                </span>
              </td>
            </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Étudiants à risque -->
    ${studentsAtRisk.length > 0 ? `
    <div class="bg-white rounded-xl shadow-lg p-6">
      <h3 class="text-lg font-bold text-red-600 mb-4">⚠️ Étudiants à risque pour MMOPK (${studentsAtRisk.length})</h3>
      <p class="text-sm text-gray-600 mb-4">Ces étudiants n'ont pas la moyenne en santé au S1 et doivent faire un choix stratégique.</p>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${studentsAtRisk.map(s => `
        <div class="border-2 border-orange-200 bg-orange-50 rounded-lg p-3">
          <div class="font-mono text-sm text-gray-600">${s.numero}</div>
          <div class="flex justify-between mt-1">
            <span class="text-sm">Santé: <strong class="text-red-600">${s.moyenneSante.toFixed(2)}</strong></span>
            <span class="text-sm">Écart: <strong class="text-red-600">-${(10 - s.moyenneSante).toFixed(2)}</strong></span>
          </div>
          <div class="text-xs text-gray-500 mt-1">Besoin au S2: ~${Math.max(10, 20 - s.moyenneSante).toFixed(1)} pour compenser</div>
        </div>
        `).join('')}
      </div>
    </div>
    ` : ''}
  </main>

  <footer class="bg-white border-t mt-8 py-4">
    <div class="max-w-7xl mx-auto px-4 text-center text-sm text-gray-500">
      Dashboard LAS1 - Semestre 1 | Généré le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}
    </div>
  </footer>

  <script>
    // Distribution Chart
    const distCtx = document.getElementById('distributionChart').getContext('2d');
    new Chart(distCtx, {
      type: 'bar',
      data: {
        labels: ['0-4', '4-6', '6-8', '8-10', '10-12', '12-14', '14-16', '16-18', '18-20'],
        datasets: [{
          label: 'Nombre d\\'étudiants',
          data: [
            ${[0,4,6,8,10,12,14,16,18].map((min, i) => {
              const max = [4,6,8,10,12,14,16,18,20][i];
              return sortedStudents.filter(s => s.moyenneSemestre >= min && s.moyenneSemestre < max).length;
            }).join(',')}
          ],
          backgroundColor: ['#ef4444','#ef4444','#f97316','#f97316','#22c55e','#22c55e','#22c55e','#22c55e','#22c55e'],
          borderRadius: 4
        }]
      },
      options: { responsive: true, plugins: { legend: { display: false } } }
    });

    // Pie Chart
    const pieCtx = document.getElementById('pieChart').getContext('2d');
    new Chart(pieCtx, {
      type: 'doughnut',
      data: {
        labels: ['Moyenne semestre', 'Sous la moyenne', 'Défaillants'],
        datasets: [{
          data: [${stats.avecMoyenneSemestre}, ${stats.etudiantsActifs - stats.avecMoyenneSemestre}, ${stats.etudiantsAbsents}],
          backgroundColor: ['#22c55e', '#ef4444', '#6b7280']
        }]
      },
      options: { responsive: true }
    });
  </script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `LAS1_Dashboard_${new Date().toISOString().split('T')[0]}.html`;
    link.click();
  };

  // Export CSV
  const exportAsCSV = () => {
    setShowMenu(false);
    const headers = ['Rang', 'Numéro Étudiant', 'Moyenne Majeure', 'Moyenne Santé', 'Moyenne Semestre', 'Rang Santé', 'Statut'];

    const sortedStudents = students
      .filter(s => s.moyenneSemestre > 0)
      .sort((a, b) => b.moyenneSemestre - a.moyenneSemestre);

    const rows = sortedStudents.map((s, idx) => [
      idx + 1,
      s.numero,
      s.moyenneMajeure.toFixed(2),
      s.moyenneSante.toFixed(2),
      s.moyenneSemestre.toFixed(2),
      s.classementSante,
      s.moyenneSemestre >= 10 ? 'Validé' : 'Non validé'
    ]);

    const csvContent = [
      headers.join(';'),
      ...rows.map(row => row.join(';'))
    ].join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `LAS1_Resultats_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="relative">
      <button
        onClick={() => setShowMenu(!showMenu)}
        disabled={isExporting}
        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isExporting ? (
          <>
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Export en cours...
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Exporter
          </>
        )}
      </button>

      {showMenu && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border z-50 overflow-hidden">
          <div className="p-2">
            <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
              Vue actuelle
            </div>
            <button
              onClick={exportAsImage}
              className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-gray-100 rounded-lg transition-colors"
            >
              <span className="text-2xl">🖼️</span>
              <div>
                <div className="font-medium">Image PNG</div>
                <div className="text-xs text-gray-500">Capture de l'écran actuel</div>
              </div>
            </button>
            <button
              onClick={exportAsPDF}
              className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-gray-100 rounded-lg transition-colors"
            >
              <span className="text-2xl">📄</span>
              <div>
                <div className="font-medium">PDF (capture)</div>
                <div className="text-xs text-gray-500">PDF de la vue actuelle</div>
              </div>
            </button>

            <div className="border-t my-2"></div>
            <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
              Rapport complet
            </div>
            <button
              onClick={exportFullReport}
              className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-gray-100 rounded-lg transition-colors"
            >
              <span className="text-2xl">📊</span>
              <div>
                <div className="font-medium">Rapport PDF</div>
                <div className="text-xs text-gray-500">Stats + classement complet</div>
              </div>
            </button>
            <button
              onClick={exportAsCSV}
              className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-gray-100 rounded-lg transition-colors"
            >
              <span className="text-2xl">📋</span>
              <div>
                <div className="font-medium">Fichier CSV</div>
                <div className="text-xs text-gray-500">Pour Excel/Sheets</div>
              </div>
            </button>

            <div className="border-t my-2"></div>
            <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
              Partage
            </div>
            <button
              onClick={exportAsHTML}
              className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-gray-100 rounded-lg transition-colors"
            >
              <span className="text-2xl">🌐</span>
              <div>
                <div className="font-medium">Page HTML</div>
                <div className="text-xs text-gray-500">Dashboard autonome à partager</div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Overlay pour fermer le menu */}
      {showMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowMenu(false)}
        />
      )}
    </div>
  );
}
