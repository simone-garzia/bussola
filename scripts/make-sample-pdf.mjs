import { writeFileSync } from "node:fs";
// PDF 1.4 minimale con una pagina e un testo, generato con offset xref corretti.
const content = "BT /F1 20 Tf 56 760 Td (Bussola - biglietto di esempio) Tj ET\nBT /F1 12 Tf 56 730 Td (Volo AZ 318 - Roma FCO -> Parigi CDG - 16 gennaio 2027) Tj ET\nBT /F1 12 Tf 56 710 Td (Questo file serve solo a provare gli allegati dell'app.) Tj ET";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
];
let pdf = "%PDF-1.4\n";
const offsets = [];
objects.forEach((body, i) => { offsets.push(Buffer.byteLength(pdf, "latin1")); pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; });
const xref = Buffer.byteLength(pdf, "latin1");
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
writeFileSync("samples/biglietto-esempio.pdf", Buffer.from(pdf, "latin1"));
console.log("Creato samples/biglietto-esempio.pdf", Buffer.byteLength(pdf, "latin1"), "byte");
