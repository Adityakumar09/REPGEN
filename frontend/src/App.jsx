import { useState, useMemo } from 'react';
import axios from 'axios';
import { generateWordReport } from './utils/reportGenerator';
import { Upload, FileType, ShieldAlert, Link as LinkIcon, Terminal, Sparkles, Activity, TableProperties, RefreshCw, Layers, Edit3, Download } from 'lucide-react';
import './App.css';

// Priority map for sorting vulnerabilities
const SEVERITY_RANK = { "CRITICAL": 5, "HIGH": 4, "MEDIUM": 3, "LOW": 2, "INFORMATIONAL": 1, "PENDING": 0 };

function App() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [bulkEnriching, setBulkEnriching] = useState(false);
  
  const [findings, setFindings] = useState(null);
  const [activeFinding, setActiveFinding] = useState(null);
  const [viewMode, setViewMode] = useState('summary'); 

  // --- Utility Functions ---
  const cleanXmlText = (xmlString) => {
    try {
      if (!xmlString) return '';
      let text = xmlString.replace(/<[^>]+>/g, ''); 
      return text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').trim();
    } catch (e) {
      console.error("XML Parsing Error", e);
      return "Error parsing content.";
    }
  };

  const extractUrls = (text) => {
    try {
      const urlRegex = /(https?:\/\/[^\s]+)/g;
      const matches = text.match(urlRegex);
      return matches ? [...new Set(matches)] : [];
    } catch (e) {
      return [];
    }
  };

  // --- Dynamic Sorting Engine (High to Low) ---
  const sortedFindings = useMemo(() => {
    if (!findings) return null;
    return [...findings].sort((a, b) => {
      const rankA = a.ai_data ? SEVERITY_RANK[a.ai_data.severity] || 0 : 0;
      const rankB = b.ai_data ? SEVERITY_RANK[b.ai_data.severity] || 0 : 0;
      return rankB - rankA;
    });
  }, [findings]);

  const processedFinding = useMemo(() => {
    if (!activeFinding) return null;
    return { 
      ...activeFinding, 
      cleanText: cleanXmlText(activeFinding.content), 
      endpoints: extractUrls(cleanXmlText(activeFinding.content)) 
    };
  }, [activeFinding]);

  // --- Event Handlers ---
  const handleFileChange = (e) => {
    try {
      const selectedFile = e.target.files[0];
      if (selectedFile && selectedFile.name.endsWith('.ctb')) {
        setFile(selectedFile);
      } else {
        alert('Please select a valid .ctb file.');
      }
    } catch (err) {
      console.error("File selection error", err);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('ctb_file', file);
      const response = await axios.post('http://localhost:5000/api/upload', formData);
      setFindings(response.data.data);
      setViewMode('summary');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to connect to the backend server.');
    } finally {
      setLoading(false);
    }
  };

  const handleEnrichSingle = async (findingToEnrich, requestedSeverity = null, requestedTitle = null) => {
    setEnriching(true);
    try {
      const response = await axios.post('http://localhost:5000/api/enrich', {
        title: findingToEnrich.title,
        content: findingToEnrich.content,
        images: findingToEnrich.images,
        requested_severity: requestedSeverity,
        requested_title: requestedTitle
      });

      const aiData = response.data.enrichedData.vulnerability;
      
      setFindings(prevFindings => {
        const updated = prevFindings.map(f => 
          f.node_id === findingToEnrich.node_id ? { ...f, ai_data: aiData } : f
        );
        if (activeFinding?.node_id === findingToEnrich.node_id) {
          setActiveFinding(updated.find(f => f.node_id === findingToEnrich.node_id));
        }
        return updated;
      });
    } catch (err) {
      alert("AI Analysis failed. Check the server logs for quota limits.");
      console.error(err);
    } finally {
      setEnriching(false);
    }
  };

  const handleBulkEnrich = async () => {
    setBulkEnriching(true);
    try {
      const unEnriched = findings.filter(f => !f.ai_data);
      for (let i = 0; i < unEnriched.length; i++) {
        await handleEnrichSingle(unEnriched[i]);
        if (i < unEnriched.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 4000));
        }
      }
    } catch (err) {
      alert("Bulk enrichment encountered an error.");
    } finally {
      setBulkEnriching(false);
    }
  };

  const triggerExport = async () => {
    try {
      await generateWordReport(sortedFindings);
    } catch (error) {
      alert("Failed to generate Word document. See console for details.");
      console.error(error);
    }
  };

  const openDetailView = (finding) => {
    setActiveFinding(finding);
    setViewMode('detail');
  };

  // --- Render ---
  if (!findings) {
    return (
      <div style={{ minHeight: '100vh', width: '100vw', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="neu-card" style={{ maxWidth: '500px', width: '100%', textAlign: 'center' }}>
          <h1 style={{ margin: '0 0 0.5rem 0' }}>VAPT Engine</h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Upload CherryTree Audit Database</p>
          <div className="neu-inset" style={{ marginBottom: '2rem' }}>
            <input type="file" accept=".ctb" onChange={handleFileChange} style={{ width: '100%' }} />
          </div>
          <button onClick={handleUpload} disabled={!file || loading} className="neu-btn neu-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            <Upload size={18} /> {loading ? 'Extracting...' : 'Upload & Parse'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* SIDEBAR */}
      <div className="sidebar">
        <div style={{ paddingBottom: '1.5rem', borderBottom: '1px solid #cbd5e1' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Findings Explorer</h2>
          <div style={{ marginTop: '0.25rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>{findings.length} Nodes Extracted</div>
          <button onClick={() => setViewMode('summary')} className="neu-btn" style={{ marginTop: '1rem', width: '100%', justifyContent: 'center' }}>
            <TableProperties size={16} /> View Summary Table
          </button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', marginTop: '1rem' }}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {sortedFindings.map(finding => (
              <li key={finding.node_id} onClick={() => openDetailView(finding)} style={{ padding: '0.8rem 1rem', borderRadius: '10px', cursor: 'pointer', marginBottom: '0.5rem', background: activeFinding?.node_id === finding.node_id && viewMode === 'detail' ? 'rgba(49, 130, 206, 0.15)' : 'transparent' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <ShieldAlert size={16} color={finding.ai_data ? '#38a169' : '#d69e2e'} />
                  <span style={{ fontWeight: '500', fontSize: '0.85rem' }}>{finding.ai_data ? finding.ai_data.title : finding.title}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* MAIN PANEL */}
      <div className="main-panel">
        {viewMode === 'summary' && (
          <div className="neu-card" style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
              <h2 style={{ margin: 0 }}>Summary of Key Findings</h2>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <button onClick={handleBulkEnrich} disabled={bulkEnriching} className="neu-btn">
                  {bulkEnriching ? <RefreshCw size={16} className="animate-spin" /> : <Layers size={16} />}
                  {bulkEnriching ? 'Enriching...' : 'Bulk Enrich All'}
                </button>
                <button onClick={triggerExport} disabled={!findings.some(f => f.ai_data)} className="neu-btn neu-btn-primary">
                  <Download size={16} /> Download .docx Report
                </button>
              </div>
            </div>

            <div className="summary-table-wrapper">
              <table className="summary-table">
                <thead>
                  <tr>
                    <th style={{ width: '60px' }}>S.No.</th>
                    <th>Vulnerability Name</th>
                    <th style={{ width: '120px' }}>Severity</th>
                    <th style={{ width: '100px', textAlign: 'center' }}>CVSS</th>
                    <th style={{ width: '100px', textAlign: 'center' }}>Status</th>
                    <th style={{ width: '120px', textAlign: 'center' }}>CWE ID</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedFindings.map((finding, idx) => (
                    <tr key={finding.node_id} onClick={() => openDetailView(finding)} style={{ cursor: 'pointer' }}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}.</td>
                      <td style={{ fontWeight: '600' }}>{finding.ai_data ? finding.ai_data.title : finding.title}</td>
                      <td className={`sev-${finding.ai_data?.severity || 'INFORMATIONAL'}`}>{finding.ai_data ? finding.ai_data.severity : 'Pending'}</td>
                      <td style={{ textAlign: 'center' }}>{finding.ai_data ? finding.ai_data.cvss_score : '-'}</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>OPEN</td>
                      <td style={{ textAlign: 'center' }}>{finding.ai_data ? finding.ai_data.cwe_id : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {viewMode === 'detail' && processedFinding && (
          <div className="neu-card" style={{ maxWidth: '1000px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '2rem' }}>{processedFinding.ai_data ? processedFinding.ai_data.title : processedFinding.title}</h1>
                {processedFinding.ai_data?.suggested_titles && (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
                    <Edit3 size={14} color="var(--text-muted)" />
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Suggestions:</span>
                    {processedFinding.ai_data.suggested_titles.map((t, i) => (
                      <button key={i} onClick={() => handleEnrichSingle(processedFinding, processedFinding.ai_data.severity, t)} className="neu-btn" style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}>{t}</button>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button onClick={() => handleEnrichSingle(processedFinding)} disabled={enriching} className="neu-btn neu-btn-primary">
                  <Sparkles size={16} /> {enriching ? 'Analyzing...' : 'Re-Analyze'}
                </button>
                {processedFinding.ai_data && (
                  <select className="neu-btn" value={processedFinding.ai_data.severity} onChange={(e) => handleEnrichSingle(processedFinding, e.target.value, processedFinding.ai_data.title)}>
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                    <option value="INFORMATIONAL">INFORMATIONAL</option>
                  </select>
                )}
              </div>
            </div>

            {processedFinding.ai_data ? (
              <div style={{ display: 'grid', gap: '1.5rem' }}>
                <div>
                  <h3>Description</h3>
                  <div className="neu-inset">{processedFinding.ai_data.description}</div>
                </div>
                <div>
                  <h3>Impact</h3>
                  <ul style={{ paddingLeft: '1.2rem' }}>
                    {Array.isArray(processedFinding.ai_data.impact) ? processedFinding.ai_data.impact.map((item, i) => <li key={i}>{item}</li>) : <li>{processedFinding.ai_data.impact}</li>}
                  </ul>
                </div>
                <div>
                  <h3>Recommendations</h3>
                  <ul style={{ paddingLeft: '1.2rem' }}>
                    {Array.isArray(processedFinding.ai_data.recommendation) ? processedFinding.ai_data.recommendation.map((item, i) => <li key={i}>{item}</li>) : <li>{processedFinding.ai_data.recommendation}</li>}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="neu-inset" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Activity size={18} /> Click 'Re-Analyze' to generate AI metrics.
              </div>
            )}

            {processedFinding.images.length > 0 && (
              <div style={{ marginTop: '2.5rem' }}>
                <h3>Proof of Concept Screenshots ({processedFinding.images.length})</h3>
                <div style={{ display: 'grid', gap: '2rem', marginTop: '1rem' }}>
                  {processedFinding.images.map((img, idx) => (
                    <div key={idx} className="neu-card" style={{ padding: '1rem' }}>
                      <img src={img.base64} alt={`Evidence ${idx + 1}`} style={{ maxWidth: '100%', borderRadius: '8px' }} />
                      {processedFinding.ai_data?.poc_captions?.[idx] && (
                        <div className="neu-inset" style={{ marginTop: '1rem', fontSize: '0.85rem' }}>
                          <strong>Figure {idx + 1}:</strong> {processedFinding.ai_data.poc_captions[idx]}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;