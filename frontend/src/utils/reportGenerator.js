import { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun, Table, TableRow, TableCell, WidthType, PageBreak, ShadingType, BorderStyle, AlignmentType, VerticalAlign, TableOfContents, Header, Footer, PageNumber } from "docx";
import { saveAs } from "file-saver";

const base64ToUint8Array = (base64) => {
  const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
  const cleanBase64 = base64Data.replace(/[^A-Za-z0-9+/=]/g, "");
  const binaryString = window.atob(cleanBase64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Exact ZYX Table Borders
const tableBorders = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
};

// Thick Black Border for PoC Images
const imageBorders = {
  top: { style: BorderStyle.SINGLE, size: 12, color: "000000" },
  bottom: { style: BorderStyle.SINGLE, size: 12, color: "000000" },
  left: { style: BorderStyle.SINGLE, size: 12, color: "000000" },
  right: { style: BorderStyle.SINGLE, size: 12, color: "000000" },
};

const createCell = (text, align = AlignmentType.LEFT, bold = false, color = "000000", fill = "auto", size = 22) => {
  return new TableCell({
    margins: { top: 100, bottom: 100, left: 100, right: 100 },
    borders: tableBorders,
    shading: { fill: fill, type: ShadingType.CLEAR, color: "auto" },
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        alignment: align,
        children: [new TextRun({ text: text || "", bold: bold, color: color, font: "Calibri", size: size })]
      })
    ]
  });
};

