import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import {
  exportSpreadsheetBlob,
  isSupportedSpreadsheetFormula,
  parseExcelToSpreadsheetData,
  parseSpreadsheetFile,
  spreadsheetDataToWorkbook
} from '../src/options/utils/excel-bridge';

describe('excel-bridge', () => {
  it('round-trips xlsx workbook through x-data-spreadsheet format', async () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['科目', '分数', '备注'],
      ['高等数学', 96, '期末'],
      ['线性代数', 89, '']
    ]);
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 0 } }];
    XLSX.utils.book_append_sheet(wb, ws, '成绩单');
    const raw = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;

    const sheets = parseExcelToSpreadsheetData(raw);
    expect(sheets).toHaveLength(1);
    expect(sheets[0].name).toBe('成绩单');
    expect(sheets[0].rows[0].cells[0].text).toBe('科目');
    expect(sheets[0].rows[1].cells[1].text).toBe('96');

    // Edit cell B2 -> 99
    sheets[0].rows[1].cells[1].text = '99';
    const { blob, mimeType } = exportSpreadsheetBlob(sheets, 'grades.xlsx');
    expect(mimeType).toContain('spreadsheetml');

    const roundTripped = spreadsheetDataToWorkbook(
      parseExcelToSpreadsheetData(await blob.arrayBuffer())
    );
    const outSheet = roundTripped.Sheets['成绩单'];
    expect(outSheet['B2'].v).toBe(99);
    expect(outSheet['A2'].v).toBe('高等数学');
  });

  it('exports csv when filename ends with .csv', async () => {
    const { blob, mimeType } = exportSpreadsheetBlob(
      [
        {
          name: 'Sheet1',
          rows: {
            0: { cells: { 0: { text: 'Name' }, 1: { text: 'Age' } } },
            1: { cells: { 0: { text: 'Alice' }, 1: { text: '22' } } }
          }
        }
      ],
      'users.csv'
    );
    expect(mimeType).toBe('text/csv');
    const text = await blob.text();
    expect(text).toContain('Name,Age');
    expect(text).toContain('Alice,22');
  });

  it('preserves ExcelJS fills, fonts, merges, row heights, and safely falls back on nested IF/OR formulas', async () => {
    expect(isSupportedSpreadsheetFormula('=SUM(A1:A5)')).toBe(true);
    expect(isSupportedSpreadsheetFormula('=IF(OR(F4="",G4=""),"",F4-G4)')).toBe(false);

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('11月');
    ws.mergeCells('A1:H1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'XY绩效系数打分表';
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5496' } };
    titleCell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 14 };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    ws.getCell('F4').value = 0.9;
    ws.getCell('G4').value = 0.2;
    ws.getCell('H4').value = { formula: 'IF(OR(F4="",G4=""),"",F4-G4)', result: 0.7 };
    ws.getRow(4).height = 48;
    ws.getColumn(9).width = 40;

    const buffer = await wb.xlsx.writeBuffer();
    const sheets = await parseSpreadsheetFile(buffer as ArrayBuffer, 'SCRM.xlsx');

    expect(sheets).toHaveLength(1);
    expect(sheets[0].name).toBe('11月');
    expect(sheets[0].merges).toContain('A1:H1');
    expect(sheets[0].rows[0].cells[0].merge).toEqual([0, 7]);
    const styleIdx = sheets[0].rows[0].cells[0].style!;
    expect(sheets[0].styles?.[styleIdx]).toMatchObject({
      bgcolor: '#2f5496',
      color: '#ffffff',
      align: 'center',
      valign: 'middle',
      font: { bold: true, size: 14 }
    });
    // Cached result is preserved instead of crashing x-data-spreadsheet with nested IF/OR
    expect(sheets[0].rows[3].cells[7].text).toBe('0.7');
    expect(sheets[0].rows[3].height).toBe(64);
    expect(sheets[0].cols?.[8].width).toBe(340);
  });
});
