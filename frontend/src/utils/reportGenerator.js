import { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun, Table, TableRow, TableCell, WidthType, PageBreak, ShadingType, BorderStyle } from "docx";
import { saveAs } from "file-saver";

const base64ToUint8Array = (base64) => {
  const binaryString = window.atob(base64.split(',')[1]);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Levithan standard table borders
const tableBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
    right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
};

// Helper function to create a Levithan standardized 2-column table row
const createRow = (label, content) => {
    let cellChildren = [];

    if (Array.isArray(content)) {
        // Handle Bullet Points for arrays
        cellChildren = content.map(item => new Paragraph({ 
            text: item, 
            bullet: { level: 0 },
            spacing: { before: 60, after: 60 },
            style: "NormalText"
        }));
    } else if (typeof content === 'string') {
        // Handle Standard Text
        cellChildren = [new Paragraph({ 
            text: content, 
            spacing: { before: 60, after: 60 },
            style: "NormalText"
        })];
    } else {
        // Handle complex objects (like Images)
        cellChildren = content; 
    }

    return new TableRow({
        children: [
            // Left Column (Header) - Light gray shading
            new TableCell({
                width: { size: 25, type: WidthType.PERCENTAGE },
                shading: { fill: "F3F4F6", type: ShadingType.CLEAR, color: "auto" },
                margins: { top: 100, bottom: 100, left: 100, right: 100 },
                borders: tableBorders,
                children: [
                    new Paragraph({ 
                        children: [new TextRun({ text: label, bold: true, color: "1E293B" })],
                        style: "NormalText"
                    })
                ],
            }),
            // Right Column (Content)
            new TableCell({
                width: { size: 75, type: WidthType.PERCENTAGE },
                margins: { top: 100, bottom: 100, left: 100, right: 100 },
                borders: tableBorders,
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
      children: [new TextRun({ text: "LEVITHAN TECHNOLOGIES", bold: true, size: 56, color: "17538A" })], // Levithan Blue
      alignment: "center",
      spacing: { after: 800 }
    }),
    new Paragraph({
      children: [new TextRun({ text: "WEB APPLICATION VAPT\nLEVEL – 1 TEST REPORT", bold: true, size: 36 })],
      alignment: "center",
      spacing: { after: 800 }
    }),
    new Paragraph({ text: "Prepared By:\nLEVITHAN TECHNOLOGIES PRIVATE LIMITED", alignment: "center", style: "NormalText" }),
    new Paragraph({ children: [new PageBreak()] }) // Force next page
  );

  // --- Detailed Technical Report Section ---
  sections.push(
    new Paragraph({ text: "11. Detailed Technical Report", heading: HeadingLevel.HEADING_1, spacing: { after: 400 } })
  );

  // --- Process Each Vulnerability ---
  enrichedFindings.forEach((finding, idx) => {
    const data = finding.ai_data;

    // Build Evidence Cell Children
    const evidenceChildren = [];
    if (finding.images && finding.images.length > 0) {
      finding.images.forEach((img, imgIdx) => {
        try {
          evidenceChildren.push(new Paragraph({
            children: [
              new ImageRun({
                data: base64ToUint8Array(img.base64),
                transformation: { width: 500, height: 280 } 
              })
            ],
            spacing: { after: 100, before: 100 },
            alignment: "center"
          }));
          
          // Apply individual Caption
          const captionText = data.poc_captions && data.poc_captions[imgIdx] 
            ? data.poc_captions[imgIdx] 
            : "Proof of Concept Evidence";
            
          evidenceChildren.push(new Paragraph({ 
            children: [new TextRun({ text: `Figure ${imgIdx + 1} ${captionText}`, italics: true, size: 20 })],
            alignment: "center",
            spacing: { after: 400 } 
          }));
        } catch (err) {
          console.error("Image parsing failed for DOCX");
        }
      });
    } else {
        evidenceChildren.push(new Paragraph({ text: "No evidence provided." }));
    }

    const referenceUrl = `https://cwe.mitre.org/data/definitions/${data.cwe_id.replace('CWE-', '')}.html`;

    // Construct the Table
    const findingTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            createRow("Severity", data.severity),
            createRow("Status", "OPEN"),
            createRow("CVSS Score", data.cvss_score.toString()),
            createRow("CWE ID", data.cwe_id),
            createRow("Description", data.description),
            createRow("Impact", data.impact),
            createRow("Reference", referenceUrl),
            createRow("Remediation", data.recommendation),
            createRow("Affected Endpoint", data.affected_endpoints),
            createRow("Evidence", evidenceChildren),
        ]
    });

    // Add Page Break before EVERY new vulnerability heading
    sections.push(
      new Paragraph({ 
        children: [
          new PageBreak(),
          new TextRun({ text: `11.${idx + 1} ${data.title} (OPEN)`, bold: true, size: 28, color: "1E293B" })
        ], 
        spacing: { before: 200, after: 200 } 
      }),
      findingTable
    );
  });

  // Create Document with Base Styles matching the template
  const doc = new Document({
    styles: {
        paragraphStyles: [
            {
                id: "NormalText",
                name: "Normal Text",
                basedOn: "Normal",
                next: "Normal",
                run: { font: "Calibri", size: 22, color: "000000" }, // standard 11pt font
            },
        ],
    },
    sections: [{
      properties: {},
      children: sections
    }]
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, "Levithan_VAPT_Report.docx");
};