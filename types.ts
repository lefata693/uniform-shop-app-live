'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { CurrentStockRow, Item, ItemSize, Profile, TransactionHeader } from '@/lib/types';

type NavTab = 'dashboard' | 'stock-in' | 'stock-out' | 'stock' | 'history';

type StockInForm = {
  date: string;
  itemId: string;
  size: string;
  quantity: string;
  source: string;
  reference: string;
  notes: string;
};

type StockOutHeaderForm = {
  date: string;
  mode: 'cash' | 'issued_to_school';
  reason: 'sale' | 'issued_out' | 'transfer' | 'damaged' | 'return_to_supplier' | 'internal_use';
  destination: string;
  reference: string;
  notes: string;
};

type BasketLine = {
  itemId: string;
  size: string;
  qty: string;
};

const initialStockIn = (): StockInForm => ({
  date: new Date().toISOString().slice(0, 10),
  itemId: '',
  size: '',
  quantity: '',
  source: '',
  reference: '',
  notes: '',
});

const initialStockOutHeader = (): StockOutHeaderForm => ({
  date: new Date().toISOString().slice(0, 10),
  mode: 'cash',
  reason: 'sale',
  destination: '',
  reference: '',
  notes: '',
});

export default function Page() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sessionReady, setSessionReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [itemSizes, setItemSizes] = useState<ItemSize[]>([]);
  const [stock, setStock] = useState<CurrentStockRow[]>([]);
  const [history, setHistory] = useState<TransactionHeader[]>([]);
  const [tab, setTab] = useState<NavTab>('dashboard');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [stockSearch, setStockSearch] = useState('');
  const [stockIn, setStockIn] = useState<StockInForm>(initialStockIn());
  const [stockOutHeader, setStockOutHeader] = useState<StockOutHeaderForm>(initialStockOutHeader());
  const [basketLines, setBasketLines] = useState<BasketLine[]>([{ itemId: '', size: '', qty: '1' }]);

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user?.id ?? null;
      setUserId(id);
      setSessionReady(true);
    };
    init();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
      setSessionReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }
    loadAll(userId);
  }, [userId]);

  async function loadAll(currentUserId: string) {
    setLoading(true);
    setNotice('');
    try {
      const [{ data: profileData, error: profileError }, { data: itemsData, error: itemsError }, { data: sizesData, error: sizesError }, { data: stockData, error: stockError }, { data: historyData, error: historyError }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', currentUserId).single(),
        supabase.from('items').select('*').eq('is_active', true).order('item_name'),
        supabase.from('item_sizes').select('*').eq('is_active', true).order('size_label'),
        supabase.from('current_stock').select('*').order('item_name').order('size_label'),
        supabase.from('stock_transactions').select('*').order('created_at', { ascending: false }).limit(20),
      ]);

      if (profileError) throw profileError;
      if (itemsError) throw itemsError;
      if (sizesError) throw sizesError;
      if (stockError) throw stockError;
      if (historyError) throw historyError;

      setProfile(profileData as Profile);
      setItems((itemsData ?? []) as Item[]);
      setItemSizes((sizesData ?? []) as ItemSize[]);
      setStock((stockData ?? []) as CurrentStockRow[]);
      setHistory((historyData ?? []) as TransactionHeader[]);
    } catch (error: any) {
      setNotice(error.message ?? 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }

  async function signIn() {
    setNotice('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setNotice(error.message);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setEmail('');
    setPassword('');
    setTab('dashboard');
  }

  const sizesByItem = useMemo(() => {
    const map = new Map<number, string[]>();
    itemSizes.forEach((row) => {
      const list = map.get(row.item_id) ?? [];
      list.push(row.size_label);
      map.set(row.item_id, list);
    });
    return map;
  }, [itemSizes]);

  const stockMap = useMemo(() => {
    const map = new Map<string, number>();
    stock.forEach((row) => map.set(`${row.item_id}|${row.size_label}`, row.quantity_available));
    return map;
  }, [stock]);

  const filteredStock = useMemo(() => {
    return stock.filter((row) => {
      const q = stockSearch.trim().toLowerCase();
      if (!q) return true;
      return row.item_name.toLowerCase().includes(q) || row.size_label.toLowerCase().includes(q) || row.category.toLowerCase().includes(q);
    });
  }, [stock, stockSearch]);

  const lowStockCount = 0;

  function updateBasketLine(index: number, field: keyof BasketLine, value: string) {
    setBasketLines((prev) => prev.map((line, i) => i === index ? { ...line, [field]: value, ...(field === 'itemId' ? { size: '' } : {}) } : line));
  }

  function addBasketLine() {
    setBasketLines((prev) => [...prev, { itemId: '', size: '', qty: '1' }]);
  }

  function removeBasketLine(index: number) {
    setBasketLines((prev) => prev.length === 1 ? prev : prev.filter((_, i) => i !== index));
  }

  async function submitStockIn() {
    if (!userId) return;
    setNotice('');
    const quantity = Number(stockIn.quantity);
    if (!stockIn.itemId || !stockIn.size || !quantity || quantity <= 0) {
      setNotice('Please complete item, size, and quantity for stock in.');
      return;
    }

    const { data: header, error: headerError } = await supabase
      .from('stock_transactions')
      .insert({
        transaction_date: stockIn.date,
        transaction_kind: 'in',
        campus_name: profile?.campus_name ?? 'Campus 1',
        reason: 'stock_in',
        reference_no: stockIn.reference || null,
        notes: [stockIn.source, stockIn.notes].filter(Boolean).join(' | ') || null,
        entered_by: userId,
      })
      .select('id')
      .single();

    if (headerError) {
      setNotice(headerError.message);
      return;
    }

    const { error: lineError } = await supabase.from('stock_transaction_lines').insert({
      transaction_id: header.id,
      item_id: Number(stockIn.itemId),
      size_label: stockIn.size,
      quantity,
    });

    if (lineError) {
      setNotice(lineError.message);
      return;
    }

    setStockIn(initialStockIn());
    setNotice('Stock received successfully.');
    await loadAll(userId);
    setTab('stock');
  }

  async function submitStockOut() {
    if (!userId) return;
    setNotice('');
    if (!stockOutHeader.reference.trim()) {
      setNotice('Please enter a receipt or reference number.');
      return;
    }
    if (stockOutHeader.reason === 'transfer' && !stockOutHeader.destination.trim()) {
      setNotice('Please enter the destination campus.');
      return;
    }
    for (const line of basketLines) {
      const qty = Number(line.qty);
      if (!line.itemId || !line.size || !qty || qty <= 0) {
        setNotice('Each basket line needs an item, size, and quantity.');
        return;
      }
      const available = stockMap.get(`${line.itemId}|${line.size}`) ?? 0;
      if (qty > available) {
        const itemName = items.find((item) => item.id === Number(line.itemId))?.item_name ?? 'item';
        setNotice(`Insufficient stock for ${itemName} size ${line.size}. Available: ${available}`);
        return;
      }
    }

    const { data: header, error: headerError } = await supabase
      .from('stock_transactions')
      .insert({
        transaction_date: stockOutHeader.date,
        transaction_kind: 'out',
        campus_name: profile?.campus_name ?? 'Campus 1',
        mode: stockOutHeader.mode,
        reason: stockOutHeader.reason,
        destination_campus: stockOutHeader.reason === 'transfer' ? stockOutHeader.destination : null,
        reference_no: stockOutHeader.reference,
        notes: stockOutHeader.notes || null,
        entered_by: userId,
      })
      .select('id')
      .single();

    if (headerError) {
      setNotice(headerError.message);
      return;
    }

    const payload = basketLines.map((line) => ({
      transaction_id: header.id,
      item_id: Number(line.itemId),
      size_label: line.size,
      quantity: Number(line.qty),
    }));

    const { error: linesError } = await supabase.from('stock_transaction_lines').insert(payload);
    if (linesError) {
      setNotice(linesError.message);
      return;
    }

    setStockOutHeader(initialStockOutHeader());
    setBasketLines([{ itemId: '', size: '', qty: '1' }]);
    setNotice('Basket transaction saved successfully.');
    await loadAll(userId);
    setTab('history');
  }

  if (!sessionReady) {
    return <div className="container"><div className="notice">Loading...</div></div>;
  }

  if (!userId) {
    return (
      <div className="container" style={{ maxWidth: 460, paddingTop: 40 }}>
        <div className="card card-pad">
          <p className="h1">Uniform Shop App</p>
          <p className="muted">Sign in with the email and password created in Supabase.</p>
          <div style={{ marginTop: 16 }}>
            <label className="label">Email</label>
            <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div style={{ marginTop: 12 }}>
            <label className="label">Password</label>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          </div>
          <div style={{ marginTop: 16 }}>
            <button className="button" style={{ width: '100%' }} onClick={signIn}>Sign In</button>
          </div>
          {notice ? <div className="notice" style={{ marginTop: 12 }}>{notice}</div> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="topbar">
        <div>
          <p className="h1">Uniform Shop Inventory</p>
          <p className="muted">One-campus rollout • basket sales • Android-friendly</p>
        </div>
        <div className="card card-pad">
          <div className="small muted">Signed in as</div>
          <div style={{ fontWeight: 700 }}>{profile?.full_name ?? 'User'}</div>
          <div className="small muted">{profile?.role} • {profile?.campus_name}</div>
          <div style={{ marginTop: 8 }}><button className="button secondary" onClick={signOut}>Sign Out</button></div>
        </div>
      </div>

      {notice ? <div className="notice" style={{ marginBottom: 16 }}>{notice}</div> : null}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card card-pad"><div className="muted small">Transactions loaded</div><div className="stat">{history.length}</div></div>
        <div className="card card-pad"><div className="muted small">Stock lines tracked</div><div className="stat">{stock.length}</div></div>
        <div className="card card-pad"><div className="muted small">Low stock alerts</div><div className="stat">{lowStockCount}</div></div>
        <div className="card card-pad"><div className="muted small">Status</div><div className="stat">{loading ? '…' : 'Live'}</div></div>
      </div>

      <div className="nav" style={{ marginBottom: 16 }}>
        {(['dashboard', 'stock-in', 'stock-out', 'stock', 'history'] as NavTab[]).map((name) => (
          <button key={name} className={`button ghost ${tab === name ? 'active' : ''}`} onClick={() => setTab(name)}>
            {name === 'stock-in' ? 'Stock In' : name === 'stock-out' ? 'Stock Out Basket' : name === 'stock' ? 'Current Stock' : name[0].toUpperCase() + name.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && (
        <div className="grid grid-2">
          <div className="card card-pad">
            <p className="h2">Quick Actions</p>
            <p className="muted">Use these shortcuts during the day.</p>
            <div className="grid grid-2" style={{ marginTop: 14 }}>
              <button className="button" onClick={() => setTab('stock-out')}>New Sale / Issue</button>
              <button className="button secondary" onClick={() => setTab('stock-in')}>Receive Stock</button>
              <button className="button secondary" onClick={() => setTab('stock')}>Check Stock</button>
              <button className="button secondary" onClick={() => setTab('history')}>View History</button>
            </div>
          </div>
          <div className="card card-pad">
            <p className="h2">Recent Transactions</p>
            <p className="muted">Latest activity in the shop.</p>
            <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
              {history.slice(0, 5).map((txn) => (
                <div key={txn.id} className="line-card">
                  <div className="space-between">
                    <div style={{ fontWeight: 700 }}>{txn.reference_no || `Transaction ${txn.id}`}</div>
                    <span className="badge">{txn.transaction_kind}</span>
                  </div>
                  <div className="small muted" style={{ marginTop: 6 }}>{txn.transaction_date} • {txn.reason || '—'} • {txn.mode || '—'}</div>
                </div>
              ))}
              {!history.length && <div className="muted">No transactions yet.</div>}
            </div>
          </div>
        </div>
      )}

      {tab === 'stock-in' && (
        <div className="card card-pad">
          <p className="h2">Stock In</p>
          <p className="muted">Record stock received into the shop.</p>
          <div className="grid grid-3" style={{ marginTop: 14 }}>
            <div><label className="label">Date</label><input className="input" type="date" value={stockIn.date} onChange={(e) => setStockIn({ ...stockIn, date: e.target.value })} /></div>
            <div><label className="label">Item</label><select className="select" value={stockIn.itemId} onChange={(e) => setStockIn({ ...stockIn, itemId: e.target.value, size: '' })}><option value="">Select item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.item_name}</option>)}</select></div>
            <div><label className="label">Size</label><select className="select" value={stockIn.size} onChange={(e) => setStockIn({ ...stockIn, size: e.target.value })}><option value="">Select size</option>{(sizesByItem.get(Number(stockIn.itemId)) ?? []).map((size) => <option key={size} value={size}>{size}</option>)}</select></div>
            <div><label className="label">Quantity</label><input className="input" type="number" min="1" value={stockIn.quantity} onChange={(e) => setStockIn({ ...stockIn, quantity: e.target.value })} /></div>
            <div><label className="label">Source / Supplier</label><input className="input" value={stockIn.source} onChange={(e) => setStockIn({ ...stockIn, source: e.target.value })} /></div>
            <div><label className="label">Reference</label><input className="input" value={stockIn.reference} onChange={(e) => setStockIn({ ...stockIn, reference: e.target.value })} /></div>
          </div>
          <div style={{ marginTop: 12 }}><label className="label">Notes</label><textarea className="textarea" rows={3} value={stockIn.notes} onChange={(e) => setStockIn({ ...stockIn, notes: e.target.value })} /></div>
          <div style={{ marginTop: 14 }}><button className="button" onClick={submitStockIn}>Save Stock In</button></div>
        </div>
      )}

      {tab === 'stock-out' && (
        <div className="grid grid-2">
          <div className="card card-pad">
            <p className="h2">Stock Out Basket</p>
            <p className="muted">One receipt can hold multiple item lines.</p>
            <div className="grid grid-2" style={{ marginTop: 14 }}>
              <div><label className="label">Date</label><input className="input" type="date" value={stockOutHeader.date} onChange={(e) => setStockOutHeader({ ...stockOutHeader, date: e.target.value })} /></div>
              <div><label className="label">Receipt / Reference</label><input className="input" value={stockOutHeader.reference} onChange={(e) => setStockOutHeader({ ...stockOutHeader, reference: e.target.value })} /></div>
              <div><label className="label">Payment Category</label><select className="select" value={stockOutHeader.mode} onChange={(e) => setStockOutHeader({ ...stockOutHeader, mode: e.target.value as StockOutHeaderForm['mode'] })}><option value="cash">Cash</option><option value="issued_to_school">Issued to School</option></select></div>
              <div><label className="label">Reason</label><select className="select" value={stockOutHeader.reason} onChange={(e) => setStockOutHeader({ ...stockOutHeader, reason: e.target.value as StockOutHeaderForm['reason'] })}><option value="sale">Sale</option><option value="issued_out">Issued Out</option><option value="transfer">Transfer</option><option value="damaged">Damaged</option><option value="return_to_supplier">Return to Supplier</option><option value="internal_use">Internal Use</option></select></div>
            </div>
            {stockOutHeader.reason === 'transfer' && <div style={{ marginTop: 12 }}><label className="label">Destination Campus</label><input className="input" value={stockOutHeader.destination} onChange={(e) => setStockOutHeader({ ...stockOutHeader, destination: e.target.value })} /></div>}
            <div style={{ marginTop: 12 }}><label className="label">Notes</label><textarea className="textarea" rows={3} value={stockOutHeader.notes} onChange={(e) => setStockOutHeader({ ...stockOutHeader, notes: e.target.value })} /></div>
            <div style={{ marginTop: 16, display: 'grid', gap: 12 }}>
              {basketLines.map((line, index) => {
                const itemIdNum = Number(line.itemId);
                const available = stockMap.get(`${line.itemId}|${line.size}`) ?? 0;
                return (
                  <div key={index} className="line-card">
                    <div className="space-between" style={{ marginBottom: 10 }}>
                      <span className="badge">Line {index + 1}</span>
                      <button className="button secondary" onClick={() => removeBasketLine(index)} disabled={basketLines.length === 1}>Remove</button>
                    </div>
                    <div className="grid grid-3">
                      <div><label className="label">Item</label><select className="select" value={line.itemId} onChange={(e) => updateBasketLine(index, 'itemId', e.target.value)}><option value="">Select item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.item_name}</option>)}</select></div>
                      <div><label className="label">Size</label><select className="select" value={line.size} onChange={(e) => updateBasketLine(index, 'size', e.target.value)}><option value="">Select size</option>{(sizesByItem.get(itemIdNum) ?? []).map((size) => <option key={size} value={size}>{size}</option>)}</select></div>
                      <div><label className="label">Quantity</label><input className="input" type="number" min="1" value={line.qty} onChange={(e) => updateBasketLine(index, 'qty', e.target.value)} /></div>
                    </div>
                    <div className="small muted" style={{ marginTop: 8 }}>Available stock: {line.itemId && line.size ? available : 'Select item and size'}</div>
                  </div>
                );
              })}
            </div>
            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <button className="button secondary" onClick={addBasketLine}>Add Line</button>
              <button className="button" onClick={submitStockOut}>Save Basket Transaction</button>
            </div>
          </div>
          <div className="card card-pad">
            <p className="h2">Basket Preview</p>
            <p className="muted">This is what will be saved as one transaction.</p>
            <div className="grid grid-2" style={{ marginTop: 14 }}>
              <div className="line-card"><div className="small muted">Payment</div><div>{stockOutHeader.mode}</div></div>
              <div className="line-card"><div className="small muted">Reason</div><div>{stockOutHeader.reason}</div></div>
              <div className="line-card"><div className="small muted">Reference</div><div>{stockOutHeader.reference || '—'}</div></div>
              <div className="line-card"><div className="small muted">Destination</div><div>{stockOutHeader.destination || '—'}</div></div>
            </div>
            <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
              {basketLines.map((line, index) => {
                const itemName = items.find((item) => item.id === Number(line.itemId))?.item_name ?? 'Item pending';
                return <div className="line-card" key={index}><div style={{ fontWeight: 700 }}>{itemName}</div><div className="small muted">Size {line.size || '—'} • Qty {line.qty || '—'}</div></div>;
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'stock' && (
        <div className="card card-pad">
          <div className="space-between">
            <div>
              <p className="h2">Current Stock</p>
              <p className="muted">Live stock by item and size.</p>
            </div>
            <input className="input" style={{ maxWidth: 280 }} value={stockSearch} onChange={(e) => setStockSearch(e.target.value)} placeholder="Search item, size, or category" />
          </div>
          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table>
              <thead><tr><th>Item</th><th>Category</th><th>Size</th><th>Available</th></tr></thead>
              <tbody>
                {filteredStock.map((row) => (
                  <tr key={`${row.item_id}-${row.size_label}`}>
                    <td>{row.item_name}</td>
                    <td>{row.category}</td>
                    <td>{row.size_label}</td>
                    <td>{row.quantity_available}</td>
                  </tr>
                ))}
                {!filteredStock.length && <tr><td colSpan={4} className="muted">No stock rows found.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="card card-pad">
          <p className="h2">Transaction History</p>
          <p className="muted">Latest stock movements saved in the system.</p>
          <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
            {history.map((txn) => (
              <div key={txn.id} className="line-card">
                <div className="space-between">
                  <div>
                    <div style={{ fontWeight: 700 }}>{txn.reference_no || `Transaction ${txn.id}`}</div>
                    <div className="small muted">{txn.transaction_date} • {txn.transaction_kind} • {txn.reason || '—'} • {txn.mode || '—'}</div>
                  </div>
                  <div className="small muted">{txn.destination_campus || txn.campus_name}</div>
                </div>
              </div>
            ))}
            {!history.length && <div className="muted">No transactions yet.</div>}
          </div>
        </div>
      )}
    </div>
  );
}
