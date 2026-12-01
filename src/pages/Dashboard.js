import React, { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const BRANCHES = ['Prime', 'Liberty', 'Marino'];
const BRANCH_BADGE = { Prime: 'badge-prime', Liberty: 'badge-liberty', Marino: 'badge-marino' };

const ExtraInfo = ({ s }) => (
  <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginTop: 12, paddingTop: 10, borderTop: '1px solid #E0E7FF' }}>
    {s.recorded_at && (
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>Recorded At</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>🕒 {s.recorded_at}</div>
      </div>
    )}
    {s.out_at_text && (
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>Out At</div>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#065F46' }}>✅ {s.out_at_text}</div>
      </div>
    )}
    {s.edited_at && s.edited_at !== s.out_at_text && (
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>Last Edited</div>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#B45309' }}>✏️ {s.edited_at}</div>
      </div>
    )}
    {s.inv_no && (
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>INV No.</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>{s.inv_no}</div>
      </div>
    )}
    {s.acc_inv_no && (
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>ACC INV No.</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>{s.acc_inv_no}</div>
      </div>
    )}
    {s.cashier && (
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>Cashier</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>{s.cashier}</div>
      </div>
    )}
    {s.google_review && (
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>Google Review</div>
        <div style={{ fontSize: 13, fontWeight: 600, color: s.google_review === 'YES' ? '#10B981' : '#EF4444' }}>
          {s.google_review}
        </div>
      </div>
    )}
    {s.remarks && (
      <div style={{ flexBasis: '100%' }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 4 }}>Remarks</div>
        <div style={{ fontSize: 13, background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 6, padding: '6px 10px', color: '#92400E' }}>
          📝 {s.remarks}
        </div>
      </div>
    )}
  </div>
);

