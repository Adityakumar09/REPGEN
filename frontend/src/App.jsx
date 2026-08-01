import { useState, useMemo } from 'react';
import axios from 'axios';
import { generateWordReport } from './utils/reportGenerator';
import { Download } from 'lucide-react'; // Add Download to your lucide-react imports
import { Upload, FileType, AlertCircle, CheckCircle2, ShieldAlert, Link as LinkIcon, Terminal, Sparkles, Activity, TableProperties, RefreshCw, Layers, Edit3 } from 'lucide-react';
import './App.css';

function App() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [bulkEnriching, setBulkEnriching] = useState(false);
  
  const [findings, setFindings] = useState(null);
  const [activeFinding, setActiveFinding] = useState(null);
  const [viewMode, setViewMode] = useState('summary'); 
  const [error, setError] = useState(null);

  const cleanXmlText = (xmlString) => {
    if (!xmlString) return '';
    let text = xmlString.replace(/<[^>]+>/g, ''); 
    text = text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
    return text.trim();
  };

  const extractUrls = (text) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const matches = text.match(urlRegex);
    return matches ? [...new Set(matches)] : [];
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.name.endsWith('.ctb')) {
      setFile(selectedFile);
      setError(null);
    } else {
      setFile(null);
      setError('Please select a valid .ctb file.');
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
      setError('Failed to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  // Re-Analyze with optional overrides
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
      alert("AI Analysis failed. Please check the backend console.");
    } finally {
      setEnriching(false);
    }
  };

  const handleBulkEnrich = async () => {
    setBulkEnriching(true);
    
    setFindings(currentFindings => {
      const unEnriched = currentFindings.filter(f => !f.ai_data);
      
      const processQueue = async () => {
        for (let i = 0; i < unEnriched.length; i++) {
          await handleEnrichSingle(unEnriched[i]);
          if (i < unEnriched.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 8000));
          }
        }
        setBulkEnriching(false);
      };
      
      processQueue();
      return currentFindings;
    });
  };

  const openDetailView = (finding) => {
    setActiveFinding(finding);
    setViewMode('detail');
  };

  const processedFinding = useMemo(() => {
    if (!activeFinding) return null;
    return { 
      ...activeFinding, 
      cleanText: cleanXmlText(activeFinding.content), 
      endpoints: extractUrls(cleanXmlText(activeFinding.content)) 
    };
  }, [activeFinding]);


  if (!findings) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="content-card" style={{ maxWidth: '600px', textAlign: 'center' }}>
          <h1 style={{ margin: '0 0 1rem 0' }}>VAPT Triage Engine</h1>
          <input type="file" accept=".ctb" onChange={handleFileChange} style={{ display: 'block', margin: '0 auto 1.5rem auto' }} />
          <button onClick={handleUpload} disabled={!file || loading} style={{ padding: '0.8rem 2.5rem', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>
            {loading ? 'Extracting...' : 'Upload & Parse'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <div className="sidebar">
        <div style={{ padding: '1.5rem', borderBottom: '1px solid #1e293b' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Findings Explorer</h2>
          <div style={{ marginTop: '0.5rem', color: '#94a3b8', fontSize: '0.85rem' }}>{findings.length} Nodes Extracted</div>
          <button onClick={() => setViewMode('summary')} style={{ marginTop: '1rem', width: '100%', padding: '0.6rem', background: viewMode === 'summary' ? '#3b82f6' : '#334155', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
            <TableProperties size={16} /> View Summary Table
          </button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {findings.map(finding => (
              <li key={finding.node_id} onClick={() => openDetailView(finding)} style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #1e293b', cursor: 'pointer', background: activeFinding?.node_id === finding.node_id && viewMode === 'detail' ? '#1e293b' : 'transparent', borderLeft: activeFinding?.node_id === finding.node_id && viewMode === 'detail' ? '4px solid var(--primary)' : '4px solid transparent' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <ShieldAlert size={16} color={finding.ai_data ? '#10b981' : '#f59e0b'} style={{ marginTop: '3px', flexShrink: 0 }} />
                  <span style={{ fontWeight: '500', fontSize: '0.9rem', lineHeight: '1.4' }}>
                    {finding.ai_data ? finding.ai_data.title : finding.title}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="main-panel">
        {viewMode === 'summary' && (
          <div className="content-card" style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h1 style={{ margin: 0 }}>Summary of Key Findings</h1>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={handleBulkEnrich} disabled={bulkEnriching} style={{ padding: '0.6rem 1.2rem', background: '#8e44ad', color: 'white', border: 'none', borderRadius: '6px', cursor: bulkEnriching ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '600' }}>
                  {bulkEnriching ? <RefreshCw size={16} className="animate-spin" /> : <Layers size={16} />}
                  {bulkEnriching ? 'Processing Remaining...' : 'Bulk Enrich All'}
                </button>
                
                {/* NEW WORD EXPORT BUTTON */}
                <button 
                  onClick={() => generateWordReport(findings)} 
                  disabled={!findings.some(f => f.ai_data)}
                  style={{ padding: '0.6rem 1.2rem', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '6px', cursor: !findings.some(f => f.ai_data) ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '600', opacity: !findings.some(f => f.ai_data) ? 0.6 : 1 }}
                >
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
                  {findings.map((finding, idx) => (
                    <tr key={finding.node_id} onClick={() => openDetailView(finding)} style={{ cursor: 'pointer' }}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}.</td>
                      <td style={{ fontWeight: '600' }}>{finding.ai_data ? finding.ai_data.title : finding.title}</td>
                      <td className={`sev-${finding.ai_data?.severity || 'PENDING'}`}>
                        {finding.ai_data ? finding.ai_data.severity : 'Pending'}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: '600' }}>{finding.ai_data ? finding.ai_data.cvss_score : '-'}</td>
                      <td className="status-open" style={{ textAlign: 'center' }}>OPEN</td>
                      <td style={{ textAlign: 'center' }}>{finding.ai_data ? finding.ai_data.cwe_id : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {viewMode === 'detail' && processedFinding && (
          <div className="content-card" style={{ maxWidth: '1000px', margin: '0 auto' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
              <div style={{ flex: 1, paddingRight: '2rem' }}>
                <h1 style={{ margin: 0, fontSize: '2.2rem', color: 'var(--text-main)' }}>
                  {processedFinding.ai_data ? processedFinding.ai_data.title : processedFinding.title}
                </h1>
                
                {processedFinding.ai_data?.suggested_titles && (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
                    <Edit3 size={14} color="#64748b" />
                    <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '600' }}>Apply AI Suggestion:</span>
                    {processedFinding.ai_data.suggested_titles.map((t, i) => (
                      <button key={i} onClick={() => handleEnrichSingle(processedFinding, processedFinding.ai_data.severity, t)} className="suggestion-btn">{t}</button>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                <button onClick={() => handleEnrichSingle(processedFinding)} disabled={enriching} style={{ padding: '0.6rem 1.2rem', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '6px', cursor: enriching ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '600' }}>
                  <Sparkles size={16} /> {enriching ? 'Analyzing...' : processedFinding.ai_data ? 'Re-Analyze Finding' : 'Analyze with AI'}
                </button>
                
                {processedFinding.ai_data && (
                  <div style={{ position: 'relative' }}>
                    <select 
                      className={`severity-select sev-${processedFinding.ai_data.severity}`}
                      value={processedFinding.ai_data.severity}
                      onChange={(e) => handleEnrichSingle(processedFinding, e.target.value, processedFinding.ai_data.title)}
                      disabled={enriching}
                    >
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                      <option value="INFORMATIONAL">INFORMATIONAL</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {processedFinding.ai_data ? (
              <div style={{ display: 'grid', gap: '1.5rem', marginBottom: '2rem' }}>
                <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1.5rem' }}>
                  <div style={{ background: '#f8fafc', padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginBottom: '2px' }}>CVSS SCORE</span>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>{processedFinding.ai_data.cvss_score}</strong>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginBottom: '2px' }}>CWE ID</span>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>{processedFinding.ai_data.cwe_id}</strong>
                  </div>
                </div>
                
                <div>
                  <div className="section-header">Description</div>
                  <p className="text-content">{processedFinding.ai_data.description}</p>
                </div>
                <div>
                  <div className="section-header">Impact</div>
                  <ul className="text-list">
                    {Array.isArray(processedFinding.ai_data.impact) 
                      ? processedFinding.ai_data.impact.map((item, i) => <li key={i}>{item}</li>)
                      : <li>{processedFinding.ai_data.impact}</li>}
                  </ul>
                </div>
                <div>
                  <div className="section-header">Recommendations</div>
                  <ul className="text-list">
                    {Array.isArray(processedFinding.ai_data.recommendation) 
                      ? processedFinding.ai_data.recommendation.map((item, i) => <li key={i}>{item}</li>)
                      : <li>{processedFinding.ai_data.recommendation}</li>}
                  </ul>
                </div>
              </div>
            ) : (
              <div style={{ padding: '1.5rem', background: '#fffbeb', color: '#b45309', borderRadius: '8px', border: '1px solid #fde68a', display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '2rem' }}>
                <Activity size={20} />
                <strong>Raw finding extracted.</strong> Click 'Analyze with AI' to generate the report narrative, CVSS, and metrics.
              </div>
            )}

            {(processedFinding.ai_data?.affected_endpoints?.length > 0 || processedFinding.endpoints.length > 0) && (
              <div style={{ marginTop: '2.5rem' }}>
                <div className="section-header"><LinkIcon size={14} style={{ display: 'inline', marginRight: '4px' }}/> Affected Endpoints</div>
                <div>
                  {(processedFinding.ai_data ? processedFinding.ai_data.affected_endpoints : processedFinding.endpoints).map((url, idx) => (
                    <span key={idx} className="endpoint-chip word-break">{url}</span>
                  ))}
                </div>
              </div>
            )}

            {!processedFinding.ai_data && (
              <div style={{ marginTop: '2.5rem' }}>
                 <div className="section-header"><Terminal size={14} style={{ display: 'inline', marginRight: '4px' }}/> Raw Node Content</div>
                <pre className="terminal-block">{processedFinding.cleanText || "No text content found."}</pre>
              </div>
            )}

            {processedFinding.images.length > 0 && (
              <div style={{ marginTop: '2.5rem' }}>
                <div className="section-header">Extracted Evidence ({processedFinding.images.length})</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', marginTop: '1rem' }}>
                  {processedFinding.images.map((img, idx) => (
                    <div key={idx} style={{ border: '1px solid var(--border)', padding: '1rem', borderRadius: '8px', background: '#f8fafc' }}>
                      <img src={img.base64} alt={`Evidence ${idx + 1}`} style={{ maxWidth: '100%', border: '1px solid #e2e8f0', borderRadius: '4px' }} />
                      {processedFinding.ai_data?.poc_captions?.[idx] && (
                        <div style={{ padding: '1rem', marginTop: '1rem', background: '#e0f2fe', color: '#0369a1', borderRadius: '6px', borderLeft: '4px solid #0284c7' }}>
                          <Sparkles size={16} style={{ float: 'left', marginRight: '8px', marginTop: '2px' }} />
                          <div style={{ lineHeight: '1.5', fontWeight: '500' }}>{processedFinding.ai_data.poc_captions[idx]}</div>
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