import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatIDR } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import FormField from '../components/ui/FormField';
import { MdArrowBack, MdOutlineAddPhotoAlternate, MdOutlinePhotoCamera, MdClose, MdOutlineAutoAwesome } from 'react-icons/md';

const MODES = {
  stock_in: {
    title: 'AI Stock-In',
    subtitle: 'Photograph an incoming delivery. The AI counts it and you confirm what gets added to stock.',
    quantityLabel: 'Quantity to add',
    confirmLabel: 'Add to stock',
  },
  opname: {
    title: 'AI Stock Opname',
    subtitle: 'Photograph what is physically in the freezer. The AI counts it and you compare it with the recorded stock.',
    quantityLabel: 'Counted quantity',
    confirmLabel: 'Set stock to counted quantity',
  },
};

const CONFIDENCE = [
  { value: 0.25, label: 'Balanced (recommended)' },
  { value: 0.5,  label: 'Strict — fewer false counts' },
  { value: 0.15, label: 'Sensitive — catches faint items' },
];

const ALL = '__all__';
const round2 = (n) => Math.round(n * 100) / 100;
const MAX_PHOTOS = 10;

// Stock is counted in ekor (pieces), so the AI count is the suggested quantity.
const suggest = (result, key) => {
  if (!result) return '';
  return String(key === ALL ? result.totalCount : result.countsByClass[key] ?? 0);
};
const piecesOf = (result, key) =>
  !result ? 0 : key === ALL ? result.totalCount : result.countsByClass[key] ?? 0;