export default function Dashboard() {
  const { user } = useAuth();
  const today = format(new Date(), 'yyyy-MM-dd');
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(today);
  const [branch, setBranch] = useState(user?.role === 'admin' ? '' : user?.branch);
  const [imeiQuery, setImeiQuery] = useState('');
  const [imeiResult, setImeiResult] = useState(null);
  const [imeiSearched, setImeiSearched] = useState(false);
  const [imeiLoading, setImeiLoading] = useState(false);
  const [expandedRow, setExpandedRow] = useState(null);
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [exportFrom, setExportFrom] = useState(today);
  const [exportTo, setExportTo] = useState(today);
  const [exportBranch, setExportBranch] = useState(user?.role === 'admin' ? '' : user?.branch);
  const [exporting, setExporting] = useState(false);

  // Lock managers to today and their own branch
  useEffect(() => {
    if (user?.role !== 'admin') {
      setDate(today);
      setBranch(user?.branch);
      setExportBranch(user?.branch);
    }
  }, [user, today]);

  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (date) params.date = date;
      if (branch) params.branch = branch;
      const { data } = await api.get('/sales', { params });
      setSales(data);
    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  }, [date, branch]);

  useEffect(() => { fetchSales(); }, [fetchSales]);

  const handleIMEISearch = async () => {
    if (!imeiQuery.trim()) return;
    setImeiLoading(true);
    setImeiSearched(false);
    setImeiResult(null);
    try {
      const { data } = await api.get('/sales', { params: { imei: imeiQuery.trim() } });
      setImeiResult(data.length > 0 ? data : []);
    } catch { setImeiResult([]); }
    finally { setImeiLoading(false); setImeiSearched(true); }
  };

  const handleExport = async (type) => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (exportFrom) params.set('from', exportFrom);
      if (exportTo) params.set('to', exportTo);
      if (exportBranch) params.set('branch', exportBranch);
      const token = sessionStorage.getItem('token');
      const url = `${process.env.REACT_APP_API_URL || 'http://localhost:3001/api'}/sales/export/${type}?${params}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `sales_${exportFrom}_to_${exportTo}_${exportBranch || 'all'}.${type === 'excel' ? 'xlsx' : 'pdf'}`;
      link.click();
    } catch (err) { alert('Export failed. Please try again.'); }
    finally { setExporting(false); }
  };

  const totalValue = sales.reduce((s, r) => s + parseFloat(r.invoice_value || 0), 0);
  const totalCost = sales.reduce((s, r) => s + parseFloat(r.cost || 0), 0);

  const quickRanges = [
    { label: 'Today', from: today, to: today },
    { label: 'This Week', from: format(new Date(new Date().setDate(new Date().getDate() - new Date().getDay())), 'yyyy-MM-dd'), to: today },
    { label: 'This Month', from: format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd'), to: today },
    { label: 'Last Month', from: format(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1), 'yyyy-MM-dd'), to: format(new Date(new Date().getFullYear(), new Date().getMonth(), 0), 'yyyy-MM-dd') },
    { label: 'Last 7 Days', from: format(new Date(new Date().setDate(new Date().getDate() - 7)), 'yyyy-MM-dd'), to: today },
    { label: 'Last 30 Days', from: format(new Date(new Date().setDate(new Date().getDate() - 30)), 'yyyy-MM-dd'), to: today },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-3" style={{ marginBottom: 24 }}>
        <div>
          <h2>📊 Sales Dashboard</h2>
          <p className="text-muted text-sm" style={{ marginTop: 2 }}>
            {user?.role === 'admin' ? 'All branches' : `${user?.branch} branch`}
          </p>
        </div>
        {/* Export only for admin */}
        {user?.role === 'admin' && (
          <button className="btn btn-primary ml-auto" onClick={() => setShowExportPanel(!showExportPanel)}>
            ⬇ Export
          </button>
        )}
      </div>

      {/* Export Panel — Admin Only */}
      {showExportPanel && user?.role === 'admin' && (
        <div className="card" style={{ marginBottom: 20, border: '1.5px solid #10B981' }}>
          <div className="card-body" style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#065F46', marginBottom: 14, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              📥 Export Sales Report
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>From Date</label>
                <input type="date" className="form-control" style={{ width: 160 }}
                  value={exportFrom} onChange={e => setExportFrom(e.target.value)} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>To Date</label>
                <input type="date" className="form-control" style={{ width: 160 }}
                  value={exportTo} onChange={e => setExportTo(e.target.value)} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Branch</label>
                <select className="form-control" style={{ width: 140 }}
                  value={exportBranch} onChange={e => setExportBranch(e.target.value)}>
                  <option value="">All Branches</option>
                  {BRANCHES.map(b => <option key={b}>{b}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-success" onClick={() => handleExport('excel')} disabled={exporting}>
                  {exporting ? '...' : '⬇ Excel'}
                </button>
                <button className="btn btn-outline" onClick={() => handleExport('pdf')} disabled={exporting}>
                  {exporting ? '...' : '⬇ PDF'}
                </button>
              </div>
            </div>
            <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', alignSelf: 'center' }}>QUICK:</span>
              {quickRanges.map(r => (
                <button key={r.label} onClick={() => { setExportFrom(r.from); setExportTo(r.to); }}
                  style={{
                    background: exportFrom === r.from && exportTo === r.to ? 'var(--primary)' : '#F3F4F6',
                    color: exportFrom === r.from && exportTo === r.to ? 'white' : 'var(--text)',
                    border: 'none', padding: '5px 12px', borderRadius: 20,
                    fontSize: 12, fontWeight: 500, cursor: 'pointer'
                  }}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* IMEI Search */}
      <div className="card" style={{ marginBottom: 20, border: '1.5px solid #818CF8' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            🔍 Search by IMEI / Serial Number
          </div>
          <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
            <input className="form-control" style={{ maxWidth: 340, fontFamily: 'monospace' }}
              placeholder="Enter IMEI or Serial Number..."
              value={imeiQuery}
              onChange={e => { setImeiQuery(e.target.value); setImeiSearched(false); setImeiResult(null); }}
              onKeyDown={e => e.key === 'Enter' && handleIMEISearch()} />
            <button className="btn btn-primary" onClick={handleIMEISearch} disabled={imeiLoading}>
              {imeiLoading ? 'Searching...' : '🔍 Search'}
            </button>
            {imeiSearched && (
              <button className="btn btn-ghost" onClick={() => { setImeiQuery(''); setImeiResult(null); setImeiSearched(false); }}>
                ✕ Clear
              </button>
            )}
          </div>

          {imeiSearched && imeiResult !== null && (
            <div style={{ marginTop: 14 }}>
              {imeiResult.length === 0 ? (
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '12px 16px', color: '#DC2626', fontSize: 13 }}>
                  ❌ No record found for: <strong>{imeiQuery}</strong>
                </div>
              ) : (
                imeiResult.map(r => (
                  <div key={r.id} style={{ background: '#F0FDF4', border: '1.5px solid #86EFAC', borderRadius: 10, padding: 16, marginTop: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                      <div>
                        <span className={`badge ${BRANCH_BADGE[r.branch]}`} style={{ marginRight: 8 }}>{r.branch}</span>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {r.sale_date ? format(new Date(r.sale_date), 'dd MMM yyyy') : ''}
                          {r.sale_time ? ` · 🕒 ${r.sale_time}` : ''}
                          {r.out_at_text ? ` · ✅ Out ${r.out_at_text}` : ''}
                        </span>
                      </div>
                      <span style={{
                        background: r.out_status === 'YES' ? '#D1FAE5' : '#FEE2E2',
                        color: r.out_status === 'YES' ? '#065F46' : '#991B1B',
                        padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700
                      }}>Out: {r.out_status || 'NO'}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
                      {[
                        { label: 'Customer Name', value: r.customer_name },
                        { label: 'Contact', value: r.contact },
                        { label: 'Item', value: r.item_description },
                        { label: 'IMEI / Serial', value: r.serial_imei },
                        { label: 'Invoice Value', value: r.item_invoice_value ? `Rs. ${Number(r.item_invoice_value).toLocaleString()}` : '-' },
                        { label: 'Payment', value: r.payment_method },
                        { label: 'Sales Person', value: r.sales_person },
                        { label: 'Cashier', value: r.cashier || '-' },
                        { label: 'Supplier', value: r.supplier_name || '-' },
                        { label: 'ACC INV No.', value: r.acc_inv_no || '-' },
                        { label: 'INV No.', value: r.inv_no || '-' },
                        { label: 'Google Review', value: r.google_review || '-' },
                        { label: 'Remarks', value: r.remarks || '-' },
                      ].map(item => (
                        <div key={item.label} style={{ background: 'white', borderRadius: 8, padding: '8px 12px', border: '1px solid #D1FAE5' }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>{item.label}</div>
                          <div style={{ fontSize: 13, fontWeight: 500, marginTop: 2 }}>{item.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '14px 20px' }}>
          <div className="flex gap-3 items-center" style={{ flexWrap: 'wrap' }}>
            <div className="flex items-center gap-2">
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>DATE</label>
              {user?.role === 'admin' ? (
                <input type="date" className="form-control" style={{ width: 160 }}
                  value={date} onChange={e => setDate(e.target.value)} />
              ) : (
                <input type="date" className="form-control"
                  style={{ width: 160, background: '#F3F4F6', cursor: 'not-allowed' }}
                  value={date} readOnly />
              )}
            </div>
            {user?.role === 'admin' && (
              <div className="flex items-center gap-2">
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>BRANCH</label>
                <select className="form-control" style={{ width: 140 }}
                  value={branch} onChange={e => setBranch(e.target.value)}>
                  <option value="">All Branches</option>
                  {BRANCHES.map(b => <option key={b}>{b}</option>)}
                </select>
              </div>
            )}
            {user?.role === 'admin' && (
              <>
                <button className="btn btn-primary btn-sm" onClick={fetchSales}>🔍 Filter</button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setDate(today); setBranch(''); }}>✕ Clear</button>
              </>
            )}
            {user?.role !== 'admin' && (
              <span style={{ fontSize: 11, background: '#EEF2FF', color: '#4F46E5', padding: '4px 10px', borderRadius: 20, fontWeight: 600 }}>
                📍 {user?.branch} — Today Only
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid-3" style={{ marginBottom: 20 }}>
        {[
          { label: 'Total Sales', value: sales.length, icon: '🧾', color: '#4F46E5' },
          { label: 'Total Invoice Value', value: `Rs. ${totalValue.toLocaleString()}`, icon: '💰', color: '#10B981' },
          { label: 'Total Cost', value: `Rs. ${totalCost.toLocaleString()}`, icon: '📦', color: '#F59E0B' },
        ].map(s => (
          <div key={s.label} className="card">
            <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ fontSize: 28 }}>{s.icon}</div>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{s.label}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-header">
          <h3>Sales Records</h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{sales.length} records</span>
        </div>
        <div className="table-wrap">
          {loading ? (
            <div className="empty-state">
              <div style={{ fontSize: 36 }}>⏳</div>
              <p style={{ fontWeight: 600, marginTop: 8 }}>Loading...</p>
            </div>
          ) : sales.length === 0 ? (
            <div className="empty-state">
              <div style={{ fontSize: 40 }}>📭</div>
              <p>No sales records found.</p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Branch</th>
                  <th>Date</th>
                  <th>Recorded</th>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Items</th>
                  <th>Inv. Value</th>
                  <th>Payment</th>
                  <th>Salesperson</th>
                  <th>Out</th>
                  <th>Out Time</th>
                  <th>Cashier</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s, i) => (
                  <React.Fragment key={s.id}>
                    <tr>
                      <td style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                      <td><span className={`badge ${BRANCH_BADGE[s.branch]}`}>{s.branch}</span></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{s.sale_date ? format(new Date(s.sale_date), 'dd/MM/yyyy') : ''}</td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12, color: 'var(--text-muted)' }}>{s.sale_time || ''}</td>
                      <td style={{ fontWeight: 500 }}>{s.customer_name}</td>
                      <td>{s.contact}</td>
                      <td>
                        <button onClick={() => setExpandedRow(expandedRow === s.id ? null : s.id)}
                          style={{ background: 'var(--primary-light)', border: 'none', color: 'var(--primary)', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                          {s.items?.length || 0} item{s.items?.length !== 1 ? 's' : ''} {expandedRow === s.id ? '▲' : '▼'}
                        </button>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                        {s.invoice_value ? `Rs. ${Number(s.invoice_value).toLocaleString()}` : ''}
                      </td>
                      <td><span style={{ fontSize: 11, background: '#F3F4F6', padding: '2px 7px', borderRadius: 12, whiteSpace: 'nowrap' }}>{s.payment_method}</span></td>
                      <td>{s.sales_person}</td>
                      <td>
                        <span style={{
                          background: s.out_status === 'YES' ? '#D1FAE5' : '#FEE2E2',
                          color: s.out_status === 'YES' ? '#065F46' : '#991B1B',
                          padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 700
                        }}>{s.out_status || 'NO'}</span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12, color: s.out_time ? '#065F46' : 'var(--text-muted)' }}>{s.out_time || '-'}</td>
                      <td>{s.cashier}</td>
                    </tr>

                    {/* Expanded Row */}
                    {expandedRow === s.id && (
                      <tr>
                        <td colSpan={13} style={{ background: '#F8F7FF', padding: '10px 16px' }}>
                          {s.items && s.items.length > 0 ? (
                            <table style={{ width: '100%', minWidth: 'unset' }}>
                              <thead>
                                <tr>
                                  <th style={{ fontSize: 10 }}>#</th>
                                  <th style={{ fontSize: 10 }}>Item Description</th>
                                  <th style={{ fontSize: 10 }}>Serial / IMEI</th>
                                  <th style={{ fontSize: 10 }}>Qty</th>
                                  <th style={{ fontSize: 10 }}>Unit Price</th>
                                  <th style={{ fontSize: 10 }}>Total Invoice</th>
                                  <th style={{ fontSize: 10 }}>Cost</th>
                                  <th style={{ fontSize: 10 }}>Supplier</th>
                                </tr>
                              </thead>
                              <tbody>
                                {s.items.map((item, idx) => (
                                  <tr key={item.id}>
                                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{idx + 1}</td>
                                    <td style={{ fontSize: 12 }}>{item.item_description}</td>
                                    <td style={{ fontSize: 12, fontFamily: 'monospace' }}>{item.serial_imei}</td>
                                    <td style={{ fontSize: 12, fontWeight: 700, textAlign: 'center' }}>{item.qty || 1}</td>
                                    <td style={{ fontSize: 12 }}>
                                      {item.invoice_value ? `Rs. ${Number(item.invoice_value).toLocaleString()}` : '-'}
                                    </td>
                                    <td style={{ fontSize: 12, fontWeight: 700, color: '#10B981' }}>
                                      {item.invoice_value ? `Rs. ${(parseFloat(item.invoice_value) * parseInt(item.qty || 1)).toLocaleString()}` : '-'}
                                    </td>
                                    <td style={{ fontSize: 12 }}>
                                      {item.cost ? `Rs. ${Number(item.cost).toLocaleString()}` : '-'}
                                    </td>
                                    <td style={{ fontSize: 12 }}>{item.supplier_name || '-'}</td>
                                  </tr>
                                ))}
                                <tr style={{ background: '#EEF2FF' }}>
                                  <td colSpan={5} style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>TOTAL</td>
                                  <td style={{ fontSize: 12, fontWeight: 700, color: '#10B981' }}>
                                    Rs. {s.items.reduce((sum, item) => sum + (parseFloat(item.invoice_value || 0) * parseInt(item.qty || 1)), 0).toLocaleString()}
                                  </td>
                                  <td style={{ fontSize: 12, fontWeight: 700, color: '#EF4444' }}>
                                    Rs. {s.items.reduce((sum, item) => sum + (parseFloat(item.cost || 0) * parseInt(item.qty || 1)), 0).toLocaleString()}
                                  </td>
                                  <td></td>
                                </tr>
                              </tbody>
                            </table>
                          ) : (
                            <p style={{ fontSize: 12, color: 'var(--text-muted)', padding: '4px 0' }}>No items recorded</p>
                          )}
                          <ExtraInfo s={s} />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
