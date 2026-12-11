import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  exportSpreadsheetBlob,
  parseExcelToSpreadsheetData,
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
});
