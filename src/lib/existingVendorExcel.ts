import ExcelJS from 'exceljs';
import logoUrl from '@/assets/ramky-logo.png';
import { buildExportTable } from './existingVendorExport';
import type { Revalidation } from './existingVendorReconciliation';
import { formatDateTime } from './dateFormat';

const colors = { identity: 'F1F5F9', sap: 'EAF2FF', submitted: 'E8F7F4', status: 'F1F5F9', green: 'DCF5E4', amber: 'FFF2CC', red: 'FDE5E5', blue: '155B9A', teal: '138876', ink: '20344B' };
export async function createExistingVendorWorkbook(summaries: any[], details: Revalidation[], now = new Date()) {
  const { columns, rows } = buildExportTable(summaries, details);
  const workbook = new ExcelJS.Workbook(); workbook.creator = 'Ramky Vendor Portal'; workbook.created = now;
  const sheet = workbook.addWorksheet('Existing Vendor Data', { views: [{ state: 'frozen', xSplit: 4, ySplit: 6 }] });
  sheet.columns = columns.map(c => ({ width: c.width }));
  const response = await fetch(logoUrl); if (!response.ok) throw new Error('Unable to load the Ramky logo. Please try again.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const image = workbook.addImage({ buffer: bytes as any, extension: 'png' });
  // ExcelJS accepts coordinate objects and constructs anchors internally; its range types require Anchor instances.
  sheet.addImage(image, { tl: { col: 0.08, row: 0 } as ExcelJS.Anchor, br: { col: 0.56, row: 2 } as ExcelJS.Anchor, editAs: 'oneCell' });
  sheet.mergeCells('C1:J2'); sheet.getCell('C1').value = 'ALL EXISTING VENDOR — SAP & SUBMITTED DATA';
  sheet.getCell('C1').font = { name: 'Arial', size: 16, bold: true, color: { argb: colors.blue } };
  sheet.getCell('C1').alignment = { vertical: 'middle' };
  sheet.mergeCells('C3:J3'); sheet.getCell('C3').value = `Generated: ${formatDateTime(now.toISOString())} | Vendors: ${rows.length}`;
  sheet.mergeCells('A4:J4'); sheet.getCell('A4').value = 'Sources: saved Current SAP comparison and vendor-submitted registration. Bank identifiers are masked. No live SAP refresh.';
  sheet.mergeCells('A5:J5'); sheet.getCell('A5').value = 'Blue: Current SAP | Teal: Submitted | Green: Matched / Verified / Synced / Completed | Amber: Pending / Missing / Not Compared | Red: Different';
  for (const n of [3,4,5]) { sheet.getRow(n).height = 22; sheet.getRow(n).font = { name: 'Arial', size: 10, color: { argb: colors.ink } }; }
  sheet.getRow(1).height = 27; sheet.getRow(2).height = 27;
  const header = sheet.getRow(6); header.values = columns.map(c => c.header); header.height = 42;
  header.eachCell((cell, index) => {
    const kind = columns[index - 1].kind;
    cell.fill = { type: 'gradient', gradient: 'angle', degree: 0, stops: [{ position: 0, color: { argb: kind === 'submitted' ? '137C87' : colors.blue } }, { position: 1, color: { argb: colors.teal } }] };
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFF' } };
    cell.alignment = { wrapText: true, vertical: 'middle' };
  });
  rows.forEach(values => {
    const row = sheet.addRow(values.map(c => c.value)); row.height = 34;
    row.eachCell({ includeEmpty: true }, (cell, index) => {
      const data = values[index - 1]; let color = colors[data.kind];
      const label = data.comparison || data.value;
      if (['Matched','Verified','Synced','Completed'].includes(label)) color = colors.green;
      else if (label === 'Different') color = colors.red;
      else if (/Pending|Missing Data|Not Compared/.test(label)) color = colors.amber;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
      cell.font = { name: 'Arial', size: 10, color: { argb: colors.ink } };
      cell.numFmt = '@'; cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = { bottom: { style: 'hair', color: { argb: 'D8E1EA' } } };
      if (data.comparison) cell.note = `Saved SAP versus submitted: ${data.comparison}`;
      if (columns[index - 1].header === 'Submitted Date' && data.value) cell.value = formatDateTime(data.value);
    });
    row.height = Math.min(120, Math.max(34, ...values.map((c, i) => Math.ceil(c.value.length / Math.max(15, columns[i].width - 4)) * 14 + 8)));
  });
  sheet.autoFilter = { from: { row: 6, column: 1 }, to: { row: 6 + rows.length, column: columns.length } };
  return workbook;
}
export async function downloadExistingVendorExcel(summaries: any[], details: Revalidation[]) {
  const workbook = await createExistingVendorWorkbook(summaries, details);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = `existing-vendors-${new Date().toISOString().replace(/[:.]/g, '-')}.xlsx`;
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
