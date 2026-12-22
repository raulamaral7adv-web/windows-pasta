import React, { useEffect, useReducer, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { calculate, initial } from './calculator.js';

const apps = {
  files: { name: 'Explorador', icon: '▰', tone: 'gold' },
  notes: { name: 'Bloco de notas', icon: '≡', tone: 'cyan' },
  calc: { name: 'Calculadora', icon: '±', tone: 'coral' },
  settings: { name: 'Configurações', icon: '⚙', tone: 'mint' },
};
const palettes = { lagoon: 'Lagoa', dusk: 'Anoitecer', forest: 'Floresta' };
const noteName = 'Minhas notas.txt';

function useStored(key, initialValue) {
  const [value, setValue] = useState(() => {
    try { return localStorage.getItem(key) ?? initialValue; }
    catch { return initialValue; }
  });
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    try { localStorage.setItem(key, value); setSaved(true); }
    catch { setSaved(false); }
  }, [key, value]);
  return [value, setValue, saved];
}

function downloadFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Icon({ id }) {
  const { icon, tone } = apps[id];
  return <span className={'icon ' + tone} aria-hidden="true">{icon}</span>;
}

function Calculator() {
  const [state, dispatch] = useReducer(calculate, initial);
  const keys = ['C', '⌫', '÷', '×', '7', '8', '9', '−', '4', '5', '6', '+', '1', '2', '3', '=', '0', ','];
  return <div className="calculator">
    <output aria-label="Resultado" aria-live="polite">{state.display}</output>
    <div className="keys">{keys.map(key =>
      <button key={key} className={key === '=' ? 'equals' : key === '0' ? 'zero' : ''} onClick={() => dispatch(key)}>{key}</button>
    )}</div>
  </div>;
}

const previewableImages = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']);
const textExtensions = /\.(txt|csv|md|json|log|xml|html|css|js)$/i;

function Explorer({ note, openNotes }) {
  const [files, setFiles] = useState([]);
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState(null);
  const file = files[selected - 1];

  useEffect(() => {
    if (!file) return;
    if (previewableImages.has(file.type)) {
      const url = URL.createObjectURL(file);
      setPreview({ file, url });
      return () => URL.revokeObjectURL(url);
    }
    if (!file.type.startsWith('text/') && !textExtensions.test(file.name)) {
      setPreview({ file, message: 'Este formato pode ser baixado pelo botão abaixo.' });
      return;
    }
    let current = true;
    file.slice(0, 200000).text().then(
      text => { if (current) setPreview({ file, text, truncated: file.size > 200000 }); },
      () => { if (current) setPreview({ file, message: 'Não foi possível ler o arquivo.' }); },
    );
    return () => { current = false; };
  }, [file]);

  function addFiles(event) {
    const incoming = Array.from(event.target.files);
    if (!incoming.length) return;
    setSelected(files.length + 1);
    setFiles(previous => [...previous, ...incoming]);
    event.target.value = '';
  }

  const currentPreview = preview?.file === file ? preview : null;
  return <div className="explorer">
    <div className="toolbar">
      <span>Área de trabalho › Documentos</span>
      <label className="action import-button">
        Abrir arquivos
        <input type="file" aria-label="Abrir arquivos" multiple onChange={addFiles} />
      </label>
    </div>
    <div className="file-panes">
      <div className="file-list">
        <button aria-pressed={selected === 0} onClick={() => setSelected(0)}>▤ {noteName}</button>
        {files.map((item, index) => <button key={index} aria-pressed={selected === index + 1}
          onClick={() => setSelected(index + 1)}>▤ {item.name}</button>)}
      </div>
      <div className="preview">
        <h2>Prévia</h2>
        {file ? <>
          <p className="preview-name">{file.name}</p>
          {currentPreview?.url && <img src={currentPreview.url} alt={file.name} />}
          {currentPreview?.text !== undefined && <pre>{currentPreview.text || 'Arquivo vazio'}</pre>}
          {currentPreview?.truncated && <p>Prévia parcial. Baixe o arquivo para ver todo o conteúdo.</p>}
          {currentPreview?.message && <p>{currentPreview.message}</p>}
          {!currentPreview && <p role="status">Carregando prévia…</p>}
          <button className="action" onClick={() => downloadFile(file, file.name)}>Baixar arquivo</button>
        </> : <>
          <pre>{note || 'Abra o Bloco de notas para escrever.'}</pre>
          <button className="action" onClick={openNotes}>Abrir no Bloco de notas</button>
        </>}
      </div>
    </div>
  </div>;
}

