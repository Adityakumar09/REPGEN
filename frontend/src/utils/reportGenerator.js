import { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun, Table, TableRow, TableCell, WidthType, PageBreak, ShadingType, BorderStyle, AlignmentType, VerticalAlign } from "docx";
import { saveAs } from "file-saver";

// Hardened Base64 parser to prevent DOCX from silently dropping cached images
const base64ToUint8Array = (base64) => {
  const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
  // Strip out any invisible newlines or padding that crashes the Word renderer
  const cleanBase64 = base64Data.replace(/[^A-Za-z0-9+/=]/g, "");
  const binaryString = window.atob(cleanBase64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Exact Levithan Solid Black Table Borders
const tableBorders = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
};

// Helper for the Summary Table Cells
const createSummaryCell = (text, align = AlignmentType.LEFT, bold = false, color = "000000") => {
  return new TableCell({
    margins: { top: 100, bottom: 100, left: 100, right: 100 },
    borders: tableBorders,
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        alignment: align,
        children: [new TextRun({ text: text || "-", bold: bold, color: color, font: "Calibri", size: 22 })]
      })
    ]
  });
};

// Helper for the Detailed Section 2-Column Tables
const createRow = (label, content) => {
  let cellChildren = [];

  // FIX: If this is the Evidence section, do NOT try to parse it as bullet points. 
  // Drop the pre-formatted Image and Caption Paragraph objects directly into the cell.
  if (label === "Evidence") {
    cellChildren = content;
  } 
  // Handle Bullet Points for arrays of strings (Impact, Recommendation)
  else if (Array.isArray(content)) {
    if (content.length > 0) {
      cellChildren = content.map(item => new Paragraph({ 
        text: String(item), 
        bullet: { level: 0 },
        spacing: { before: 40, after: 40 },
        style: "NormalText"
      }));
    } else {
      cellChildren = [new Paragraph({ text: "-", style: "NormalText" })];
    }
  } 
  // Handle Standard Text strings
  else if (typeof content === 'string') {
    cellChildren = [new Paragraph({ 
      text: content, 
      spacing: { before: 40, after: 40 },
      style: "NormalText"
    })];
  } 
  // Fallback
  else {
    cellChildren = [new Paragraph({ text: "N/A", style: "NormalText" })]; 
  }

  return new TableRow({
    children: [
      new TableCell({
        width: { size: 25, type: WidthType.PERCENTAGE },
        shading: { fill: "F2F2F2", type: ShadingType.CLEAR, color: "auto" }, // Light gray header
        margins: { top: 100, bottom: 100, left: 150, right: 150 },
        borders: tableBorders,
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({ 
            children: [new TextRun({ text: label, bold: true, color: "1E293B", font: "Calibri", size: 22 })]
          })
        ],
      }),
      new TableCell({
        width: { size: 75, type: WidthType.PERCENTAGE },
        margins: { top: 100, bottom: 100, left: 150, right: 150 },
        borders: tableBorders,
        verticalAlign: VerticalAlign.CENTER,
        children: cellChildren,
      }),
    ],
  });
};

