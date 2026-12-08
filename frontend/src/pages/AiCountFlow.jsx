import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import FormField from '../components/ui/FormField';
import {
  MdArrowBack, MdOutlineAddPhotoAlternate, MdOutlinePhotoCamera, MdClose, MdOutlineAutoAwesome, MdAdd,
} from 'react-icons/md';

const MODES = {
  stock_in: {
    title: 'AI Stock-In',
    subtitle: 'Photograph the sack labels of an incoming delivery. The AI reads each label and you confirm every sack before it is added to stock.',
    confirmLabel: 'Add to stock',
  },
  opname: {
    title: 'AI Stock Opname',
    subtitle: 'Photograph the sack labels in the freezer. The AI reads them and you compare the total with the recorded stock.',
    confirmLabel: 'Set stock to counted quantity',
  },
};

const MAX_PHOTOS = 10;
const SIZES = ['0.8', '0.9'];
const round2 = (n) => Math.round(n * 100) / 100;
const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));

// "STAR 0,9" and "Ayam 0.9" both match size 0.9; if 0 or 2+ products match, Staff pick.
const matchProduct = (size, products) => {
  if (!size) return '';
  const re = new RegExp(`(^|[^\\d.,])${String(size).replace('.', '[.,]')}(?!\\d)`);
  const hits = products.filter((p) => re.test(p.name));
  return hits.length === 1 ? hits[0]._id : '';
};

let rowSeq = 0;
const makeRow = (fields) => ({ id: ++rowSeq, productId: '', size: '', kg: '', ekor: '', gross: '', aiFlags: [], crop: null, photo: '', aiEkor: null, ...fields });

// Checks that update live as Staff edit a row (the AI's own flags are shown too).
const rowWarnings = (r) => {
  const w = [];
  const kg = num(r.kg), ekor = num(r.ekor), size = num(r.size), gross = num(r.gross);
  if (!r.productId) w.push('choose a product');
  if (!(ekor >= 1)) w.push('ekor is missing');
  if (kg > 0 && ekor >= 1 && size > 0 && Math.abs(kg / ekor - (size + 0.05)) > 0.15) {
    w.push(`${round2(kg / ekor)} kg per ekor does not fit size ${r.size}`);
  }
  if (gross > 0 && kg > 0 && !(gross > kg && gross <= kg + 2)) w.push('gross should be a little above net kg');
  return w;
};

