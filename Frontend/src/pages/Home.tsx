import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from 'antd';
import { topicsApi } from '../api';
import { useCurrentUser } from '../store';
import type { Topic } from '../types';

export default function Home() {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [q, setQ] = useState('');
  const [topics, setTopics] = useState<Topic[]>([]);

  useEffect(() => {
    topicsApi.list({ sort: 'az' }).then(setTopics).catch(() => undefined);
  }, []);

  const search = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/explorar${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>Aprendé con alguien que ya pasó por ahí.</h1>
          <p className="hero__lead">
            Learnet te conecta con profesores y profesionales para sesiones privadas de una hora: elegís el tema, el mentor y
            el horario, y te llega el link de la videollamada.
          </p>
          <form className="hero-search" onSubmit={search} role="search">
            <label htmlFor="home-search" className="sr-only" style={{ position: 'absolute', left: -9999 }}>
              ¿Qué querés aprender?
            </label>
            <input id="home-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué querés aprender? Ej: React, Análisis Matemático, Inglés" />
            <button type="submit">Buscar mentores</button>
          </form>
          <div className="hero__topics">
            {topics.slice(0, 10).map((t) => (
              <button key={t._id} className="hero__topic" onClick={() => navigate(`/explorar?topic=${t._id}`)}>
                {t.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section">
        <div className="container">
          <h2>Cómo funciona</h2>
          <div className="steps">
            <div className="step">
              <div className="step__n">1</div>
              <h3>Buscá por tema</h3>
              <p>Filtrá mentores por área, precio y valoración. Cada perfil muestra su experiencia y las mentorías que ofrece.</p>
            </div>
            <div className="step">
              <div className="step__n">2</div>
              <h3>Pedí un horario</h3>
              <p>Solo ves los horarios libres del mentor. Cuando acepta, la sesión aparece en tu agenda con el link de la reunión.</p>
            </div>
            <div className="step">
              <div className="step__n">3</div>
              <h3>Calificá la sesión</h3>
              <p>Al terminar dejás tu puntaje y un comentario. Así los próximos alumnos saben a quién elegir.</p>
            </div>
          </div>
        </div>
      </section>

      {!user && (
        <section className="home-section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="split-cta">
              <div>
                <h3>Quiero aprender</h3>
                <p>Creá tu cuenta de alumno para ver los perfiles completos y solicitar sesiones.</p>
                <Button type="primary" size="large" onClick={() => navigate('/registro?tipo=student')}>Crear cuenta de alumno</Button>
              </div>
              <div>
                <h3>Quiero enseñar</h3>
                <p>Publicá tus mentorías, definí tu horario y tu precio, y recibí solicitudes de alumnos.</p>
                <Button size="large" onClick={() => navigate('/registro?tipo=mentor')}>Crear cuenta de mentor</Button>
              </div>
            </div>
            <p className="muted" style={{ marginTop: 16 }}>
              ¿Ya tenés cuenta? <a onClick={() => navigate('/login')} style={{ cursor: 'pointer', fontWeight: 600 }}>Iniciá sesión</a>
            </p>
          </div>
        </section>
      )}
    </>
  );
}
