import React, { useState, useRef } from 'react';
import {
  MessageSquareText,
  Send,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  UploadCloud,
} from 'lucide-react';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';

const QUICK_QUESTIONS = [
  'Is mahine sabse zyada loss kis product me hai?',
  'Which SKU has the highest return/RTO rate?',
  'Kaunsa product test ya scale karna chahiye?',
  'Are there any pending or mismatched bank settlements?',
];

export function AiExpert({ backendUrl, apiKey, onToast }) {
  const [tab, setTab] = useState('chat');
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  // Chat state
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Ask me anything about your uploaded Meesho orders, loss-making SKUs, RTO/CRR patterns, or pending settlements. All numbers come strictly from your database.',
    },
  ]);
  const [asking, setAsking] = useState(false);

  const handleFileUpload = async (e) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selected);
      formData.append('replaceExisting', 'true');
      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${backendUrl.replace(/\/+$/, '')}/api/csv/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `Upload failed (${res.status})`);
      }

      const info = json.data || {};
      const msg = `Uploaded "${selected.name}": ${info.processedRows || 0} rows processed (${info.reportType || 'orders'}). Ab aap apna sawal puch sakte hain!`;
      setMessages((prev) => [...prev, { role: 'assistant', text: msg }]);
      onToast?.('success', `Uploaded ${info.processedRows || 0} rows from ${selected.name}.`);
    } catch (err) {
      onToast?.('error', err.message || 'Failed to upload CSV/Excel.');
    } finally {
      setUploading(false);
    }
  };

  // Health Audit state
  const [auditInput, setAuditInput] = useState({
    rating: 3.9,
    crrPct: 14,
    rtoPct: 19,
    cancellationPct: 2,
    dispatchHours: 36,
    priceDiffPct: 10,
    category: 'Women Kurtis',
    title: 'Cotton Kurti',
    keywords: 'kurti, cotton',
  });
  const [auditResult, setAuditResult] = useState(null);
  const [auditing, setAuditing] = useState(false);

  const baseUrl = backendUrl.replace(/\/+$/, '');

  const askQuestion = async (qText) => {
    const q = (qText ?? question).trim();
    if (!q) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setAsking(true);

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/ai/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ question: q, provider: 'gemini' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `AI error (${res.status})`);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: json.data.answer,
          meta: `Grounded in ${json.data.groundedOrders} DB order(s)`,
        },
      ]);
    } catch (err) {
      const msg = err.message || 'Failed to get AI response.';
      onToast({ variant: 'error', message: msg });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${msg}` },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const runHealthAudit = async (e) => {
    e.preventDefault();
    setAuditing(true);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/ai/health-audit`, {
        method: 'POST',
        headers,
        body: JSON.stringify(auditInput),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `Audit failed (${res.status})`);
      }
      setAuditResult(json.data);
    } catch (err) {
      onToast({ variant: 'error', message: err.message || 'Audit failed.' });
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
            tab === 'chat'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          <MessageSquareText className="w-4 h-4" />
          Business Assistant
        </button>
        <button
          type="button"
          onClick={() => setTab('health')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
            tab === 'health'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Health Audit
        </button>
      </div>

      {tab === 'chat' ? (
        <Card className="max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 text-brand-600" />
              <h2 className="text-[14px] font-semibold text-neutral-900">
                Business Assistant
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-sm border border-neutral-300 bg-white text-xs font-medium text-neutral-900 hover:bg-neutral-100 transition-colors disabled:opacity-60"
              >
                <UploadCloud className="w-3.5 h-3.5 text-brand-600" />
                <span>{uploading ? 'Uploading...' : 'Upload CSV / Excel'}</span>
              </button>
              <Badge variant="neutral">Based on uploaded reports</Badge>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="px-2.5 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-medium text-neutral-700 hover:border-brand-500 hover:text-brand-600 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="border border-neutral-200 rounded-md bg-neutral-50 p-4 h-80 overflow-y-auto space-y-3 mb-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-md px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-brand-50 border border-brand-500/30 text-neutral-900'
                      : 'bg-white border border-neutral-200 text-neutral-900'
                  }`}
                >
                  <div>{m.text}</div>
                  {m.meta && (
                    <div className="mt-1.5 text-[11px] text-muted">
                      Based on uploaded reports • {m.meta}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {asking && (
              <div className="text-xs text-muted">
                Reviewing uploaded report metrics...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about loss products, RTO, CRR, or next SKU..."
              className="flex-1 h-10 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button
              type="submit"
              disabled={asking}
              className="h-10 px-4 inline-flex items-center gap-1.5 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              Ask
            </button>
          </form>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">
              Account &amp; Listing Inputs
            </h2>
            <form onSubmit={runHealthAudit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-neutral-700 mb-1">
                    Avg Rating (★)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={auditInput.rating}
                    onChange={(e) => setAuditInput((p) => ({ ...p, rating: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-neutral-700 mb-1">
                    CRR (%)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={auditInput.crrPct}
                    onChange={(e) => setAuditInput((p) => ({ ...p, crrPct: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-neutral-700 mb-1">
                    RTO (%)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={auditInput.rtoPct}
                    onChange={(e) => setAuditInput((p) => ({ ...p, rtoPct: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-neutral-700 mb-1">
                    Dispatch SLA (hrs)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={auditInput.dispatchHours}
                    onChange={(e) =>
                      setAuditInput((p) => ({ ...p, dispatchHours: e.target.value }))
                    }
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
                  />
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">
                  Category
                </span>
                <input
                  type="text"
                  value={auditInput.category}
                  onChange={(e) => setAuditInput((p) => ({ ...p, category: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">
                  Current Listing Title
                </span>
                <input
                  type="text"
                  value={auditInput.title}
                  onChange={(e) => setAuditInput((p) => ({ ...p, title: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">
                  Keywords (comma-separated)
                </span>
                <input
                  type="text"
                  value={auditInput.keywords}
                  onChange={(e) => setAuditInput((p) => ({ ...p, keywords: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={auditing}
                className="w-full h-9 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60"
              >
                {auditing ? 'Auditing...' : 'Run Account Health Audit'}
              </button>
            </form>
          </Card>

          <Card className="lg:col-span-7">
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">
              Health Score &amp; Action Checklist
            </h2>
            {!auditResult ? (
              <p className="text-sm text-muted">
                Enter your store metrics and listing title on the left, then click{' '}
                <strong>Run Account Health Audit</strong>.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-md bg-neutral-50 border border-neutral-200">
                  <div>
                    <div className="text-xs text-muted uppercase font-semibold">
                      Account Health Score
                    </div>
                    <div className="text-2xl font-bold text-neutral-900">
                      {auditResult.healthScore} / 100
                    </div>
                  </div>
                  <Badge
                    variant={
                      auditResult.healthScore >= 75
                        ? 'success'
                        : auditResult.healthScore >= 50
                        ? 'warning'
                        : 'danger'
                    }
                  >
                    {auditResult.grade}
                  </Badge>
                </div>

                {auditResult.titleAudit.missingKeywords.length > 0 && (
                  <div className="p-3 rounded-sm bg-warning-500/10 border border-warning-500/30 text-xs text-neutral-800">
                    <strong>Missing high-intent keywords:</strong>{' '}
                    {auditResult.titleAudit.missingKeywords.join(', ')}
                  </div>
                )}

                <div className="space-y-2.5">
                  {auditResult.checklist.length === 0 ? (
                    <div className="flex items-center gap-2 text-sm text-success-500">
                      <CheckCircle2 className="w-4 h-4" />
                      All key health &amp; visibility checks look healthy!
                    </div>
                  ) : (
                    auditResult.checklist.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-md border border-neutral-200 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-warning-500 shrink-0" />
                            <span className="text-sm font-semibold text-neutral-900">
                              {item.area}
                            </span>
                            <Badge
                              variant={
                                item.priority === 'High'
                                  ? 'danger'
                                  : item.priority === 'Medium'
                                  ? 'warning'
                                  : 'neutral'
                              }
                            >
                              {item.priority}
                            </Badge>
                          </div>
                          <p className="text-xs text-neutral-700">{item.action}</p>
                        </div>
                        <span className="text-xs font-medium text-brand-600 whitespace-nowrap">
                          {item.impact}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