function Desktop() {
  const [note, setNote, noteSaved] = useStored('raul-desktop-note', '');
  const [palette, setPalette, paletteSaved] = useStored('raul-desktop-wallpaper', 'lagoon');
  const [windows, setWindows] = useState(() => ({
    files: { x: Math.max(8, Math.min(190, (window.innerWidth - 580) / 2)), y: 55, z: 1, minimized: false },
  }));
  const [start, setStart] = useState(false);
  const [query, setQuery] = useState('');
  const [clock, setClock] = useState(() => new Date());
  const zIndex = useRef(1);
  const drag = useRef(null);
  const search = useRef(null);
  const startButton = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => { if (start) search.current?.focus(); }, [start]);
  const appIds = Object.keys(apps);
  const matches = appIds.filter(id =>
    apps[id].name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
      .includes(query.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim())
  );
  const active = Object.keys(windows).filter(id => !windows[id].minimized)
    .sort((a, b) => windows[b].z - windows[a].z)[0];

  function open(id) {
    const z = ++zIndex.current;
    setWindows(previous => {
      const offset = appIds.indexOf(id) * 32;
      const x = Math.max(8, Math.min(190 + offset, (window.innerWidth - 580) / 2 + offset));
      return { ...previous, [id]: { x, y: 55 + offset, ...previous[id], minimized: false, z } };
    });
    setStart(false);
    setQuery('');
  }

  function update(id, changes) {
    setWindows(previous => ({ ...previous, [id]: { ...previous[id], ...changes } }));
  }

  function close(id) {
    setWindows(previous => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }

  function beginDrag(event, id) {
    if (event.target.closest('button') || windows[id].maximized || event.button !== 0) return;
    const { x, y } = windows[id];
    drag.current = { id, dx: event.clientX - x, dy: event.clientY - y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveWindow(event) {
    if (!drag.current) return;
    const { id, dx, dy } = drag.current;
    update(id, {
      x: Math.max(0, Math.min(window.innerWidth - 150, event.clientX - dx)),
      y: Math.max(0, Math.min(window.innerHeight - 120, event.clientY - dy)),
    });
  }

  return <main className="desktop" data-palette={palettes[palette] ? palette : 'lagoon'} onClick={() => setStart(false)}
    onKeyDown={event => {
      if (event.key === 'Escape' && start) { setStart(false); startButton.current?.focus(); }
    }}>
    <div className="wallpaper" aria-hidden="true"><i /><i /><i /></div>
    <header className="brand"><span aria-hidden="true">◈</span> Raul Desktop</header>
    <nav aria-label="Atalhos da área de trabalho" className="shortcuts">
      {appIds.map(id => <button key={id} onClick={() => open(id)}><Icon id={id} />{apps[id].name}</button>)}
    </nav>

    {Object.entries(windows).map(([id, win]) =>
      <section key={id} aria-label={apps[id].name} hidden={win.minimized}
        className={`window ${win.maximized ? 'maximized' : ''} ${id === 'calc' ? 'compact' : ''} ${active === id ? 'active' : ''}`}
        style={{ '--x': win.x + 'px', '--y': win.y + 'px', zIndex: win.z }}
        onPointerDown={() => { if (active !== id) update(id, { z: ++zIndex.current }); }}>
        <header className="titlebar" onPointerDown={event => beginDrag(event, id)} onPointerMove={moveWindow}
          onLostPointerCapture={() => { drag.current = null; }}>
          <div className="window-name"><Icon id={id} /><h1>{apps[id].name}</h1></div>
          <div className="window-controls">
            <button aria-label="Minimizar" onClick={() => update(id, { minimized: true })}>−</button>
            <button aria-label={win.maximized ? 'Restaurar' : 'Maximizar'} onClick={() => update(id, { maximized: !win.maximized })}>{win.maximized ? '❐' : '□'}</button>
            <button aria-label="Fechar" onClick={() => close(id)}>×</button>
          </div>
        </header>
        <div className="window-content">
          {id === 'files' && <Explorer note={note} openNotes={() => open('notes')} />}
          {id === 'notes' && <div className="notepad">
            <div className="toolbar"><span>{noteName}</span><button className="action" onClick={() => downloadFile(new Blob([note], { type: 'text/plain;charset=utf-8' }), noteName)}>Baixar .txt</button></div>
            <textarea aria-label="Texto da nota" placeholder="Escreva sua nota…" value={note} onChange={event => setNote(event.target.value)} />
            <div className="status" role="status">{noteSaved ? 'Salvo neste navegador' : 'Armazenamento indisponível. Use Baixar .txt.'}</div>
          </div>}
          {id === 'calc' && <Calculator />}
          {id === 'settings' && <div className="settings">
            <h2>Papel de parede</h2>
            <div className="palettes">{Object.entries(palettes).map(([key, title]) =>
              <button key={key} aria-pressed={palette === key} onClick={() => setPalette(key)}><span className="swatch" data-palette={key} />{title}</button>
            )}</div>
            {!paletteSaved && <p role="status">O navegador não conseguiu salvar a aparência.</p>}
          </div>}
        </div>
      </section>
    )}

    {start && <section className="start-menu" aria-label="Menu Iniciar" onClick={event => event.stopPropagation()}>
      <label className="search"><span aria-hidden="true">⌕</span><input ref={search} aria-label="Buscar aplicativos" value={query}
        placeholder="Buscar aplicativos" onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter' && matches.length) open(matches[0]); }} /></label>
      <div className="start-grid">
        {matches.map(id => <button key={id} onClick={() => open(id)}><Icon id={id} />{apps[id].name}</button>)}
        {!matches.length && <p>Nenhum aplicativo encontrado.</p>}
      </div>
    </section>}
    <footer className="taskbar" onClick={event => event.stopPropagation()}>
      <button ref={startButton} className="start-button" aria-expanded={start} onClick={() => { setStart(!start); setQuery(''); }}><span aria-hidden="true">◈</span> Iniciar</button>
      <nav aria-label="Barra de tarefas">
        {appIds.map(id => <button key={id} aria-label={apps[id].name} title={apps[id].name} data-open={Boolean(windows[id])}
          className={active === id ? 'foreground' : ''} onClick={() => active === id ? update(id, { minimized: true }) : open(id)}><Icon id={id} /></button>)}
      </nav>
      <time dateTime={clock.toISOString()}>
        {clock.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        <small>{clock.toLocaleDateString('pt-BR')}</small>
      </time>
      <button className="show-desktop" aria-label="Mostrar área de trabalho" title="Mostrar área de trabalho" onClick={() => {
        setStart(false);
        setWindows(previous => Object.fromEntries(Object.entries(previous).map(([id, win]) => [id, { ...win, minimized: true }])));
      }}>▏</button>
    </footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<Desktop />);
