function escapePdfText(str = "") {
  return String(str)
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Builds a valid single-page PDF 1.4 binary Blob for the booking contract
 * and triggers an immediate download without external dependencies.
 */
export function downloadBookingContractPdf(contract) {
  const lines = [
    { text: "DECORHUB EVENT BOOKING CONTRACT", size: 15, bold: true },
    { text: `Contract ID: ${contract.contractId || "DRAFT"}   |   Date: ${new Date().toLocaleDateString("en-IN")}`, size: 9 },
    { text: "------------------------------------------------------------------------", size: 10 },
    { text: "1. PARTIES", size: 11, bold: true },
    { text: `Customer: ${contract.customerName} (${contract.customerEmail}, ${contract.customerPhone})`, size: 9.5 },
    { text: `Decorator Studio: ${contract.decoratorName}`, size: 9.5 },
    { text: "2. EVENT & VENUE DETAILS", size: 11, bold: true },
    { text: `Package: ${contract.packageTitle} (${contract.category})`, size: 9.5 },
    { text: `Event Date: ${contract.eventDate}   |   Time: ${contract.startTime || "--"} to ${contract.endTime || "--"}`, size: 9.5 },
    { text: `Venue: ${contract.venueName || "-"}, ${contract.venueAddress}`, size: 9.5 },
    { text: `City / Pincode: ${contract.city} - ${contract.pincode}`, size: 9.5 },
    { text: "3. PAYMENT SCHEDULE (INR)", size: 11, bold: true },
    { text: `Base Package Price: Rs. ${contract.basePrice}`, size: 9.5 },
    { text: `Add-ons: Rs. ${contract.addonsTotal}   |   Transport: Rs. ${contract.transportFee}   |   Taxes: Rs. ${contract.taxAmount}`, size: 9.5 },
    { text: `Total Contract Value: Rs. ${contract.totalAmount}`, size: 10, bold: true },
    { text: `40% Advance (Due Now to Confirm): Rs. ${contract.advanceAmount}`, size: 9.5 },
    { text: `60% Balance (Due Upon On-Site Sign-Off): Rs. ${contract.remainingAmount}`, size: 9.5 },
    { text: "4. BOOKING TERMS & CANCELLATION POLICY", size: 11, bold: true },
    { text: "- Slot lock is held for 10 minutes pending 40% advance payment.", size: 9 },
    { text: "- Booking is confirmed only after successful advance payment.", size: 9 },
    { text: "- Cancellation >= 14 days before event: 80% of advance refundable.", size: 9 },
    { text: "- Cancellation 7-13 days before event: 50% of advance refundable.", size: 9 },
    { text: "- Cancellation < 7 days before event: advance is non-refundable.", size: 9 },
    { text: "- Remaining 60% is settled after setup verification and customer sign-off.", size: 9 },
  ];

  if (contract.specialInstructions) {
    lines.push({ text: `Special Instructions: ${contract.specialInstructions.slice(0, 90)}`, size: 9 });
  }

  let stream = "BT\n";
  let y = 760;
  for (const line of lines) {
    const font = line.bold ? "/F2" : "/F1";
    stream += `${font} ${line.size} Tf\n1 0 0 1 48 ${y} Tm\n(${escapePdfText(line.text)}) Tj\n`;
    y -= line.size >= 11 ? 20 : 15;
  }
  stream += "ET\n";

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `DecorHub_Contract_${contract.contractId || "Booking"}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
