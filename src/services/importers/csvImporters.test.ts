import { describe, expect, it } from 'vitest';
import { importBooksCsv, importCopiesCsv, importDocumentsCsv, importLoansCsv } from './csvImporters';

describe('CSV Importers', () => {
  it('parses Section 1 books.csv schema and catches duplicates and missing fields', () => {
    const csv = [
      'bookId,title,author,isbn,edition,category,subject,branch,semester,ddc,year',
      'BK-1,Algorithms,Cormen;Leiserson,978-0262046305,4th,Core Textbook,Algorithms,CSE,3,005.1,2022',
      'BK-1,Duplicate Book,Someone,111,1st,Ref,Algo,CSE,3,005,2020',
      ',Missing ID,Someone,222,1st,Ref,Algo,CSE,3,005,2020',
    ].join('\n');

    const result = importBooksCsv(csv);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].authors).toEqual(['Cormen', 'Leiserson']);
    expect(result.errors).toHaveLength(2);
  });

  it('parses copies.csv, loans.csv, and documents.csv cleanly', () => {
    const copies = importCopiesCsv(
      'copyId,bookId,barcode,floor,section,rack,shelf,status\nCP-1,BK-1,PVP-1,1,CSE Stacks,RACK-A1,S2,available'
    );
    expect(copies.rows[0].rack).toBe('RACK-A1');
    expect(copies.rows[0].locationId).toBe('LOC-F1-RACK-A1-S2');

    const loans = importLoansCsv(
      'loanId,userId,copyId,issueDate,dueDate,returnDate\nLN-1,USR-1,CP-1,2026-12-01,2026-12-05,\nLN-2,USR-1,CP-2,2026-11-01,2026-11-15,2026-11-12',
      new Map([['CP-1', 'BK-1'], ['CP-2', 'BK-2']]),
      '2026-12-09'
    );
    expect(loans.rows[0].status).toBe('overdue');
    expect(loans.rows[1].status).toBe('returned');

    const docs = importDocumentsCsv(
      'title,type,department,semester,subject,academicYear,fileName\nCS301 Paper,question-paper,CSE,5,Algo,2025-26,cs301.pdf'
    );
    expect(docs.rows[0].documentType).toBe('question-paper');
  });
});
