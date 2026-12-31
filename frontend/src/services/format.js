export const money = (value) => `Rs. ${Number(value || 0).toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;

export const time = (value) => {
  if (!value) return "–";
  const [hours, minutes] = value.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
};

export const date = (value) => (value
  ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");

export const month = (value) => new Date(`${value}T00:00:00`)
  .toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export const plural = (count, word, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

/** Areas a route serves, in travel order, for a one-line summary. */
export const areas = (stops) => [...new Set(stops.map((stop) => stop.area).filter(Boolean))];

export function downloadCsv(filename, rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    // Text such as "=1+1" would run as a formula when the file opens in Excel.
    if (typeof value === "string" && /^[=+\-@\t]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const csv = `\ufeff${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
