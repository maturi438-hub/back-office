export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  options?: { bom?: boolean },
): void {
  const sanitizeCell = (cell: string | number): string => {
    const raw = String(cell ?? '');
    // Guard against spreadsheet formula injection for non-numeric text starting with =, +, -, @, tab, or CR
    const isFormulaRisk =
      typeof cell === 'string' &&
      /^[=+\-@\t\r]/.test(raw) &&
      !/^-?\d+(\.\d+)?$/.test(raw.trim());
    const safe = isFormulaRisk ? `'${raw}` : raw;
    if (safe.includes(',') || safe.includes('"') || safe.includes('\n') || safe.includes('\r')) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const csvLines = [
    headers.map(sanitizeCell).join(','),
    ...rows.map((row) => row.map(sanitizeCell).join(',')),
  ];

  const prefix = options?.bom ? '\uFEFF' : '';
  const blob = new Blob([prefix + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
