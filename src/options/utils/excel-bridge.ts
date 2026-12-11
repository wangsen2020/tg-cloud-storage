import * as XLSX from 'xlsx';

export interface SpreadsheetCellData {
  text?: string;
  style?: number;
  merge?: [number, number];
}

export interface SpreadsheetRowData {
  cells: Record<number, SpreadsheetCellData>;
  height?: number;
}

export interface SpreadsheetSheetData {
  name: string;
  freeze?: string;
  styles?: Array<Record<string, unknown>>;
  merges?: string[];
  rows: Record<number, SpreadsheetRowData> & { len?: number };
  cols?: Record<number, { width?: number }> & { len?: number };
}

function toDisplayString(cell: XLSX.CellObject | undefined): string {
  if (!cell) return '';
  if (cell.f) {
    return cell.f.startsWith('=') ? cell.f : `=${cell.f}`;
  }
  if (cell.w !== undefined && cell.t !== 'n') {
    return String(cell.w);
  }
  if (cell.v === undefined || cell.v === null) return '';
  if (cell.v instanceof Date) {
    return cell.v.toISOString().slice(0, 10);
  }
  return String(cell.v);
}

export function workbookToSpreadsheetData(wb: XLSX.WorkBook): SpreadsheetSheetData[] {
  const out: SpreadsheetSheetData[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;

    const sheetObj: SpreadsheetSheetData = {
      name: sheetName,
      rows: {},
      cols: {},
      merges: []
    };

    const ref = ws['!ref'];
    let maxRow = 50;
    let maxCol = 16;

    if (ref) {
      const range = XLSX.utils.decode_range(ref);
      maxRow = Math.max(maxRow, range.e.r + 20);
      maxCol = Math.max(maxCol, range.e.c + 6);

      for (let r = range.s.r; r <= range.e.r; r += 1) {
        const rowCells: Record<number, SpreadsheetCellData> = {};
        let hasCell = false;
        for (let c = range.s.c; c <= range.e.c; c += 1) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = ws[addr] as XLSX.CellObject | undefined;
          if (!cell) continue;
          const text = toDisplayString(cell);
          if (text !== '') {
            rowCells[c] = { text };
            hasCell = true;
          }
        }
        if (hasCell) {
          sheetObj.rows[r] = { cells: rowCells };
        }
      }
    }

    sheetObj.rows.len = maxRow;
    sheetObj.cols!.len = maxCol;

    if (Array.isArray(ws['!cols'])) {
      ws['!cols'].forEach((colInfo, idx) => {
        if (colInfo?.wpx) {
          sheetObj.cols![idx] = { width: Math.max(48, Math.round(colInfo.wpx)) };
        } else if (colInfo?.wch) {
          sheetObj.cols![idx] = { width: Math.max(48, Math.round(colInfo.wch * 8.5)) };
        }
      });
    }

    if (Array.isArray(ws['!merges'])) {
      for (const m of ws['!merges']) {
        const rangeStr = XLSX.utils.encode_range(m);
        sheetObj.merges!.push(rangeStr);
        const startRow = sheetObj.rows[m.s.r] || { cells: {} };
        sheetObj.rows[m.s.r] = startRow;
        const anchor = startRow.cells[m.s.c] || { text: '' };
        anchor.merge = [m.e.r - m.s.r, m.e.c - m.s.c];
        startRow.cells[m.s.c] = anchor;
      }
    }

    out.push(sheetObj);
  }

  if (out.length === 0) {
    out.push({
      name: 'Sheet1',
      rows: { len: 50 },
      cols: { len: 16 },
      merges: []
    });
  }

  return out;
}

export function parseExcelToSpreadsheetData(buffer: ArrayBuffer): SpreadsheetSheetData[] {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: true });
  return workbookToSpreadsheetData(wb);
}

function parseCellValue(rawText: string): XLSX.CellObject {
  if (rawText.startsWith('=')) {
    return { t: 'n', f: rawText.slice(1) };
  }
  const trimmed = rawText.trim();
  if (trimmed !== '' && !Number.isNaN(Number(trimmed)) && /^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { t: 'n', v: Number(trimmed) };
  }
  if (trimmed === 'TRUE' || trimmed === 'FALSE') {
    return { t: 'b', v: trimmed === 'TRUE' };
  }
  return { t: 's', v: rawText };
}

export function spreadsheetDataToWorkbook(sheets: SpreadsheetSheetData[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  sheets.forEach((sheet, idx) => {
    const rawName = (sheet.name || `Sheet${idx + 1}`).slice(0, 31) || `Sheet${idx + 1}`;
    let uniqueName = rawName;
    let suffix = 1;
    while (usedNames.has(uniqueName)) {
      uniqueName = `${rawName.slice(0, 27)}_${suffix++}`;
    }
    usedNames.add(uniqueName);

    const ws: XLSX.WorkSheet = {};
    let maxR = -1;
    let maxC = -1;

    for (const [rowKey, rowVal] of Object.entries(sheet.rows || {})) {
      if (rowKey === 'len') continue;
      const r = Number(rowKey);
      if (!Number.isInteger(r) || r < 0 || !rowVal || typeof rowVal !== 'object') continue;
      const cells = (rowVal as SpreadsheetRowData).cells || {};
      for (const [colKey, cellVal] of Object.entries(cells)) {
        const c = Number(colKey);
        if (!Number.isInteger(c) || c < 0 || !cellVal) continue;
        const text = cellVal.text !== undefined ? String(cellVal.text) : '';
        if (text === '' && !cellVal.merge) continue;
        const addr = XLSX.utils.encode_cell({ r, c });
        ws[addr] = text === '' ? { t: 's', v: '' } : parseCellValue(text);
        if (r > maxR) maxR = r;
        if (c > maxC) maxC = c;
      }
    }

    if (Array.isArray(sheet.merges) && sheet.merges.length > 0) {
      ws['!merges'] = sheet.merges.map((m) => {
        const range = XLSX.utils.decode_range(m);
        if (range.e.r > maxR) maxR = range.e.r;
        if (range.e.c > maxC) maxC = range.e.c;
        return range;
      });
    }

    if (sheet.cols) {
      const colWidths: XLSX.ColInfo[] = [];
      for (const [colKey, colMeta] of Object.entries(sheet.cols)) {
        if (colKey === 'len') continue;
        const c = Number(colKey);
        if (Number.isInteger(c) && colMeta && typeof colMeta === 'object' && colMeta.width) {
          colWidths[c] = { wpx: Number(colMeta.width) };
        }
      }
      if (colWidths.length > 0) {
        ws['!cols'] = colWidths;
      }
    }

    if (maxR >= 0 && maxC >= 0) {
      ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
    }

    XLSX.utils.book_append_sheet(wb, ws, uniqueName);
  });

  return wb;
}

export function exportSpreadsheetBlob(
  sheets: SpreadsheetSheetData[],
  filename: string
): { blob: Blob; mimeType: string } {
  const wb = spreadsheetDataToWorkbook(sheets);
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv')) {
    const firstSheet = wb.SheetNames[0];
    const csv = firstSheet ? XLSX.utils.sheet_to_csv(wb.Sheets[firstSheet]) : '';
    return {
      blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      mimeType: 'text/csv'
    };
  }
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  return {
    blob: new Blob([out], { type: mimeType }),
    mimeType
  };
}