export const generateWordReport = async (findings) => {
  const enrichedFindings = findings.filter(f => f.ai_data);
  const sections = [];

  // --- Title Page Elements ---
  sections.push(
    new Paragraph({
      children: [new TextRun({ text: "LEVITHAN TECHNOLOGIES", bold: true, size: 56, color: "17538A", font: "Calibri" })], 
      alignment: AlignmentType.CENTER,
      spacing: { before: 1000, after: 800 }
    }),
    new Paragraph({
      children: [new TextRun({ text: "WEB APPLICATION VAPT\nLEVEL – 1 TEST REPORT", bold: true, size: 36, font: "Calibri" })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 800 }
    }),
    new Paragraph({ 
      text: `Prepared By:\nLEVITHAN TECHNOLOGIES PRIVATE LIMITED\n(${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })})`, 
      alignment: AlignmentType.CENTER, 
      style: "NormalText" 
    }),
    new Paragraph({ children: [new PageBreak()] }) 
  );

  // --- 9. Summary of Key Findings ---
  sections.push(
    new Paragraph({ 
      children: [new TextRun({ text: "9. Summary of Key Findings", bold: true, size: 32, font: "Calibri" })],
      spacing: { before: 200, after: 400 } 
    })
  );

  // Summary Table Header (Exact Widths & Levithan Blue)
  const summaryHeaderRow = new TableRow({
    tableHeader: true,
    children: [
      { text: "S. No.", width: 8 },
      { text: "Vulnerability Name", width: 40 },
      { text: "Severity", width: 15 },
      { text: "Risk Score", width: 12 },
      { text: "Status", width: 10 },
      { text: "CWE ID", width: 15 }
    ].map(col => 
      new TableCell({
        width: { size: col.width, type: WidthType.PERCENTAGE },
        shading: { fill: "17538A", type: ShadingType.CLEAR, color: "auto" },
        borders: tableBorders,
        margins: { top: 100, bottom: 100, left: 100, right: 100 },
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({ 
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: col.text, bold: true, color: "FFFFFF", font: "Calibri", size: 22 })] 
          })
        ]
      })
    )
  });

  // Summary Table Rows
  const summaryRows = enrichedFindings.map((finding, idx) => {
    const data = finding.ai_data;
    const sevColor = data.severity === "CRITICAL" ? "DC2626" : 
                     data.severity === "HIGH" ? "EA580C" :
                     data.severity === "MEDIUM" ? "D97706" :
                     data.severity === "LOW" ? "16A34A" : "3182CE";
    
    return new TableRow({
      children: [
        createSummaryCell(`${idx + 1}.`, AlignmentType.CENTER),
        createSummaryCell(data.title, AlignmentType.LEFT, true),
        createSummaryCell(data.severity, AlignmentType.CENTER, true, sevColor),
        createSummaryCell(data.cvss_score ? data.cvss_score.toString() : "-", AlignmentType.CENTER, true),
        createSummaryCell("OPEN", AlignmentType.CENTER, true, "1E293B"),
        createSummaryCell(data.cwe_id || "-", AlignmentType.CENTER, true)
      ]
    });
  });

  sections.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [summaryHeaderRow, ...summaryRows]
  }));
  sections.push(new Paragraph({ children: [new PageBreak()] }));

  // --- 11. Detailed Technical Report ---
  sections.push(
    new Paragraph({ 
      children: [new TextRun({ text: "11. Detailed Technical Report", bold: true, size: 32, font: "Calibri" })],
      spacing: { before: 200, after: 400 } 
    })
  );

  // Generate Each Vulnerability Table Section
  enrichedFindings.forEach((finding, idx) => {
    const data = finding.ai_data;

    // --- Process Evidence Images & Captions ---
    const evidenceChildren = [];
    if (finding.images && finding.images.length > 0) {
      finding.images.forEach((img, imgIdx) => {
        try {
          evidenceChildren.push(new Paragraph({
            children: [
              new ImageRun({
                data: base64ToUint8Array(img.base64),
                transformation: { width: 550, height: 300 } // Sized to fit standard Word Margins
              })
            ],
            spacing: { before: 100, after: 100 },
            alignment: AlignmentType.CENTER
          }));
          
          const captionText = data.poc_captions && data.poc_captions[imgIdx] 
            ? data.poc_captions[imgIdx] 
            : "Proof of Concept Evidence";
            
          evidenceChildren.push(new Paragraph({ 
            children: [new TextRun({ text: `Figure ${imgIdx + 1}: ${captionText}`, italics: true, size: 20, font: "Calibri" })],
            alignment: AlignmentType.CENTER,
            spacing: { after: 300 } 
          }));
        } catch (err) {
          console.error("Skipped image due to invalid Base64 string", err);
        }
      });
    } else {
      evidenceChildren.push(new Paragraph({ text: "No evidence provided.", style: "NormalText" }));
    }

    const cweNumber = data.cwe_id ? data.cwe_id.replace('CWE-', '') : '200';
    const referenceUrl = `https://cwe.mitre.org/data/definitions/${cweNumber}.html`;

    const findingTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        createRow("Severity", data.severity),
        createRow("Status", "OPEN"),
        createRow("CVSS Score", data.cvss_score ? data.cvss_score.toString() : "N/A"),
        createRow("CWE ID", data.cwe_id || "CWE-200"),
        createRow("Description", data.description),
        createRow("Impact", data.impact),
        createRow("Reference", referenceUrl),
        createRow("Remediation", data.recommendation),
        createRow("Affected Endpoint", data.affected_endpoints),
        createRow("Evidence", evidenceChildren), // Drops the fully formatted images and captions
      ]
    });

    // Page break before every subsequent vulnerability section
    sections.push(
      new Paragraph({ 
        children: [
          ...(idx > 0 ? [new PageBreak()] : []),
          new TextRun({ text: `11.${idx + 1} ${data.title} (OPEN)`, bold: true, size: 26, color: "000000", font: "Calibri" })
        ], 
        spacing: { before: 200, after: 200 } 
      }),
      findingTable
    );
  });

  const doc = new Document({
    styles: {
      paragraphStyles: [
        {
          id: "NormalText",
          name: "Normal Text",
          basedOn: "Normal",
          next: "Normal",
          run: { font: "Calibri", size: 22, color: "000000" }, // 11pt font
        },
      ],
    },
    sections: [{ children: sections }]
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, "Levithan_VAPT_Detailed_Technical_Report.docx");
};