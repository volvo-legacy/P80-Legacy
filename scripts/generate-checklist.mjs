import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const rows = [
  ['Nr', 'Fase / Categorie', 'Testgeval / Actie', 'Te testen URL / Kenteken', 'Verwacht resultaat', 'Status', 'Bevindingen / Opmerkingen'],
  ['1.1', 'Opstart & Basis', 'Server schoon starten op MacBook', 'Terminal: npm run dev', 'Start op in < 1s op http://localhost:3000 zonder foutmeldingen', 'Open', ''],
  ['1.2', 'Opstart & Basis', 'Schone beginstaat controleren', 'http://localhost:3000', "Start volledig leeg: 0 mock-auto's, 0 claims, 0 foto's", 'Open', ''],
  ['1.3', 'Opstart & Basis', 'Taalwissel naar Engels', 'Footer vlaggetje 🇬🇧 EN', "Alle menu's, knoppen, filters en paspoortteksten direct in het Engels", 'Open', ''],
  ['1.4', 'Opstart & Basis', 'Taalwissel terug naar Nederlands', 'Footer vlaggetje 🇳🇱 NL', 'Alle teksten wisselen direct weer terug naar het Nederlands', 'Open', ''],
  ['2.1', 'Homepage', "Hero-slideshow foto's", 'http://localhost:3000/', "Toont uitsluitend Nederlandse P80's (850, S70, V70, C70) zonder groen bolletje", 'Open', ''],
  ['2.2', 'Homepage', 'Snelle kentekencheck', 'Veld op homepage (bijv. SP-HF-72)', 'Raadpleegt direct RDW Open Data en opent de autopagina', 'Open', ''],
  ['2.3', 'Homepage', 'RDW Overlevingsstatistieken', 'Knoppen 850, S70, V70, C70', 'Cijfers en APK-percentages per model kloppen met RDW', 'Open', ''],
  ['3.1', 'Overlevingsregister', 'Disclaimer over RDW-data', 'http://localhost:3000/register', 'Toont toelichting over RDW-interpretatie + Voertuig-check link naar /tips', 'Open', ''],
  ['3.2', 'Overlevingsregister', 'Basiskleuren filter', 'Filter: Kleur -> Basiskleuren', 'Strakke enkele woorden (Grijs, Blauw, Zwart, Groen, Rood, etc.)', 'Open', ''],
  ['3.3', 'Overlevingsregister', 'Fabriekskleur filter (Saffraan)', 'S70 + 435 · Saffron Pearl + Orig. NL', "Toont exact de 5 origineel Nederlandse S70 R's (geen 140pk of TDI)", 'Open', ''],
  ['3.4', 'Overlevingsregister', 'Geïmporteerde Saffron R', 'S70 + 435 · Saffron Pearl', 'Toont ook 77-PZN-3 (S70 2.3 R Aut., in RDW geregistreerd als BRUIN)', 'Open', ''],
  ['3.5', 'Overlevingsregister', 'Italiaanse 2.0 T-5R imports', '850 + 607 · Cream Yellow', "Toont Italiaanse 2.0 T-5R's (o.a. 01-TK-JX) zonder gewone gele auto's", 'Open', ''],
  ['3.6', 'Overlevingsregister', 'Zwarte 2.0 T-5R import (bruto BPM)', 'Zoekbalk: 47-TX-FX', 'Herkend als 850 2.0 T-5R (211 pk, Black Stone 019)', 'Open', ''],
  ['3.7', 'Overlevingsregister', 'Transmissiefilter', 'Handgeschakeld vs. Automaat', 'Filtert razendsnel (<2ms) vanuit in-memory cache', 'Open', ''],
  ['3.8', 'Overlevingsregister', 'Sloopmelding doen & afstrepen', "Knop 'Gesloopt?' bij een auto", 'Tellers dalen met 1 en auto verdwijnt direct uit het actieve register', 'Open', ''],
  ['4.1', 'Autopagina', 'Voertuigpaspoort & Uitvoering', 'http://localhost:3000/auto/47-TX-FX', 'Model, motor, vermogen en fabriekslakcode kloppen exact', 'Open', ''],
  ['4.2', 'Autopagina', 'Historie-score meter', 'Tabblad Historie & RDW', "Geen melding meer van 'Niet als spel, maar ter verificatie'", 'Open', ''],
  ['4.3', 'Autopagina', 'RDW-tijdslots (Optie A)', 'Tabblad Eigenaren', 'Chronologische kaarten voor 1e NL eigenaar en huidige eigenaar', 'Open', ''],
  ['5.1', 'Claimen & Check', 'Stap 1: Tijdslot claimen', "Knop 'Claim dit tijdslot'", 'Naam, periode en verificatieniveau (1, 2 of 3) invullen', 'Open', ''],
  ['5.2', 'Claimen & Check', 'Stap 2: Voertuig-check', "Knop 'Volgende: Voertuig-check ->'", 'Alle specs (model, motor, bak, lakcode) overzichtelijk te controleren/aanpassen', 'Open', ''],
  ['5.3', 'Claimen & Check', 'Verplichte bevestigingsvink', 'Vinkvak onderaan Stap 2', 'Claim kan pas worden opgeslagen na actieve controle en bevestiging', 'Open', ''],
  ['5.4', 'Claimen & Check', 'Voorrang in Overlevingsregister', 'http://localhost:3000/register', 'Aangepaste specificaties overschrijven direct de ruwe RDW-gegevens', 'Open', ''],
  ['5.5', 'Claimen & Check', 'Achteraf gegevens wijzigen', "Knop 'Gegevens wijzigen' op autopagina", 'Voertuig-check direct los te openen zonder nieuwe claim', 'Open', ''],
  ['6.1', 'Bijdragen', 'Foto toevoegen', "Knop 'Bijdrage toevoegen' -> Foto", "Foto verschijnt onder het juiste jaartal en Historie-score stijgt", 'Open', ''],
  ['6.2', 'Bijdragen', 'Onderhoud toevoegen', "Knop 'Bijdrage toevoegen' -> Onderhoud", 'Onderdeel, km-stand, werkzaamheden en factuurreferentie vastgelegd', 'Open', ''],
  ['6.3', 'Bijdragen', 'Auto volgen', "Knop 'Volgen' op autopagina", 'Teller loopt op en auto verschijnt op volglijst', 'Open', ''],
  ['7.1', 'Account & Profiel', 'Uitgelogde staat', 'http://localhost:3000/profiel', "Direct loginformulier met simpele link 'registreer dan hier' (geen tabbladen)", 'Open', ''],
  ['7.2', 'Account & Profiel', 'Registreren & Inloggen', 'Formulier op /profiel', 'Account aanmaken met min. 6 tekens wachtwoord werkt soepel', 'Open', ''],
  ['7.3', 'Account & Profiel', "Geclaimde Volvo's overzicht", 'http://localhost:3000/profiel/geclaimd', "Geclaimde auto's staan compact op een rij en klikken door naar paspoort", 'Open', ''],
  ['8.1', 'Tips & Zoeken', 'Tips-pagina (6 hoofdstukken)', 'http://localhost:3000/tips', 'Hoofdstuk 04 bevat uitleg over de Voertuig-check (ook in het Engels)', 'Open', ''],
  ['8.2', 'Tips & Zoeken', 'Zoekpagina', 'http://localhost:3000/zoeken', 'Zoeken op kenteken, model, motor en lak werkt snel en foutloos', 'Open', ''],
  ['9.1', 'Admin & Beheer', 'Beheer inloggen', 'http://localhost:3000/admin', 'Inloggen met wachtwoord: p80-admin', 'Open', ''],
  ['9.2', 'Admin & Beheer', 'Claims & Sloop beheren', 'Tabs Claims / Sloop / Bijdragen', 'Status verifiëren en gesloopte auto terugzetten in register werkt', 'Open', '']
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(colIdx) {
  return String.fromCharCode(65 + colIdx);
}

let sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="8" customWidth="1"/>
    <col min="2" max="2" width="22" customWidth="1"/>
    <col min="3" max="3" width="38" customWidth="1"/>
    <col min="4" max="4" width="36" customWidth="1"/>
    <col min="5" max="5" width="60" customWidth="1"/>
    <col min="6" max="6" width="14" customWidth="1"/>
    <col min="7" max="7" width="35" customWidth="1"/>
  </cols>
  <sheetData>
`;

rows.forEach((r, rowIdx) => {
  const rowNum = rowIdx + 1;
  sheetXml += `    <row r="${rowNum}">\n`;
  r.forEach((cellVal, colIdx) => {
    const cellRef = `${colLetter(colIdx)}${rowNum}`;
    const escaped = escapeXml(cellVal);
    const styleAttr = rowIdx === 0 ? ` s="1"` : ``;
    sheetXml += `      <c r="${cellRef}" t="inlineStr"${styleAttr}><is><t>${escaped}</t></is></c>\n`;
  });
  sheetXml += `    </row>\n`;
});

sheetXml += `  </sheetData>
</worksheet>`;

const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="P80 Legacy Test Checklist" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><name val="Calibri"/><sz val="11"/></font>
    <font><b/><name val="Calibri"/><sz val="11"/><color rgb="FFFFFFFF"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1F2937"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p80-xlsx-'));
fs.mkdirSync(path.join(tempDir, '_rels'), { recursive: true });
fs.mkdirSync(path.join(tempDir, 'xl', '_rels'), { recursive: true });
fs.mkdirSync(path.join(tempDir, 'xl', 'worksheets'), { recursive: true });

fs.writeFileSync(path.join(tempDir, '[Content_Types].xml'), contentTypesXml);
fs.writeFileSync(path.join(tempDir, '_rels', '.rels'), relsXml);
fs.writeFileSync(path.join(tempDir, 'xl', '_rels', 'workbook.xml.rels'), wbRelsXml);
fs.writeFileSync(path.join(tempDir, 'xl', 'workbook.xml'), workbookXml);
fs.writeFileSync(path.join(tempDir, 'xl', 'styles.xml'), stylesXml);
fs.writeFileSync(path.join(tempDir, 'xl', 'worksheets', 'sheet1.xml'), sheetXml);

const outXlsx = path.join(rootDir, 'P80_Legacy_Test_Checklist.xlsx');
const outCsv = path.join(rootDir, 'P80_Legacy_Test_Checklist.csv');

execSync(`cd "${tempDir}" && zip -r "${outXlsx}" .`, { stdio: 'ignore' });
fs.rmSync(tempDir, { recursive: true, force: true });

const csvLines = rows.map((r) =>
  r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')
);
fs.writeFileSync(outCsv, '\uFEFF' + csvLines.join('\r\n'), 'utf8');

console.log('Checklist-bestanden succesvol gegenereerd:');
console.log('1. ' + outXlsx);
console.log('2. ' + outCsv);
