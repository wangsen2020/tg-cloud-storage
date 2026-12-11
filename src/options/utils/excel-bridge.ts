import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';

export interface SpreadsheetStyleData {
  bgcolor?: string;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  textwrap?: boolean;
  strike?: boolean;
  underline?: boolean;
  color?: string;
  border?: {
    left?: [string, string];
    right?: [string, string];
    top?: [string, string];
    bottom?: [string, string];
  };
  font?: {
    name?: string;
    size?: number;
    bold?: boolean;
    italic?: boolean;
  };
}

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
  styles?: SpreadsheetStyleData[];
  merges?: string[];
  rows: Record<number, SpreadsheetRowData> & { len?: number };
  cols?: Record<number, { width?: number }> & { len?: number };
}

const SIMPLE_FORMULA_RE = /^(SUM|AVERAGE|MAX|MIN|CONCAT)\(([A-Z]+\d+(:[A-Z]+\d+)?(,[A-Z]+\d+(:[A-Z]+\d+)?)*)\)$/i;

export function isSupportedSpreadsheetFormula(formula: string): boolean {
  const clean = formula.trim().replace(/^=/, '');
  return SIMPLE_FORMULA_RE.test(clean);
}

function argbToHex(argb: string | undefined): string | undefined {
  if (!argb) return undefined;
  const hex = argb.replace(/^#/, '').trim();
  if (hex.length === 8) {
    return `#${hex.slice(2).toLowerCase()}`;
  }
  if (hex.length === 6) {
    return `#${hex.toLowerCase()}`;
  }
  return undefined;
}

function excelColorToHex(color: Partial<ExcelJS.Color> | undefined): string | undefined {
  if (!color) return undefined;
  if (color.argb) return argbToHex(color.argb);
  return undefined;
}

function mapBorderEdge(
  edge: Partial<ExcelJS.Border> | undefined
): [string, string] | undefined {
  if (!edge || !edge.style) return undefined;
  const styleMap: Record<string, string> = {
    thin: 'thin',
    medium: 'medium',
    thick: 'thick',
    dotted: 'dotted',
    dashed: 'dashed',
    double: 'double'
  };
  const mapped = styleMap[edge.style] || 'thin';
  const color = excelColorToHex(edge.color) || '#cbd5e1';
  return [mapped, color];
}

function extractExcelJsStyle(cell: ExcelJS.Cell): SpreadsheetStyleData | null {
  const style: SpreadsheetStyleData = {};
  let hasAny = false;

  if (cell.fill && cell.fill.type === 'pattern' && cell.fill.pattern !== 'none') {
    const bg = excelColorToHex(cell.fill.fgColor);
    if (bg) {
      style.bgcolor = bg;
      hasAny = true;
    }
  }

  if (cell.font) {
    const font: NonNullable<SpreadsheetStyleData['font']> = {};
    if (cell.font.name) font.name = cell.font.name;
    if (cell.font.size) font.size = Math.round(cell.font.size);
    if (cell.font.bold) font.bold = true;
    if (cell.font.italic) font.italic = true;
    if (Object.keys(font).length > 0) {
      style.font = font;
      hasAny = true;
    }
    const fg = excelColorToHex(cell.font.color);
    if (fg) {
      style.color = fg;
      hasAny = true;
    }
    if (cell.font.strike) {
      style.strike = true;
      hasAny = true;
    }
    if (cell.font.underline) {
      style.underline = true;
      hasAny = true;
    }
  }

  if (cell.alignment) {
    const h = cell.alignment.horizontal;
    if (h === 'left' || h === 'center' || h === 'right') {
      style.align = h;
      hasAny = true;
    }
    const v = cell.alignment.vertical;
    if (v === 'top' || v === 'middle' || v === 'bottom') {
      style.valign = v;
      hasAny = true;
    }
    if (cell.alignment.wrapText) {
      style.textwrap = true;
      hasAny = true;
    }
  }

  if (cell.border) {
    const border: NonNullable<SpreadsheetStyleData['border']> = {};
    const left = mapBorderEdge(cell.border.left);
    const right = mapBorderEdge(cell.border.right);
    const top = mapBorderEdge(cell.border.top);
    const bottom = mapBorderEdge(cell.border.bottom);
    if (left) border.left = left;
    if (right) border.right = right;
    if (top) border.top = top;
    if (bottom) border.bottom = bottom;
    if (Object.keys(border).length > 0) {
      style.border = border;
      hasAny = true;
    }
  }

  return hasAny ? style : null;
}

function formatExcelJsCellText(cell: ExcelJS.Cell): string {
  const val = cell.value;
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'object') {
    if ('formula' in val || 'sharedFormula' in val) {
      const fVal = val as ExcelJS.CellFormulaValue;
      if (fVal.formula && isSupportedSpreadsheetFormula(fVal.formula)) {
        return fVal.formula.startsWith('=') ? fVal.formula : `=${fVal.formula}`;
      }
      if (fVal.result !== undefined && fVal.result !== null) {
        if (typeof fVal.result === 'object' && 'error' in fVal.result) {
          return String(fVal.result.error);
        }
        if (fVal.result instanceof Date) return fVal.result.toISOString().slice(0, 10);
        return String(fVal.result);
      }
      return '';
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text).join('');
    }
    if ('text' in val) {
      return String((val as ExcelJS.CellHyperlinkValue).text ?? '');
    }
    if ('error' in val) {
      return String((val as ExcelJS.CellErrorValue).error);
    }
  }
  return String(val);
}

