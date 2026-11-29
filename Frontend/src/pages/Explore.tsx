import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Input, Modal, Pagination, Select, Skeleton, Slider } from 'antd';
import { mentorsApi, topicsApi } from '../api';
import { errorMessage } from '../api/client';
import { useCurrentUser } from '../store';
import MentorCard from '../components/MentorCard';
import PageHead from '../components/PageHead';
import EmptyState from '../components/EmptyState';
import { fmtPrice } from '../utils/format';
import type { MentorSummary, Paged, Topic } from '../types';

const SORTS = [
  { value: 'rating', label: 'Mejor puntuados' },
  { value: 'newest', label: 'Más nuevos' },
  { value: 'oldest', label: 'Más antiguos' },
  { value: 'priceDesc', label: 'Mayor precio' },
  { value: 'priceAsc', label: 'Menor precio' },
];

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [bounds, setBounds] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<Paged<MentorSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loginPrompt, setLoginPrompt] = useState<string | null>(null);

  const search = params.get('search') ?? '';
  const topic = params.get('topic') ?? undefined;
  const sort = params.get('sort') ?? 'rating';
  const page = Number(params.get('page') ?? 1);
  const minPrice = params.get('minPrice');
  const maxPrice = params.get('maxPrice');
  const [searchText, setSearchText] = useState(search);
  const [priceDraft, setPriceDraft] = useState<[number, number] | null>(null);

  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === undefined || v === '' ? next.delete(k) : next.set(k, v)));
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };

  useEffect(() => {
    topicsApi.list({ sort: 'az' }).then(setTopics).catch(() => undefined);
    mentorsApi.priceRange().then((r) => setBounds([r.min, r.max])).catch(() => undefined);
  }, []);

  useEffect(() => setSearchText(search), [search]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    mentorsApi
      .explore({
        search: search || undefined,
        topic,
        sort,
        page,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
      })
      .then(setResult)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [search, topic, sort, page, minPrice, maxPrice]);

  const priceValue: [number, number] = useMemo(
    () => priceDraft ?? [minPrice ? Number(minPrice) : bounds[0], maxPrice ? Number(maxPrice) : bounds[1]],
    [priceDraft, minPrice, maxPrice, bounds],
  );

  const viewProfile = (m: MentorSummary) => {
    if (user) navigate(`/perfil/${m._id}`);
    else setLoginPrompt(`${m.firstName} ${m.lastName}`);
  };

  const hasFilters = !!(search || topic || minPrice || maxPrice);

  return (
    <div className="container page">
      <PageHead
        title="Explorar mentores"
        subtitle={user ? 'Buscá por nombre, tema o mentoría y filtrá por precio.' : 'Podés buscar libremente. Para ver los perfiles completos y pedir sesiones, iniciá sesión.'}
      />
      <div className="explore">
        <aside className="filters" aria-label="Filtros">
          <section>
            <h3>Buscar</h3>
            <Input.Search
              placeholder="Nombre, tema o mentoría"
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onSearch={(v) => update({ search: v.trim() || undefined })}
            />
          </section>
          <section>
            <h3>Área de conocimiento</h3>
            <Select
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Todas las áreas"
              value={topic}
              onChange={(v) => update({ topic: v })}
              options={topics.map((t) => ({ value: t._id, label: t.name }))}
            />
          </section>
          <section>
            <h3>Rango de precios</h3>
            {bounds[1] > 0 ? (
              <>
                <Slider
                  range
                  min={bounds[0]}
                  max={bounds[1]}
                  step={500}
                  value={priceValue}
                  onChange={(v) => setPriceDraft(v as [number, number])}
                  onChangeComplete={(v) => {
                    const [a, b] = v as [number, number];
                    setPriceDraft(null);
                    update({ minPrice: a > bounds[0] ? String(a) : undefined, maxPrice: b < bounds[1] ? String(b) : undefined });
                  }}
                  tooltip={{ formatter: (n) => fmtPrice(n ?? 0) }}
                />
                <div className="muted" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>{fmtPrice(priceValue[0])}</span>
                  <span>{fmtPrice(priceValue[1])}</span>
                </div>
              </>
            ) : (
              <span className="muted">Sin datos</span>
            )}
          </section>
          <section>
            <h3>Ordenar</h3>
            <Select style={{ width: '100%' }} value={sort} onChange={(v) => update({ sort: v })} options={SORTS} />
          </section>
          {hasFilters && (
            <section>
              <Button block onClick={() => setParams(new URLSearchParams(sort !== 'rating' ? { sort } : {}))}>Limpiar filtros</Button>
            </section>
          )}
        </aside>

        <div>
          {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
          {result && !loading && (
            <p className="muted" style={{ marginTop: 0 }}>
              {result.total === 1 ? '1 mentor encontrado' : `${result.total} mentores encontrados`}
            </p>
          )}
          {loading ? (
            <div className="mentor-grid">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} style={{ background: '#fff', padding: 20, borderRadius: 16 }}><Skeleton avatar active /></div>
              ))}
            </div>
          ) : result?.items.length ? (
            <>
              <div className="mentor-grid">
                {result.items.map((m) => (
                  <MentorCard key={m._id} mentor={m} onView={() => viewProfile(m)} />
                ))}
              </div>
              {result.total > result.pageSize && (
                <Pagination
                  style={{ marginTop: 24, justifyContent: 'center' }}
                  current={result.page}
                  pageSize={result.pageSize}
                  total={result.total}
                  onChange={(p) => update({ page: String(p) })}
                  showSizeChanger={false}
                />
              )}
            </>
          ) : (
            !error && (
              <EmptyState title="No encontramos mentores con esos filtros">
                Probá con otra palabra o ampliá el rango de precios.
              </EmptyState>
            )
          )}
        </div>
      </div>

      <Modal
        open={!!loginPrompt}
        title="Iniciá sesión para ver el perfil"
        mask={{ closable: true }}
        onCancel={() => setLoginPrompt(null)}
        footer={[
          <Button key="r" onClick={() => navigate('/registro')}>Crear cuenta</Button>,
          <Button key="l" type="primary" onClick={() => navigate('/login')}>Iniciar sesión</Button>,
        ]}
      >
        <p>El perfil completo de {loginPrompt}, con sus mentorías, horarios y reseñas, está disponible para usuarios registrados.</p>
      </Modal>
    </div>
  );
}