export default function AiCountFlow({ mode }) {
  const cfg = MODES[mode];
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productId, setProductId] = useState('');
  const [photos, setPhotos] = useState([]); // { file, url }
  const [conf, setConf] = useState(0.25);
  const [counting, setCounting] = useState(false);
  const [result, setResult] = useState(null);
  const [classKey, setClassKey] = useState(ALL);
  const [quantity, setQuantity] = useState('');
  const [kg, setKg] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadProducts = () => api.get('/products').then((r) => setProducts(r.data));
  useEffect(() => {
    loadProducts().finally(() => setLoading(false));
  }, []);

  const product = products.find((p) => p._id === productId);
  const classes = result ? Object.keys(result.countsByClass) : [];
  const pieces = piecesOf(result, classKey);

  const onProduct = (id) => {
    setProductId(id);
    if (result) setQuantity(suggest(result, classKey));
  };

  const onClass = (key) => {
    setClassKey(key);
    setQuantity(suggest(result, key));
  };

  const addPhotos = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ''; // allow re-picking the same file
    if (!picked.length) return;
    setPhotos((prev) =>
      [...prev, ...picked.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, MAX_PHOTOS)
    );
    setResult(null);
    setSuccess('');
  };

  const removePhoto = (i) => {
    URL.revokeObjectURL(photos[i].url);
    setPhotos(photos.filter((_, idx) => idx !== i));
    setResult(null);
  };

  const runCount = async () => {
    setError('');
    setSuccess('');
    setCounting(true);
    try {
      const form = new FormData();
      photos.forEach((p) => form.append('images', p.file));
      form.append('conf', conf);
      const { data } = await api.post('/stock-ai/count', form);
      setResult(data);
      setClassKey(ALL);
      setQuantity(suggest(data, ALL));
    } catch (err) {
      setError(err.response?.data?.message || 'Counting failed');
    } finally {
      setCounting(false);
    }
  };

  const qty = Number(quantity);
  const recorded = product?.quantity ?? 0;
  const variance = round2(qty - recorded);
  const canConfirm = product && result && quantity !== '' && Number.isInteger(qty) && qty >= 0 && (mode !== 'stock_in' || qty > 0);
  const previewPrice =
    product?.cogsPerKg > 0 && Number(kg) > 0 && qty > 0 ? Math.round((product.cogsPerKg * Number(kg)) / qty) : null;

  const confirmSave = async () => {
    if (mode === 'opname' && recorded > 0 && Math.abs(variance) / recorded > 0.2) {
      const ok = confirm(
        `This changes the recorded stock by ${Math.abs(variance)} ${product.unit} ` +
        `(${Math.round((Math.abs(variance) / recorded) * 100)}%). Are you sure the count is right?`
      );
      if (!ok) return;
    }
    setError('');
    setSaving(true);
    try {
      await api.post('/stock-ai/confirm', {
        productId, mode, quantity: qty, aiCount: pieces, note, kg: kg === '' ? undefined : Number(kg),
      });
      setSuccess(
        mode === 'stock_in'
          ? `Added ${qty} ${product.unit} to ${product.name}.`
          : `${product.name} stock set to ${qty} ${product.unit}.`
      );
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      setPhotos([]);
      setResult(null);
      setQuantity('');
      setKg('');
      setNote('');
      setProductId('');
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner fullPage label="Loading products…" />;

  return (
    <div className="ai-flow">
      <button className="back-link" onClick={() => navigate('/stock')}>
        <MdArrowBack /> Back to Stock List
      </button>
      <PageHeader title={cfg.title} subtitle={cfg.subtitle} />

      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      <Card padded={false} className="ai-step">
        <CardHeader title="1 · Product" subtitle="Which product are you counting?" />
        <div className="ai-step__body">
          <FormField label="Product" htmlFor="product">
            <select id="product" value={productId} onChange={(e) => onProduct(e.target.value)}>
              <option value="">— Choose product —</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>{p.name}</option>
              ))}
            </select>
          </FormField>
          {product && (
            <div className="info-strip" style={{ marginBottom: 0 }}>
              <div className="info-strip__item"><span>Recorded stock:</span><strong className="mono">{product.quantity} {product.unit}</strong></div>
              <div className="info-strip__item">
                <span>Price per {product.unit}:</span>
                <strong className="mono">{product.price > 0 ? formatIDR(product.price) : 'not set'}</strong>
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card padded={false} className="ai-step">
        <CardHeader title="2 · Photos" subtitle="Clear, well-lit, taken from above. Add several photos for several trays." />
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
            <div style={{ minWidth: 240 }}>
              <FormField label="Detection sensitivity" htmlFor="conf">
                <select id="conf" value={conf} onChange={(e) => { setConf(Number(e.target.value)); setResult(null); }}>
                  {CONFIDENCE.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </FormField>
            </div>
            <Button
              icon={<MdOutlineAutoAwesome />}
              onClick={runCount}
              disabled={!productId || photos.length === 0 || counting}
            >
              {counting ? 'Counting…' : 'Count with AI'}
            </Button>
          </div>
          {counting && <Spinner label="Analysing photos…" />}
        </div>
      </Card>

      {result && (
        <>
          <Card padded={false} className="ai-step">
            <CardHeader title="3 · AI result" subtitle="Check the boxes against the photos — every piece should have one." />
            <div className="ai-step__body">
              {result.demo && (
                <Alert tone="warning">
                  Demo mode — no trained model is loaded, so these counts are placeholders, not real detections.
                </Alert>
              )}

              <div className="ai-total">
                <div>
                  <div className="ai-total__label">Pieces counted</div>
                  <div className="ai-total__value mono">{pieces}</div>
                </div>
                <div className="cell-secondary">
                  {result.images.length} photo{result.images.length === 1 ? '' : 's'} · model {result.model}
                </div>
              </div>

              {classes.length > 1 && (
                <FormField label="Count which type?" htmlFor="class">
                  <select id="class" value={classKey} onChange={(e) => onClass(e.target.value)}>
                    <option value={ALL}>All types ({result.totalCount})</option>
                    {classes.map((c) => (
                      <option key={c} value={c}>{c} ({result.countsByClass[c]})</option>
                    ))}
                  </select>
                </FormField>
              )}

              <div className="result-grid">
                {result.images.map((img, i) => (
                  <figure key={i} className="result-fig">
                    <img src={img.annotated} alt={`Detections in ${img.filename}`} />
                    <figcaption>
                      <span className="cell-secondary">{img.filename}</span>
                      <strong className="mono">{img.count}</strong>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </Card>

          <Card padded={false} className="ai-step">
            <CardHeader title="4 · Review & confirm" subtitle="The AI suggests a figure — you decide the final number." />
            <div className="ai-step__body">
              <FormField
                label={`${cfg.quantityLabel} (${product?.unit ?? ''})`}
                htmlFor="quantity"
                hint={`The AI counted ${pieces} ekor. Edit if the real count differs.`}
              >
                <input
                  id="quantity"
                  type="number"
                  min="0"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </FormField>

              <FormField
                label="Total weight of these ekor (kg) — optional"
                htmlFor="kg"
                hint={
                  previewPrice !== null
                    ? `Price per ekor = (COGS ${formatIDR(product.cogsPerKg)}/kg × ${kg} kg) ÷ ${qty} ekor = ${formatIDR(previewPrice)}`
                    : 'Used only to calculate the price per ekor. Stock is counted in ekor.'
                }
              >
                <input id="kg" type="number" min="0" step="any" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="e.g. 22.5" />
              </FormField>

              {product && Number.isFinite(qty) && quantity !== '' && (
                <div className="info-strip">
                  <div className="info-strip__item"><span>Recorded:</span><strong className="mono">{recorded} {product.unit}</strong></div>
                  {mode === 'stock_in' ? (
                    <div className="info-strip__item"><span>New total:</span><strong className="mono">{round2(recorded + qty)} {product.unit}</strong></div>
                  ) : (
                    <>
                      <div className="info-strip__item"><span>Counted:</span><strong className="mono">{qty} {product.unit}</strong></div>
                      <div className="info-strip__item">
                        <span>Difference:</span>
                        <Badge
                          tone={variance === 0 ? 'success' : variance > 0 ? 'info' : 'warning'}
                          label={variance === 0 ? 'Matches' : `${variance > 0 ? 'Over' : 'Short'} by ${Math.abs(variance)} ${product.unit}`}
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <FormField label="Note (optional)" htmlFor="note">
                <input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Delivery from supplier, tray 3 half full" />
              </FormField>

              <Button fullWidth onClick={confirmSave} disabled={!canConfirm || saving}>
                {saving ? 'Saving…' : cfg.confirmLabel}
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