export async function parseExcelJsToSpreadsheetData(
  buffer: ArrayBuffer
): Promise<SpreadsheetSheetData[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  const out: SpreadsheetSheetData[] = [];

  for (const ws of wb.worksheets) {
    const styles: SpreadsheetStyleData[] = [];
    const styleIndexMap = new Map<string, number>();

    const getStyleIndex = (style: SpreadsheetStyleData | null): number | undefined => {
      if (!style) return undefined;
      const key = JSON.stringify(style);
      const existing = styleIndexMap.get(key);
      if (existing !== undefined) return existing;
      const idx = styles.length;
      styles.push(style);
      styleIndexMap.set(key, idx);
      return idx;
    };

    const sheetObj: SpreadsheetSheetData = {
      name: ws.name,
      styles,
      rows: {},
      cols: {},
      merges: []
    };

    const rowCount = Math.max(50, ws.rowCount + 20);
    const colCount = Math.max(16, ws.columnCount + 6);
    sheetObj.rows.len = rowCount;
    sheetObj.cols!.len = colCount;

    const maxColsSeen = Math.max(ws.columnCount, ws.columns?.length || 0);
    for (let c = 1; c <= maxColsSeen; c += 1) {
      const col = ws.getColumn(c);
      if (col.width) {
        sheetObj.cols![c - 1] = {
          width: Math.min(460, Math.max(52, Math.round(col.width * 8.5)))
        };
      }
    }

    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const rIdx = rowNumber - 1;
      const rowCells: Record<number, SpreadsheetCellData> = {};
      let maxLines = 1;
      let hasContent = false;

      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        // Skip slave cells inside merged ranges (master cell holds value/style)
        if (cell.isMerged && cell.master && cell.master.address !== cell.address) {
          return;
        }
        const cIdx = colNumber - 1;
        const text = formatExcelJsCellText(cell);
        const styleIdx = getStyleIndex(extractExcelJsStyle(cell));
        if (text === '' && styleIdx === undefined) return;

        const cellData: SpreadsheetCellData = {};
        if (text !== '') cellData.text = text;
        if (styleIdx !== undefined) cellData.style = styleIdx;
        rowCells[cIdx] = cellData;
        hasContent = true;

        if (text) {
          const explicitLines = text.split('\n').length;
          const colWidthPx = sheetObj.cols?.[cIdx]?.width ?? 100;
          const approxCharsPerLine = Math.max(8, Math.floor(colWidthPx / 9));
          const wrappedLines = Math.ceil(text.length / approxCharsPerLine);
          maxLines = Math.max(maxLines, explicitLines, Math.min(wrappedLines, 12));
        }
      });

      if (hasContent || row.height) {
        const computedHeight = row.height
          ? Math.max(25, Math.round(row.height * 1.333))
          : maxLines > 1
            ? Math.min(360, Math.max(25, maxLines * 19 + 10))
            : undefined;
        sheetObj.rows[rIdx] = {
          cells: rowCells,
          ...(computedHeight ? { height: computedHeight } : {})
        };
      }
    });

    const mergeList = (ws.model?.merges as string[] | undefined) || [];
    for (const rangeStr of mergeList) {
      const decoded = XLSX.utils.decode_range(rangeStr);
      sheetObj.merges!.push(rangeStr);
      const startRow = sheetObj.rows[decoded.s.r] || { cells: {} };
      sheetObj.rows[decoded.s.r] = startRow;
      const anchor = startRow.cells[decoded.s.c] || { text: '' };
      anchor.merge = [decoded.e.r - decoded.s.r, decoded.e.c - decoded.s.c];
      startRow.cells[decoded.s.c] = anchor;
    }

    out.push(sheetObj);
  }

  if (out.length === 0) {
    out.push({
      name: 'Sheet1',
      styles: [],
      rows: { len: 50 },
      cols: { len: 16 },
      merges: []
    });
  }

  return out;
}

function toDisplayString(cell: XLSX.CellObject | undefined): string {
  if (!cell) return '';
  if (cell.f) {
    if (isSupportedSpreadsheetFormula(cell.f)) {
      return cell.f.startsWith('=') ? cell.f : `=${cell.f}`;
    }
    if (cell.v !== undefined && cell.v !== null) {
      return String(cell.v);
    }
    return cell.w !== undefined ? String(cell.w) : '';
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
      styles: [],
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
      styles: [],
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

export async function parseSpreadsheetFile(
  buffer: ArrayBuffer,
  filename: string
): Promise<SpreadsheetSheetData[]> {
  if (filename.toLowerCase().endsWith('.xlsx')) {
    try {
      return await parseExcelJsToSpreadsheetData(buffer);
    } catch {
      // Fallback to SheetJS if a non-standard xlsx fails ExcelJS strict zip parsing
    }
  }
  return parseExcelToSpreadsheetData(buffer);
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