const createRow = (label, content) => {
  let cellChildren = [];

  if (label === "Evidence") {
    cellChildren = content;
  } else if (Array.isArray(content)) {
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
  } else if (typeof content === 'string') {
    cellChildren = [new Paragraph({ 
      text: content, 
      spacing: { before: 40, after: 40 },
      style: "NormalText"
    })];
  } else {
    cellChildren = [new Paragraph({ text: "N/A", style: "NormalText" })]; 
  }

  return new TableRow({
    children: [
      new TableCell({
        width: { size: 25, type: WidthType.PERCENTAGE },
        shading: { fill: "F2F2F2", type: ShadingType.CLEAR, color: "auto" }, 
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

export const generateWordReport = async (sortedFindings) => {
  const enrichedFindings = sortedFindings.filter(f => f.ai_data);
  const sections = [];

  // --- Title Page ---
  sections.push(
    new Paragraph({
      children: [new TextRun({ text: "ZYX TECHNOLOGIES", bold: true, size: 56, color: "17538A", font: "Calibri" })], 
      alignment: AlignmentType.CENTER,
      spacing: { before: 1000, after: 800 }
    }),
    new Paragraph({
      children: [new TextRun({ text: "WEB APPLICATION VAPT\nLEVEL – 1 TEST REPORT\nFOR\nCLIENT", bold: true, size: 36, font: "Calibri" })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 800 }
    }),
    new Paragraph({ 
      text: `Prepared By:\nZYX TECHNOLOGIES PRIVATE LIMITED\n(${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })})`, 
      alignment: AlignmentType.CENTER, 
      style: "NormalText" 
    })
  );

  // --- Table of Contents ---
  sections.push(new Paragraph({ children: [new PageBreak()] }));
  sections.push(
    new Paragraph({ text: "Table of Contents", heading: HeadingLevel.HEADING_1, spacing: { after: 200 } }),
    new TableOfContents("Table of Contents", {
        hyperlink: true,
        headingStyleRange: "1-3",
    })
  );

  // --- 1. Management Summary ---
  sections.push(new Paragraph({ children: [new PageBreak()] }));
  sections.push(
    new Paragraph({ text: "1. Management Summary", heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 200 } }),
    new Paragraph({ text: "1.1 Document Title", heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [createCell("Document Title", AlignmentType.LEFT, true), createCell("Web Application VAPT Level – 1 Test Report")] }),
        new TableRow({ children: [createCell("Type of Audit", AlignmentType.LEFT, true), createCell("Vulnerability Assessment and Penetration Testing")] }),
        new TableRow({ children: [createCell("Report No.", AlignmentType.LEFT, true), createCell("ZYX/")] }),
      ]
    }),
    new Paragraph({ text: "1.4 Contact Details", heading: HeadingLevel.HEADING_2, spacing: { before: 400, after: 100 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [createCell("Name", AlignmentType.LEFT, true), createCell("Mr. Varun Bansal")] }),
        new TableRow({ children: [createCell("Company", AlignmentType.LEFT, true), createCell("ZYX Technologies Pvt. Ltd.")] }),
      ]
    })
  );

  // --- 2. Scope & Assessment Details ---
  sections.push(new Paragraph({ children: [new PageBreak()] }));
  sections.push(
    new Paragraph({ text: "2. Scope, Scan (Test) and Report Details", heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 200 } }),
    new Paragraph({ text: "2.2 Assessment Details", heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [createCell("Test Conducted By", AlignmentType.LEFT, true), createCell("Aditya Kumar Singh")] }),
        new TableRow({ children: [createCell("Report Created By", AlignmentType.LEFT, true), createCell("Aditya Kumar Singh")] }),
        new TableRow({ children: [createCell("End Date", AlignmentType.LEFT, true), createCell(new Date().toLocaleDateString())] }),
      ]
    })
  );

  // --- Static Methodology Sections (3-8) ---
  sections.push(new Paragraph({ children: [new PageBreak()] }));
  sections.push(
    new Paragraph({ text: "3. Objective and Goal of Audit", heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 200 } }),
    new Paragraph({ text: "The primary objective of this audit, conducted by ZYX Technologies, is to identify, analyze, and document security vulnerabilities present within the client’s web application.", style: "NormalText" }),
    
    new Paragraph({ text: "4. Assessment Methodology", heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    new Paragraph({ text: "A hybrid approach is followed to perform the assessment that is a combination of tools is used to discover the wide range of vulnerabilities.", style: "NormalText" }),
    
    new Paragraph({ text: "5. Assessment Constraints", heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    new Paragraph({ text: "There were no assessment constraints in our security audit.", style: "NormalText" }),

    new Paragraph({ text: "6. Tools Used", heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
    new Paragraph({ text: "BurpSuite, Nmap, OWASP ZAP, Nuclei, Nikto, Wappalyzer.", style: "NormalText" })
  );

  // --- 9. Summary of Key Findings ---
  sections.push(new Paragraph({ children: [new PageBreak()] }));
  sections.push(
    new Paragraph({ text: "9. Summary of Key Findings", heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 400 } })
  );

  const summaryHeaderRow = new TableRow({
    tableHeader: true,
    children: [
      { text: "S. No.", width: 8 },
      { text: "Vulnerability Name", width: 40 },
      { text: "Severity", width: 15 },
      { text: "Risk Score", width: 12 },
      { text: "Status", width: 10 },
      { text: "CWE ID", width: 15 }
    ].map(col => createCell(col.text, AlignmentType.CENTER, true, "FFFFFF", "17538A"))
  });

  const summaryRows = enrichedFindings.map((finding, idx) => {
    const data = finding.ai_data;
    const sevColor = data.severity === "CRITICAL" ? "DC2626" : 
                     data.severity === "HIGH" ? "EA580C" :
                     data.severity === "MEDIUM" ? "D97706" :
                     data.severity === "LOW" ? "16A34A" : "3182CE";
    
    return new TableRow({
      children: [
        createCell(`${idx + 1}.`, AlignmentType.CENTER),
        createCell(data.title, AlignmentType.LEFT, true),
        createCell(data.severity, AlignmentType.CENTER, true, sevColor),
        createCell(data.cvss_score ? data.cvss_score.toString() : "-", AlignmentType.CENTER, true),
        createCell("OPEN", AlignmentType.CENTER, true, "1E293B"),
        createCell(data.cwe_id || "-", AlignmentType.CENTER, true)
      ]
    });
  });

  sections.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [summaryHeaderRow, ...summaryRows]
  }));

  // --- 11. Detailed Technical Report ---
  sections.push(new Paragraph({ children: [new PageBreak()] }));
  sections.push(
    new Paragraph({ text: "11. Detailed Technical Report", heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 400 } })
  );

  // Generate Each Vulnerability Table Section
  enrichedFindings.forEach((finding, idx) => {
    const data = finding.ai_data;
    const evidenceChildren = [];

    if (finding.images && finding.images.length > 0) {
      finding.images.forEach((img, imgIdx) => {
        try {
          // Wrap image inside a 1-cell Table to achieve the Thick Black Border
          evidenceChildren.push(new Table({
            alignment: AlignmentType.CENTER,
            borders: imageBorders,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    margins: { top: 0, bottom: 0, left: 0, right: 0 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new ImageRun({
                            data: base64ToUint8Array(img.base64),
                            transformation: { width: 420, height: 236 } 
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }));
          
          const captionText = data.poc_captions && data.poc_captions[imgIdx] ? data.poc_captions[imgIdx] : "Proof of Concept Evidence";
            
          evidenceChildren.push(new Paragraph({ 
            children: [new TextRun({ text: `Figure ${imgIdx + 1}: ${captionText}`, italics: true, size: 18, font: "Calibri" })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 100, after: 300 } 
          }));
        } catch (err) {
          console.error("Skipped image due to parsing error", err);
        }
      });
    } else {
      evidenceChildren.push(new Paragraph({ text: "No evidence provided.", style: "NormalText" }));
    }

    const cweNumber = data.cwe_id ? data.cwe_id.replace('CWE-', '') : '200';
    const findingTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        createRow("Severity", data.severity),
        createRow("Status", "OPEN"),
        createRow("CVSS Score", data.cvss_score ? data.cvss_score.toString() : "N/A"),
        createRow("CWE ID", data.cwe_id || "CWE-200"),
        createRow("Description", data.description),
        createRow("Impact", data.impact),
        createRow("Reference", `https://cwe.mitre.org/data/definitions/${cweNumber}.html`),
        createRow("Remediation", data.recommendation),
        createRow("Affected Endpoint", data.affected_endpoints),
        createRow("Evidence", evidenceChildren), 
      ]
    });

    sections.push(new Paragraph({ children: [new PageBreak()] }));
    sections.push(
      new Paragraph({ 
        text: `11.${idx + 1} ${data.title} (OPEN)`, 
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 200 } 
      }),
      findingTable
    );
  });

  // --- 12. Conclusion ---
  sections.push(new Paragraph({ children: [new PageBreak()] }));
  sections.push(
    new Paragraph({ text: "12. Conclusion", heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 200 } }),
    new Paragraph({ text: `As per the test outcome, ZYX Technologies conducted a security assessment on the target server and identified a total of ${enrichedFindings.length} vulnerabilities.`, style: "NormalText", spacing: { after: 400 } }),
    new Paragraph({ text: "THE END OF DOCUMENT", alignment: AlignmentType.CENTER, style: "NormalText", spacing: { before: 600 } })
  );

  const doc = new Document({
    features: {
      updateFields: true, // Forces Word to recalculate Table of Contents page numbers immediately upon opening
    },
    styles: {
      paragraphStyles: [
        { id: "NormalText", name: "Normal Text", basedOn: "Normal", next: "Normal", run: { font: "Calibri", size: 22, color: "000000" } },
      ],
    },
    sections: [{
      properties: {
        page: {
          margin: { top: 1000, right: 1000, bottom: 1000, left: 1000 },
        }
      },
      // --- HEADER ---
      headers: {
        default: new Header({
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [new TextRun({ text: "ZYX Technologies | VAPT Report", color: "94A3B8", size: 18, font: "Calibri" })]
            })
          ]
        })
      },
      // --- FOOTER & WATERMARK ---
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: "CONFIDENTIAL", bold: true, color: "DC2626", size: 20, font: "Calibri" }),
                new TextRun({ text: " | Page ", color: "64748B", size: 18, font: "Calibri" }),
                new TextRun({ children: [PageNumber.CURRENT], color: "64748B", size: 18, font: "Calibri" }),
                new TextRun({ text: " of ", color: "64748B", size: 18, font: "Calibri" }),
                new TextRun({ children: [PageNumber.TOTAL_PAGES], color: "64748B", size: 18, font: "Calibri" })
              ]
            })
          ]
        })
      },
      children: sections 
    }]
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, "ZYX_VAPT_Level1_Report.docx");
};