export default function AiCountFlow({ mode }) {
  const cfg = MODES[mode];
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [photos, setPhotos] = useState([]); // { file, url }
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState(null);
  const [rows, setRows] = useState([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadProducts = () => api.get('/products').then((r) => setProducts(r.data));
  useEffect(() => {
    loadProducts().finally(() => setLoading(false));
  }, []);

  const addPhotos = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ''; // allow re-picking the same file
    if (!picked.length) return;
    setPhotos((prev) =>
      [...prev, ...picked.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, MAX_PHOTOS)
    );
    setResult(null);
    setRows([]);
    setSuccess('');
  };

  const removePhoto = (i) => {
    URL.revokeObjectURL(photos[i].url);
    setPhotos(photos.filter((_, idx) => idx !== i));
    setResult(null);
    setRows([]);
  };

  const runRead = async () => {
    setError('');
    setSuccess('');
    setReading(true);
    try {
      const form = new FormData();
      photos.forEach((p) => form.append('images', p.file));
      const { data } = await api.post('/stock-ai/read', form);
      setResult(data);
      setRows(
        data.photos.flatMap((ph) =>
          ph.sacks.map((s) =>
            makeRow({
              photo: ph.filename,
              crop: s.crop,
              size: s.size ? String(s.size) : '',
              kg: s.kg ?? '',
              ekor: s.ekor ?? '',
              aiEkor: s.ekor ?? null,
              aiFlags: s.flags || [],
              productId: matchProduct(s.size ? String(s.size) : '', products),
            })
          )
        )
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Reading the labels failed');
    } finally {
      setReading(false);
    }
  };

  const setRow = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const changeSize = (id, size) => setRow(id, { size, productId: matchProduct(size, products) });
  const removeRow = (id) => setRows((rs) => rs.filter((r) => r.id !== id));
  const addManualRow = () => setRows((rs) => [...rs, makeRow({ photo: 'typed by hand' })]);

  const productById = useMemo(() => new Map(products.map((p) => [p._id, p])), [products]);

  // One summary line per product that has at least one sack.
  const summary = useMemo(() => {
    const m = new Map();
    rows.forEach((r) => {
      if (!r.productId) return;
      const g = m.get(r.productId) || { productId: r.productId, sacks: 0, ekor: 0, kg: 0, kgEkor: 0, aiEkor: 0, allKg: true };
      const ekor = num(r.ekor), kg = num(r.kg);
      g.sacks += 1;
      if (ekor >= 1) {
        g.ekor += ekor;
        g.aiEkor += r.aiEkor ?? ekor;
        if (kg > 0) { g.kg += kg; g.kgEkor += ekor; } else g.allKg = false;
      }
      m.set(r.productId, g);
    });
    return [...m.values()];
  }, [rows]);

  const duplicates = result ? result.photos.filter((p) => p.duplicate) : [];
  const warnCount = rows.filter((r) => rowWarnings(r).length || r.aiFlags.length).length;
  const invalid = rows.some((r) => !r.productId || !(num(r.ekor) >= 1) || !Number.isInteger(num(r.ekor)));
  const canConfirm = rows.length > 0 && !invalid && !saving;

  const confirmSave = async () => {
    const msgs = [];
    if (duplicates.length) msgs.push(`${duplicates.length} photo(s) were already used in an earlier stock-in.`);
    if (warnCount) msgs.push(`${warnCount} sack(s) still have warnings.`);
    if (mode === 'opname') {
      summary.forEach((g) => {
        const rec = productById.get(g.productId)?.quantity ?? 0;
        if (rec > 0 && Math.abs(g.ekor - rec) / rec > 0.2) {
          msgs.push(`${productById.get(g.productId)?.name}: stock changes by more than 20%.`);
        }
      });
    }
    if (msgs.length && !confirm(`${msgs.join('\n')}\n\nSave anyway?`)) return;

    setError('');
    setSaving(true);
    try {
      if (mode === 'stock_in') {
        const { data } = await api.post('/stock-ai/stock-in', {
          sacks: rows.map((r) => ({
            productId: r.productId, ekor: num(r.ekor), kg: r.kg === '' ? undefined : num(r.kg), aiEkor: r.aiEkor ?? undefined,
          })),
          photoHashes: result?.photos.map((p) => p.hash) ?? [],
          note,
        });
        setSuccess(`Added ${data.results.map((x) => `${x.added} ekor to ${x.name}`).join(', ')} (batch ${data.batchDate}).`);
      } else {
        for (const g of summary) {
          await api.post('/stock-ai/confirm', {
            productId: g.productId, mode: 'opname', quantity: g.ekor, aiCount: g.aiEkor, note,
            kg: g.allKg && g.kg > 0 ? round2(g.kg) : undefined,
          });
        }
        setSuccess(`Stock updated for ${summary.length} product${summary.length === 1 ? '' : 's'}.`);
      }
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      setPhotos([]);
      setResult(null);
      setRows([]);
      setNote('');
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner fullPage label="Loading products…" />;

  const input = { width: 84 };

  return (
    <div className="ai-flow">
      <button className="back-link" onClick={() => navigate('/stock')}>
        <MdArrowBack /> Back to Stock List
      </button>
      <PageHeader title={cfg.title} subtitle={cfg.subtitle} />

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      {products.length === 0 && (
        <Alert tone="warning">There are no products yet. Add a product in the Stock List first.</Alert>
      )}

      <Card padded={false} className="ai-step">
        <CardHeader
          title="1 · Photos"
          subtitle="One clear photo per label, with the label facing the camera. Several photos are fine."
        />
        <div className="ai-step__body">
          <div className="photo-actions" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <label className="dropzone" htmlFor="photos-camera" style={{ flex: '1 1 200px' }}>
              <MdOutlinePhotoCamera />
              <strong>Take photo</strong>
              <span>Opens the phone camera</span>
              <input id="photos-camera" type="file" accept="image/*" capture="environment" onChange={addPhotos} hidden />
            </label>
            <label className="dropzone" htmlFor="photos" style={{ flex: '1 1 200px' }}>
              <MdOutlineAddPhotoAlternate />
              <strong>Choose from gallery</strong>
              <span>Up to {MAX_PHOTOS} photos</span>
              <input id="photos" type="file" accept="image/*" multiple onChange={addPhotos} hidden />
            </label>
          </div>

          {photos.length > 0 && (
            <div className="thumb-grid">
              {photos.map((p, i) => (
                <div key={p.url} className="thumb">
                  <img src={p.url} alt={`Photo ${i + 1}`} />
                  <button type="button" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`}>
                    <MdClose />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="ai-actions">
            <Button icon={<MdOutlineAutoAwesome />} onClick={runRead} disabled={photos.length === 0 || reading}>
              {reading ? 'Reading labels…' : 'Read labels with AI'}
            </Button>
          </div>
          {reading && <Spinner label="Reading the labels. This can take a little while…" />}
        </div>
      </Card>

      {result && (
        <>
          {result.demo && (
            <Alert tone="warning">
              Demo mode: no trained model is loaded, so these are placeholders, not real detections.
            </Alert>
          )}
          {duplicates.length > 0 && (
            <Alert tone="warning">
              Already used in an earlier stock-in: {duplicates.map((p) => p.filename).join(', ')}. Remove the photo if it was uploaded by mistake.
            </Alert>
          )}
          {result.photos.map((p) =>
            p.sackCount !== p.labelCount ? (
              <Alert key={p.hash} tone="warning">
                {p.filename}: {p.sackCount} sack(s) and {p.labelCount} label(s) found. Add the missing sacks by hand below.
              </Alert>
            ) : null
          )}

          <Card padded={false} className="ai-step">
            <CardHeader
              title="2 · Check every sack"
              subtitle="The AI suggests the values. Compare each one with its label and correct it where needed."
            />
            <div className="ai-step__body">
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Label</th>
                      <th>Size</th>
                      <th>Product</th>
                      <th>kg</th>
                      <th>Ekor</th>
                      <th>Gross kg (optional)</th>
                      <th>Check</th>
                      <th aria-label="Remove"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr><td colSpan={8} className="cell-muted">No labels were read. Add the sacks by hand.</td></tr>
                    )}
                    {rows.map((r) => {
                      const w = rowWarnings(r);
                      return (
                        <tr key={r.id}>
                          <td>
                            {r.crop
                              ? <img src={r.crop} alt="Label" style={{ width: 150, borderRadius: 6 }} />
                              : <span className="cell-muted">{r.photo}</span>}
                          </td>
                          <td>
                            <select value={r.size} onChange={(e) => changeSize(r.id, e.target.value)} style={{ width: 80 }} aria-label="Size">
                              <option value="">—</option>
                              {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </td>
                          <td>
                            <select value={r.productId} onChange={(e) => setRow(r.id, { productId: e.target.value })} aria-label="Product" style={{ minWidth: 160 }}>
                              <option value="">— Choose —</option>
                              {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                            </select>
                          </td>
                          <td><input type="number" min="0" step="0.01" value={r.kg} onChange={(e) => setRow(r.id, { kg: e.target.value })} style={input} aria-label="kg" /></td>
                          <td><input type="number" min="1" step="1" value={r.ekor} onChange={(e) => setRow(r.id, { ekor: e.target.value })} style={input} aria-label="Ekor" /></td>
                          <td><input type="number" min="0" step="0.01" value={r.gross} onChange={(e) => setRow(r.id, { gross: e.target.value })} style={input} aria-label="Gross kg" /></td>
                          <td style={{ minWidth: 200 }}>
                            {w.length === 0 && r.aiFlags.length === 0 ? <Badge label="OK" tone="success" /> : (
                              <div style={{ display: 'grid', gap: 4 }}>
                                {r.aiFlags.map((f) => <span key={f} className="cell-secondary">AI: {f}</span>)}
                                {w.map((f) => <Badge key={f} label={f} tone="warning" />)}
                              </div>
                            )}
                          </td>
                          <td>
                            <button className="icon-btn" onClick={() => removeRow(r.id)} aria-label="Remove sack" title="Remove sack">
                              <MdClose />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Button variant="secondary" icon={<MdAdd />} onClick={addManualRow}>Add a sack by hand</Button>

              <div className="result-grid">
                {result.photos.map((p) => (
                  <figure key={p.hash} className="result-fig">
                    <img src={p.annotated} alt={`Detections in ${p.filename}`} />
                    <figcaption>
                      <span className="cell-secondary">{p.filename}</span>
                      <strong className="mono">{p.labelCount} label(s)</strong>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </Card>
        </>
      )}

      {(result || rows.length > 0) && (
        <Card padded={false} className="ai-step">
          <CardHeader title="3 · Confirm" subtitle={mode === 'stock_in' ? 'The batch is today’s date.' : 'Only products that appear in your photos are updated.'} />
          <div className="ai-step__body">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Sacks</th>
                    <th>Recorded (ekor)</th>
                    {mode === 'stock_in' ? <><th>Adding (ekor)</th><th>New total</th></> : <><th>Counted (ekor)</th><th>Difference</th></>}
                    <th>kg</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.length === 0 && <tr><td colSpan={6} className="cell-muted">Choose a product for each sack.</td></tr>}
                  {summary.map((g) => {
                    const p = productById.get(g.productId);
                    const rec = p?.quantity ?? 0;
                    const diff = g.ekor - rec;
                    return (
                      <tr key={g.productId}>
                        <td className="cell-primary">{p?.name}</td>
                        <td className="mono">{g.sacks}</td>
                        <td className="mono">{rec}</td>
                        <td className="mono"><strong>{g.ekor}</strong></td>
                        <td className="mono">
                          {mode === 'stock_in'
                            ? rec + g.ekor
                            : <Badge tone={diff === 0 ? 'success' : diff > 0 ? 'info' : 'warning'} label={diff === 0 ? 'Matches' : `${diff > 0 ? 'Over' : 'Short'} by ${Math.abs(diff)}`} />}
                        </td>
                        <td className="mono">{g.kg > 0 ? `${round2(g.kg)} kg` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <FormField label="Note (optional)" htmlFor="note">
              <input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Delivery from supplier" />
            </FormField>

            {warnCount > 0 && <Alert tone="warning">{warnCount} sack(s) have warnings. Check them before saving.</Alert>}
            <Button fullWidth onClick={confirmSave} disabled={!canConfirm}>
              {saving ? 'Saving…' : cfg.confirmLabel}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
