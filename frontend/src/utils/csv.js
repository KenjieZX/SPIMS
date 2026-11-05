const escape = (value) => {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// Downloads rows as a CSV that opens correctly in Excel (UTF-8 BOM).
export const downloadCsv = (filename, header, rows) => {
  const text = [header, ...rows].map((r) => r.map(escape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

// <input type="date"> value → ISO instant at the start / end of that local day
export const dayStart = (d) => (d ? new Date(`${d}T00:00:00`).toISOString() : '');
export const dayEnd = (d) => (d ? new Date(`${d}T23:59:59.999`).toISOString() : '');
