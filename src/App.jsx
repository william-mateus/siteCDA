import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Music,
  Disc3,
  Plus,
  Search,
  LayoutGrid,
  List,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Copy,
  Check,
  Download,
  Upload,
  FileText,
  Sliders,
  Sparkles,
  Clock,
  Hash,
  ArrowUpDown,
  Save,
  X,
  FolderPlus,
  Type,
  Guitar,
  BookOpen,
  AlertCircle,
  Users,
  LogOut,
  Shield,
  Loader2,
  ShieldAlert
} from 'lucide-react';
import { supabase } from './supabaseClient';
import { fetchMyProfile } from './lib/adminUsers';
import LoginScreen from './components/LoginScreen';
import AdminPanel from './components/AdminPanel';
import BrandLogo from './components/BrandLogo';

// ============================================================================
// UTILITÁRIOS DE MÚSICA & TRANSPOSIÇÃO (CHORDPRO)
// ============================================================================

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const FLAT_TO_SHARP = {
  'Db': 'C#',
  'Eb': 'D#',
  'Gb': 'F#',
  'Ab': 'G#',
  'Bb': 'A#'
};

/**
 * Transpõe um único acorde em N semitons.
 * Suporta baixos invertidos (ex: D/F#, C/G) e extensões (m7, maj9, sus4, etc.).
 */
function transposeChord(chord, semitones) {
  if (!chord || semitones === 0) return chord;

  const transposeRoot = (root) => {
    const normalized = FLAT_TO_SHARP[root] || root;
    const idx = NOTES_SHARP.indexOf(normalized);
    if (idx === -1) return root;
    const newIdx = (idx + semitones + 120) % 12;
    return NOTES_SHARP[newIdx];
  };

  // Divide acorde e baixo se houver "/"
  const parts = chord.split('/');
  const mainPart = parts[0];
  const bassPart = parts[1];

  const mainMatch = mainPart.match(/^([A-G][#b]?)(.*)$/);
  if (!mainMatch) return chord;

  const newMain = transposeRoot(mainMatch[1]) + mainMatch[2];
  if (bassPart) {
    const bassMatch = bassPart.match(/^([A-G][#b]?)(.*)$/);
    if (bassMatch) {
      return `${newMain}/${transposeRoot(bassMatch[1])}${bassMatch[2]}`;
    }
  }
  return newMain;
}

/**
 * Verifica se o texto da música contém alguma cifra no formato [Acorde]
 * ignorando tags estruturais como [Intro], [Refrão], etc.
 */
const SECTION_TAGS = [
  'intro', 'verso', 'verso 1', 'verso 2', 'verso 3', 'pré-refrão', 'pre-refrao',
  'refrão', 'refrao', 'ponte', 'solo', 'outro', 'final', 'interlúdio', 'interludio', 'instrumental'
];

function isSectionTag(tag) {
  const lower = tag.trim().toLowerCase();
  if (SECTION_TAGS.some(t => lower === t || lower.startsWith(t + ' '))) return true;
  // Também considera tags estruturais se começarem com palavra de seção com ":"
  if (/^(intro|verso|pré-refrão|pre-refrao|refrão|refrao|ponte|solo|outro|final)/i.test(lower)) return true;
  return false;
}

function hasChords(content) {
  if (!content) return false;
  const matches = content.match(/\[([^\]]+)\]/g);
  if (!matches) return false;
  return matches.some(m => {
    const inner = m.slice(1, -1);
    return !isSectionTag(inner) && /^[A-G][#b]?/.test(inner.trim());
  });
}

/**
 * Faz o parse de uma linha em formato ChordPro retornando pares { chord, lyric }.
 */
function parseChordProLine(line) {
  const tokens = [];
  const regex = /\[([^\]]+)\]/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      const textBefore = line.slice(lastIndex, match.index);
      if (tokens.length > 0 && tokens[tokens.length - 1].lyric === '') {
        tokens[tokens.length - 1].lyric = textBefore;
      } else {
        tokens.push({ chord: '', lyric: textBefore });
      }
    }
    const tag = match[1];
    tokens.push({ chord: tag, lyric: '' });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    const remaining = line.slice(lastIndex);
    if (tokens.length > 0 && tokens[tokens.length - 1].lyric === '') {
      tokens[tokens.length - 1].lyric = remaining;
    } else {
      tokens.push({ chord: '', lyric: remaining });
    }
  }

  if (tokens.length === 0) {
    tokens.push({ chord: '', lyric: '' });
  }

  return tokens;
}

// ============================================================================
// DADOS INICIAIS DE DEMONSTRAÇÃO
// ============================================================================

const INITIAL_ALBUMS = [
  {
    id: 'alb-1',
    title: 'A Teoria do Coração Partido',
    year: '2026',
    description: 'EP autoral com atmosfera indie rock / emo melancólico, guitarras abertas e letras introspectivas.',
    gradient: 'from-red-600 via-red-700 to-rose-900',
    accent: 'red'
  },
  {
    id: 'alb-2',
    title: 'Rascunhos 2026',
    year: '2026',
    description: 'Ideias gravadas no celular, riffs de violão e letras vindas direto do Evernote para retrabalhar no estúdio.',
    gradient: 'from-indigo-600 via-purple-600 to-fuchsia-700',
    accent: 'indigo'
  }
];

const INITIAL_SONGS = [
  {
    id: 'song-1',
    title: 'Luzes da Madrugada',
    albumId: 'alb-1',
    key: 'Em',
    bpm: 118,
    capo: 0,
    status: 'Finalizada',
    updatedAt: '2026-12-28T21:30:00Z',
    notes: 'Intro com guitarra limpa e delay em colcheia pontuada. Bateria entra forte no segundo verso.\nProgressão principal: Em - C - G - D',
    content: `[Intro]
[Em]   [C]   [G]   [D]

[Verso 1]
[Em]Hoje eu acordei com o som da [C]chuva no portão
[G]Restos de conversa ainda [D]ecoa no salão
[Em]Guardei os seus bilhetes dentro [C]do meu violão
[G]Cada acorde torto lembra a [D]nossa direção

[Pré-Refrão]
[Am7]E o tempo não espera quem [C]ficou pra trás
[Em]Mas a madrugada ainda me [D]traz paz

[Refrão]
[C]Deixa as luzes da [G]cidade apagarem por [D]nós
[Em]Mesmo longe eu ainda [C]escuto a sua [G]voz
[C]Se o inverno chegar [G]cedo demais
[D]Eu acendo um acorde pra não olhar pra trás

[Verso 2]
[Em]As ruas tão vazias mas o [C]peito tá tão cheio
[G]Eu fiz dessa canção o meu [D]último receio
[Em]Não quero promessas feitas [C]em papel molhado
[G]Só quero o silêncio de estar [D]do seu lado`
  },
  {
    id: 'song-2',
    title: 'Cicatriz de Neon',
    albumId: 'alb-1',
    key: 'G',
    bpm: 132,
    capo: 2,
    status: 'Em Arranjo',
    updatedAt: '2026-12-26T18:15:00Z',
    notes: 'Usar capo na casa 2. Refrão com drive leve na guitarra base e oitavas no solo.',
    content: `[Intro]
[G]   [D/F#]   [Em7]   [C9]

[Verso 1]
[G]Olhando o teto branco às [D/F#]três da manhã
[Em7]O celular acende mas não [C9]é você quem tá
[G]A gente fez do caos a [D/F#]nossa religião
[Em7]Quebrando os espelhos na [C9]escuridão

[Refrão]
[C9]É uma cicatriz de [G]neon no meu peito
[D/F#]Brilha mais forte quando [Em7]não tem jeito
[C9]Corre na veia como [G]som de amplificador
[D]Transformando a falta em [Em7]puro calor

[Ponte]
[Am7]Se eu voltar atrás, você vai [C9]ficar?
[G]Ou é só fumaça pronta pra [D]evaporar?`
  },
  {
    id: 'song-3',
    title: 'Café Frio na Mesa',
    albumId: 'alb-2',
    key: 'C',
    bpm: 94,
    capo: 0,
    status: 'Rascunho',
    updatedAt: '2026-12-24T14:00:00Z',
    notes: 'Voz e violão apenas. Pensar em adicionar violoncelo ou pad ambiente na ponte.',
    content: `[Verso 1]
[C]Deixei o café esfriar de [Am7]novo na janela
[F]Olhando os carros passarem na [G]avenida amarela
[C]Tantas palavras que eu [Am7]escrevi no bloco de notas
[F]Metade delas perdidas em [G]páginas soltas

[Refrão]
[F]Mas toda letra que eu [C]canto é real
[G]Mesmo quando o dia acaba [Am7]mal
[F]Entre um acorde menor e um [C]suspiro no ar
[G]Eu ainda encontro um jeito de [C]continuar`
  },
  {
    id: 'song-4',
    title: 'Sem Sinal na Estrada',
    albumId: 'alb-2',
    key: 'A',
    bpm: 110,
    capo: 0,
    status: 'Ideia',
    updatedAt: '2026-12-20T09:40:00Z',
    notes: 'Apenas a letra salva do Evernote. Definir acordes no próximo ensaio.',
    content: `[Verso 1]
Sem sinal na estrada e o tanque na reserva
A lua lá fora parece me observar
Deixei o mapa antigo no banco de trás
Agora só o vento sabe onde vai dar

[Refrão]
Não me ligue agora que eu tô longe da cidade
Só quero o som do rádio e um pouco de verdade
Se o amanhã demora a clarear
Eu acelero forte só pra não parar`
  }
];

const GRADIENT_PRESETS = [
  { name: 'Vermelho CDA', value: 'from-red-600 via-red-700 to-rose-900' },
  { name: 'Índigo Neon', value: 'from-indigo-600 via-purple-600 to-fuchsia-700' },
  { name: 'Esmeralda Noturno', value: 'from-emerald-600 via-teal-600 to-cyan-700' },
  { name: 'Carmesim Rock', value: 'from-rose-600 via-red-700 to-slate-900' },
  { name: 'Azul Meia-Noite', value: 'from-sky-600 via-blue-700 to-indigo-900' },
  { name: 'Grafite Minimal', value: 'from-zinc-600 via-zinc-700 to-zinc-900' }
];

const STATUS_STYLES = {
  'Ideia': 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  'Rascunho': 'bg-red-600/15 text-red-300 border-red-600/30',
  'Em Arranjo': 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  'Finalizada': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
};

// ============================================================================
// COMPONENTES DE APOIO
// ============================================================================

/**
 * Renderiza uma letra formatada em ChordPro com cifras posicionadas acima das sílabas.
 */
function ChordProRenderer({ content, transpose = 0, showChords = true, fontSize = 16 }) {
  if (!content) {
    return (
      <div className="text-zinc-500 italic py-8 text-center">
        Nenhuma letra ou cifra adicionada ainda.
      </div>
    );
  }

  const lines = content.split('\n');

  return (
    <div
      className="font-mono leading-relaxed select-text space-y-1.5"
      style={{ fontSize: `${fontSize}px` }}
    >
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();

        // Linha vazia
        if (!trimmed) {
          return <div key={lineIdx} className="h-5" />;
        }

        // Tag de seção isolada ex: [Refrão] ou [Intro]
        const sectionOnlyMatch = trimmed.match(/^\[([^\]]+)\]$/);
        if (sectionOnlyMatch && isSectionTag(sectionOnlyMatch[1])) {
          return (
            <div key={lineIdx} className="pt-5 pb-1">
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-red-600/15 border border-red-600/30 text-red-400 font-sans text-xs font-bold uppercase tracking-wider">
                {sectionOnlyMatch[1]}
              </span>
            </div>
          );
        }

        // Linha de acordes + letra
        const tokens = parseChordProLine(line);
        const lineHasChord = tokens.some(t => t.chord && !isSectionTag(t.chord));

        return (
          <div key={lineIdx} className="flex flex-wrap items-end">
            {tokens.map((token, tokIdx) => {
              const isTag = token.chord && isSectionTag(token.chord);
              const displayedChord =
                token.chord && !isTag ? transposeChord(token.chord, transpose) : '';

              return (
                <div key={tokIdx} className="inline-flex flex-col justify-end">
                  {showChords && lineHasChord && (
                    <span
                      className={`inline-block w-fit font-bold leading-none mb-1.5 mr-1.5 px-1.5 py-0.5 rounded-md border transition-all ${displayedChord
                        ? 'opacity-100 bg-red-600/15 border-red-400/35 text-red-300 shadow-[0_0_10px_rgba(239,68,68,0.22)]'
                        : 'opacity-0 border-transparent'
                        }`}
                      style={{ fontSize: `${Math.max(11, fontSize - 3)}px` }}
                    >
                      {displayedChord || '\u00A0'}
                    </span>
                  )}
                  <span className="text-zinc-100 whitespace-pre">
                    {token.lyric || (token.chord && showChords ? ' ' : '')}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL (APP)
// ============================================================================

export default function App() {
  // Autenticação e perfil (Supabase)
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileMissingTable, setProfileMissingTable] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProfileForSession = async (nextSession) => {
      if (!nextSession?.user) {
        if (active) {
          setProfile(null);
          setProfileMissingTable(false);
          setAuthLoading(false);
        }
        return;
      }

      const { profile: loadedProfile, isTableMissing } = await fetchMyProfile(
        nextSession.user.id
      );
      if (!active) return;
      setProfile(loadedProfile);
      setProfileMissingTable(isTableMissing);
      setAuthLoading(false);
    };

    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (!active) return;
      setSession(initialSession);
      loadProfileForSession(initialSession);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession?.user) {
        setAuthLoading(true);
        // Evita deadlock chamando consultas async fora do callback síncrono
        setTimeout(() => {
          loadProfileForSession(nextSession);
        }, 0);
      } else {
        setProfile(null);
        setProfileMissingTable(false);
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isAdmin = Boolean(profile?.role === 'admin' && profile?.is_active !== false);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setActiveTab('library');
    setSelectedSongId(null);
    setSelectedAlbumId(null);
  };

  // Persistência em LocalStorage
  const [albums, setAlbums] = useState(() => {
    try {
      const saved = localStorage.getItem('acordevault_albums');
      return saved ? JSON.parse(saved) : INITIAL_ALBUMS;
    } catch {
      return INITIAL_ALBUMS;
    }
  });

  const [songs, setSongs] = useState(() => {
    try {
      const saved = localStorage.getItem('acordevault_songs');
      return saved ? JSON.parse(saved) : INITIAL_SONGS;
    } catch {
      return INITIAL_SONGS;
    }
  });

  useEffect(() => {
    localStorage.setItem('acordevault_albums', JSON.stringify(albums));
  }, [albums]);

  useEffect(() => {
    localStorage.setItem('acordevault_songs', JSON.stringify(songs));
  }, [songs]);

  // Navegação e UI State
  const [activeTab, setActiveTab] = useState('library'); // 'library' | 'albums' | 'viewer' | 'editor' | 'import'
  const [selectedSongId, setSelectedSongId] = useState(null);
  const [selectedAlbumId, setSelectedAlbumId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todas');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [toast, setToast] = useState(null);

  // Modal de Álbum
  const [showAlbumModal, setShowAlbumModal] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState(null);
  const [albumForm, setAlbumForm] = useState({
    title: '',
    year: new Date().getFullYear().toString(),
    description: '',
    gradient: GRADIENT_PRESETS[0].value
  });

  // Estado do Visualizador (Modo Estúdio / Ensaio)
  const [transpose, setTranspose] = useState(0);
  const [showChords, setShowChords] = useState(true);
  const [fontSize, setFontSize] = useState(16);
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(2);
  const [copiedId, setCopiedId] = useState(null);
  const viewerContainerRef = useRef(null);

  // Estado do Editor
  const [editorForm, setEditorForm] = useState({
    id: null,
    title: '',
    albumId: '',
    key: 'C',
    bpm: 120,
    capo: 0,
    status: 'Rascunho',
    notes: '',
    content: ''
  });
  const textareaRef = useRef(null);

  // Estado de Importação do Evernote / JSON
  const [evernoteText, setEvernoteText] = useState('');
  const [evernoteTitle, setEvernoteTitle] = useState('');

  // Helpers de Notificação (substitui alert)
  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // Auto-scroll effect
  useEffect(() => {
    if (!isAutoScrolling || activeTab !== 'viewer') return;
    const interval = setInterval(() => {
      window.scrollBy({ top: scrollSpeed, behavior: 'auto' });
    }, 50);
    return () => clearInterval(interval);
  }, [isAutoScrolling, scrollSpeed, activeTab]);

  // Para o auto-scroll se sair da aba viewer
  useEffect(() => {
    if (activeTab !== 'viewer') {
      setIsAutoScrolling(false);
    }
  }, [activeTab]);

  // Injeção de fontes Google (Syne, Outfit, Space Grotesk, Montserrat, JetBrains Mono) + estilos customizados
  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Montserrat:wght@400;500;600;700&family=Outfit:wght@600;700;800&family=Space+Grotesk:wght@600;700&family=Syne:wght@700;800&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);

    const style = document.createElement('style');
    style.innerHTML = `
      @keyframes floatOrb {
        0%, 100% { transform: translate(0px, 0px) scale(1); }
        33% { transform: translate(30px, -25px) scale(1.06); }
        66% { transform: translate(-20px, 20px) scale(0.95); }
      }
      @keyframes eqPulse {
        0%, 100% { height: 22%; }
        50% { height: 100%; }
      }
      .animate-orb-slow { animation: floatOrb 18s ease-in-out infinite; }
      .animate-orb-reverse { animation: floatOrb 22s ease-in-out infinite reverse; }
      .eq-bar { animation: eqPulse 1.1s ease-in-out infinite; }
      .noise-overlay {
        background-image: radial-gradient(rgba(255,255,255,0.035) 1px, transparent 0);
        background-size: 24px 24px;
      }
      ::-webkit-scrollbar { width: 8px; height: 8px; }
      ::-webkit-scrollbar-track { background: #07070c; }
      ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.14); border-radius: 999px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(239,68,68,0.45); }
    `;
    document.head.appendChild(style);

    return () => {
      if (document.head.contains(link)) document.head.removeChild(link);
      if (document.head.contains(style)) document.head.removeChild(style);
    };
  }, []);

  // Estatísticas rápidas
  const stats = useMemo(() => {
    const totalSongs = songs.length;
    const totalAlbums = albums.length;
    const withChords = songs.filter(s => hasChords(s.content)).length;
    const latest = songs.length > 0
      ? new Date(Math.max(...songs.map(s => new Date(s.updatedAt).getTime()))).toLocaleDateString('pt-BR')
      : '—';
    return { totalSongs, totalAlbums, withChords, latest };
  }, [songs, albums]);

  // Filtragem de músicas na Biblioteca
  const filteredSongs = useMemo(() => {
    return songs
      .filter(song => {
        const album = albums.find(a => a.id === song.albumId);
        const query = searchQuery.toLowerCase();
        const matchesQuery =
          !query ||
          song.title.toLowerCase().includes(query) ||
          song.content.toLowerCase().includes(query) ||
          (album && album.title.toLowerCase().includes(query));

        let matchesStatus = true;
        if (statusFilter === 'Rascunhos') matchesStatus = song.status === 'Rascunho' || song.status === 'Ideia';
        else if (statusFilter === 'Prontas') matchesStatus = song.status === 'Finalizada';
        else if (statusFilter === 'Com Cifra') matchesStatus = hasChords(song.content);

        return matchesQuery && matchesStatus;
      })
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }, [songs, albums, searchQuery, statusFilter]);

  const currentSong = useMemo(() => songs.find(s => s.id === selectedSongId), [songs, selectedSongId]);
  const currentAlbum = useMemo(() => albums.find(a => a.id === selectedAlbumId), [albums, selectedAlbumId]);

  // ============================================================================
  // AÇÕES DE MÚSICAS
  // ============================================================================

  const openViewer = (songId) => {
    setSelectedSongId(songId);
    setTranspose(0);
    setIsAutoScrolling(false);
    setActiveTab('viewer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openNewSongEditor = (preselectedAlbumId = '') => {
    setEditorForm({
      id: null,
      title: '',
      albumId: preselectedAlbumId || (albums[0]?.id || ''),
      key: 'C',
      bpm: 120,
      capo: 0,
      status: 'Rascunho',
      notes: '',
      content: '[Intro]\n[C]   [G]   [Am]   [F]\n\n[Verso 1]\n[C]Escreva sua letra aqui com [G]acordes entre colchetes\n'
    });
    setActiveTab('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditSongEditor = (song) => {
    setEditorForm({ ...song });
    setActiveTab('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveSong = () => {
    if (!editorForm.title.trim()) {
      notify('Digite um título para a música.', 'error');
      return;
    }

    const now = new Date().toISOString();
    if (editorForm.id) {
      setSongs(prev =>
        prev.map(s => (s.id === editorForm.id ? { ...editorForm, updatedAt: now } : s))
      );
      setSelectedSongId(editorForm.id);
      notify('Música atualizada com sucesso!');
    } else {
      const newId = 'song-' + Date.now();
      const newSong = { ...editorForm, id: newId, updatedAt: now };
      setSongs(prev => [newSong, ...prev]);
      setSelectedSongId(newId);
      notify('Nova música criada no catálogo!');
    }
    setActiveTab('viewer');
  };

  const deleteSong = (songId) => {
    setSongs(prev => prev.filter(s => s.id !== songId));
    if (selectedSongId === songId) {
      setSelectedSongId(null);
      setActiveTab('library');
    }
    notify('Música removida.', 'info');
  };

  const insertBlockInEditor = (tag) => {
    const textarea = textareaRef.current;
    const insertText = `\n[${tag}]\n`;
    if (!textarea) {
      setEditorForm(prev => ({ ...prev, content: prev.content + insertText }));
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = editorForm.content;
    const nextText = text.slice(0, start) + insertText + text.slice(end);
    setEditorForm(prev => ({ ...prev, content: nextText }));
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + insertText.length, start + insertText.length);
    }, 0);
  };

  const copySongText = (song) => {
    const text = `${song.title} (Tom: ${transposeChord(song.key, transpose)} | BPM: ${song.bpm})\n${'='.repeat(40)}\n\n${song.content}`;
    navigator.clipboard.writeText(text);
    setCopiedId(song.id);
    notify('Letra e cifras copiadas para a área de transferência!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ============================================================================
  // AÇÕES DE ÁLBUNS
  // ============================================================================

  const openCreateAlbumModal = () => {
    setEditingAlbum(null);
    setAlbumForm({
      title: '',
      year: new Date().getFullYear().toString(),
      description: '',
      gradient: GRADIENT_PRESETS[Math.floor(Math.random() * GRADIENT_PRESETS.length)].value
    });
    setShowAlbumModal(true);
  };

  const openEditAlbumModal = (album) => {
    setEditingAlbum(album);
    setAlbumForm({
      title: album.title,
      year: album.year,
      description: album.description,
      gradient: album.gradient
    });
    setShowAlbumModal(true);
  };

  const saveAlbum = () => {
    if (!albumForm.title.trim()) {
      notify('Digite um nome para o álbum.', 'error');
      return;
    }
    if (editingAlbum) {
      setAlbums(prev =>
        prev.map(a => (a.id === editingAlbum.id ? { ...a, ...albumForm } : a))
      );
      notify('Álbum atualizado!');
    } else {
      const newAlbum = {
        id: 'alb-' + Date.now(),
        ...albumForm
      };
      setAlbums(prev => [...prev, newAlbum]);
      notify('Novo álbum criado!');
    }
    setShowAlbumModal(false);
  };

  const deleteAlbum = (albumId) => {
    setAlbums(prev => prev.filter(a => a.id !== albumId));
    setSongs(prev => prev.map(s => (s.albumId === albumId ? { ...s, albumId: '' } : s)));
    if (selectedAlbumId === albumId) setSelectedAlbumId(null);
    notify('Álbum excluído. As músicas foram mantidas sem álbum.', 'info');
  };

  // ============================================================================
  // IMPORTAR / EXPORTAR (EVERNOTE & JSON)
  // ============================================================================

  const handleImportEvernote = () => {
    if (!evernoteText.trim()) {
      notify('Cole o texto da sua música do Evernote primeiro.', 'error');
      return;
    }
    const lines = evernoteText.trim().split('\n');
    const inferredTitle = evernoteTitle.trim() || lines[0].slice(0, 50) || 'Nova Música Importada';
    const content = evernoteTitle.trim() ? evernoteText.trim() : lines.slice(1).join('\n').trim() || evernoteText.trim();

    const newId = 'song-' + Date.now();
    const newSong = {
      id: newId,
      title: inferredTitle,
      albumId: albums[0]?.id || '',
      key: 'C',
      bpm: 110,
      capo: 0,
      status: 'Rascunho',
      updatedAt: new Date().toISOString(),
      notes: 'Importada diretamente do Evernote.',
      content
    };
    setSongs(prev => [newSong, ...prev]);
    setEvernoteText('');
    setEvernoteTitle('');
    setSelectedSongId(newId);
    setActiveTab('editor');
    setEditorForm(newSong);
    notify('Música importada! Agora você pode adicionar cifras e ajustar a estrutura.');
  };

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'QG da CDA',
      albums,
      songs
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qg-da-cda-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON baixado com sucesso!');
  };

  const handleImportJSON = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (Array.isArray(parsed.songs) && Array.isArray(parsed.albums)) {
          setAlbums(parsed.albums);
          setSongs(parsed.songs);
          notify(`Backup restaurado: ${parsed.songs.length} músicas e ${parsed.albums.length} álbuns.`);
        } else {
          notify('Arquivo JSON inválido para o QG da CDA.', 'error');
        }
      } catch {
        notify('Erro ao ler o arquivo JSON.', 'error');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  // Garante que usuários não-admin não fiquem presos na aba admin
  useEffect(() => {
    if (activeTab === 'admin' && !isAdmin) {
      setActiveTab('library');
    }
  }, [activeTab, isAdmin]);

  // ============================================================================
  // RENDERIZAÇÃO
  // ============================================================================

  const navItems = useMemo(() => {
    const base = [
      { id: 'library', label: 'Biblioteca', icon: Music },
      { id: 'albums', label: 'Álbuns', icon: Disc3 },
      { id: 'editor', label: 'Editor', icon: Edit3 },
      { id: 'import', label: 'Evernote / Backup', icon: Download }
    ];
    if (isAdmin) {
      base.push({ id: 'admin', label: 'Usuários', icon: Users });
    }
    return base;
  }, [isAdmin]);

  if (authLoading) {
    return (
      <div
        className="w-full min-h-screen bg-[#07070b] text-zinc-300 flex flex-col items-center justify-center gap-3"
        style={{ fontFamily: "'Montserrat', sans-serif" }}
      >
        <Loader2 className="w-7 h-7 text-red-400 animate-spin" />
        <p className="text-xs uppercase tracking-[0.2em] text-zinc-500 font-semibold">
          Carregando QG da CDA...
        </p>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  if (profile && profile.is_active === false) {
    return (
      <div
        className="w-full min-h-screen bg-[#07070b] text-zinc-100 flex items-center justify-center p-4"
        style={{ fontFamily: "'Montserrat', sans-serif" }}
      >
        <div className="w-full max-w-md rounded-3xl bg-white/[0.04] border border-rose-500/30 backdrop-blur-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
          </div>
          <h2 className="text-xl font-extrabold text-white">Acesso desativado</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Sua conta ({session.user.email}) está temporariamente bloqueada. Entre em contato com o
            administrador para reativar seu acesso.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sair da conta
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative isolate w-full min-h-screen bg-[#07070b] text-zinc-100 flex flex-col lg:flex-row selection:bg-red-600/35 selection:text-red-100"
      style={{ fontFamily: "'Montserrat', sans-serif" }}
    >
      {/* Decoração de fundo ambiente (Stage Glow + Orbs animados + Texture) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="noise-overlay absolute inset-0 opacity-60" />
        <div className="animate-orb-slow absolute -top-44 -left-32 w-[34rem] h-[34rem] bg-red-700/15 rounded-full blur-[130px]" />
        <div className="animate-orb-reverse absolute top-1/4 -right-36 w-[36rem] h-[36rem] bg-violet-600/15 rounded-full blur-[150px]" />
        <div className="animate-orb-slow absolute -bottom-32 left-1/3 w-[30rem] h-[30rem] bg-rose-700/12 rounded-full blur-[135px]" />
        <div className="animate-orb-reverse absolute bottom-1/4 left-12 w-72 h-72 bg-indigo-600/12 rounded-full blur-[120px]" />
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce-in">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl text-sm font-medium ${toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : 'bg-zinc-900/95 border-red-600/40 text-red-100'
              }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            ) : (
              <Check className="w-4 h-4 text-red-400" />
            )}
            {toast.message}
          </div>
        </div>
      )}

      {/* SIDEBAR DESKTOP */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-white/10 bg-[#09090f]/80 backdrop-blur-2xl z-30 shadow-[4px_0_40px_rgba(0,0,0,0.45)]">
        {/* Logo */}
        <div className="p-6 border-b border-white/5 flex items-center gap-3">
          <BrandLogo size="md" />
          <div>
            <h1
              className="text-lg font-extrabold tracking-tight text-white leading-none"
              style={{ fontFamily: "'Syne', 'Alphakind', 'Outfit', sans-serif" }}
            >
              QG da <span className="bg-gradient-to-r from-red-400 via-red-500 to-rose-400 bg-clip-text text-transparent">CDA</span>
            </h1>
            <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500 mt-1 font-semibold">Studio & Letras</p>
          </div>
        </div>

        {/* Botões Rápidos */}
        <div className="p-4 space-y-2">
          <button
            onClick={() => openNewSongEditor()}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-500 via-red-600 to-rose-700 hover:brightness-110 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(239,68,68,0.28)] transition-all hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Nova Música
          </button>
          <button
            onClick={openCreateAlbumModal}
            className="w-full py-2 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-red-400/35 text-zinc-200 font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-red-400" />
            Novo Álbum
          </button>
        </div>

        {/* Navegação */}
        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id || (activeTab === 'viewer' && item.id === 'library');
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'albums') setSelectedAlbumId(null);
                  setActiveTab(item.id);
                }}
                className={`group w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-medium transition-all cursor-pointer ${active
                  ? 'bg-gradient-to-r from-red-600/20 to-rose-500/10 text-red-200 border border-red-400/35 shadow-[0_0_20px_rgba(239,68,68,0.14)]'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] border border-transparent'
                  }`}
              >
                <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${active ? 'text-red-300' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Mini lista de álbuns */}
        <div className="p-4 border-t border-white/5">
          <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-2.5 px-1">
            Seus Álbuns
          </p>
          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
            {albums.map(album => (
              <button
                key={album.id}
                onClick={() => {
                  setSelectedAlbumId(album.id);
                  setActiveTab('albums');
                }}
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/5 text-left transition-colors cursor-pointer"
              >
                <div className={`w-3 h-3 rounded-sm bg-gradient-to-br ${album.gradient} shrink-0`} />
                <span className="text-xs text-zinc-300 truncate">{album.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Conta logada + Logout */}
        <div className="p-4 border-t border-white/5 space-y-2.5">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-600/25 to-rose-500/25 border border-red-400/35 flex items-center justify-center text-xs font-bold text-red-200 shrink-0">
              {(profile?.full_name || session.user.email || '?').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {profile?.full_name || session.user.email.split('@')[0]}
              </p>
              <p className="text-[10px] text-zinc-500 truncate flex items-center gap-1">
                {isAdmin && <Shield className="w-2.5 h-2.5 text-red-400 shrink-0" />}
                {isAdmin ? 'Administrador' : session.user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-xs font-semibold text-zinc-300 hover:text-rose-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </aside>

      {/* HEADER MOBILE / TABLET */}
      <header className="lg:hidden sticky top-0 z-30 bg-zinc-950/85 backdrop-blur-xl border-b border-white/10 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <h1
              className="text-base font-extrabold text-white"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              QG da <span className="text-red-500">CDA</span>
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openNewSongEditor()}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold text-xs flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sair da conta"
              title="Sair"
              className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-300 hover:text-rose-300"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        <nav className="flex items-center gap-1 mt-3 overflow-x-auto pb-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'albums') setSelectedAlbumId(null);
                  setActiveTab(item.id);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${active
                  ? 'bg-red-600/20 text-red-300 border border-red-600/30'
                  : 'text-zinc-400 bg-white/5'
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="relative z-10 flex-1 w-full min-w-0 lg:pl-64 min-h-screen">
        <div className="w-full p-4 sm:p-6 lg:p-8">
          {profileMissingTable && (
            <div className="mb-6 p-4 rounded-2xl bg-red-600/10 border border-red-400/35 flex items-start gap-3 text-xs text-red-100">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong className="text-red-300">Configuração inicial pendente no Supabase:</strong>{' '}
                a tabela <code className="text-red-200">public.profiles</code> ainda não foi criada.
                Execute <code className="text-red-200">supabase/schema.sql</code> no SQL Editor do
                Supabase e defina seu usuário como <code className="text-red-200">admin</code> para
                habilitar o painel de gerenciamento de usuários.
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* ABA 1: DASHBOARD / BIBLIOTECA                                  */}
          {/* ============================================================== */}
          {activeTab === 'library' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2
                    className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    Sua Biblioteca Musical
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    Todas as suas letras, cifras e ideias organizadas fora do Evernote.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={openCreateAlbumModal}
                    className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-red-400" />
                    + Álbum
                  </button>
                  <button
                    onClick={() => openNewSongEditor()}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-red-600/20 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Nova Música
                  </button>
                </div>
              </div>

              {/* Estatísticas Rápidas */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[
                  { label: 'Total de Músicas', value: stats.totalSongs, icon: Music, color: 'text-red-400' },
                  { label: 'Álbuns / Projetos', value: stats.totalAlbums, icon: Disc3, color: 'text-indigo-400' },
                  { label: 'Com Cifras', value: stats.withChords, icon: Guitar, color: 'text-emerald-400' },
                  { label: 'Última Edição', value: stats.latest, icon: Clock, color: 'text-rose-400' }
                ].map((stat, idx) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-zinc-400">{stat.label}</span>
                        <Icon className={`w-4 h-4 ${stat.color}`} />
                      </div>
                      <p
                        className="text-xl sm:text-2xl font-extrabold text-white"
                        style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                      >
                        {stat.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Barra de Busca + Filtros */}
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Buscar por título, trecho de letra ou álbum..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus:border-red-600/50 focus:outline-none text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {['Todas', 'Rascunhos', 'Prontas', 'Com Cifra'].map(filter => (
                    <button
                      key={filter}
                      onClick={() => setStatusFilter(filter)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${statusFilter === filter
                        ? 'bg-red-600/20 text-red-300 border border-red-600/40'
                        : 'bg-white/[0.03] text-zinc-400 border border-white/10 hover:text-zinc-200'
                        }`}
                    >
                      {filter}
                    </button>
                  ))}

                  <div className="flex items-center bg-white/[0.03] border border-white/10 rounded-lg p-0.5 ml-1">
                    <button
                      onClick={() => setViewMode('grid')}
                      className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'grid' ? 'bg-red-600/20 text-red-400' : 'text-zinc-500'
                        }`}
                      title="Visualização em Grade"
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setViewMode('list')}
                      className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'list' ? 'bg-red-600/20 text-red-400' : 'text-zinc-500'
                        }`}
                      title="Visualização em Lista"
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Lista / Grade de Músicas */}
              {filteredSongs.length === 0 ? (
                <div className="text-center py-16 rounded-2xl border border-dashed border-white/10 bg-white/[0.01]">
                  <Music className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                  <p className="text-zinc-400 font-medium">Nenhuma música encontrada.</p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('Todas');
                    }}
                    className="mt-3 text-xs text-red-400 hover:underline cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredSongs.map(song => {
                    const album = albums.find(a => a.id === song.albumId);
                    const previewLines = song.content
                      .replace(/\[([^\]]+)\]/g, '')
                      .split('\n')
                      .map(l => l.trim())
                      .filter(Boolean)
                      .slice(0, 2)
                      .join(' / ');

                    return (
                      <div
                        key={song.id}
                        onClick={() => openViewer(song.id)}
                        className="group p-5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 hover:border-red-400/45 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_38px_rgba(239,68,68,0.12)] cursor-pointer flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-3">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${STATUS_STYLES[song.status] || STATUS_STYLES['Rascunho']
                                }`}
                            >
                              {song.status}
                            </span>
                            <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
                              <span className="px-1.5 py-0.5 rounded bg-white/5 text-red-300 font-semibold">
                                {song.key}
                              </span>
                              <span>{song.bpm} bpm</span>
                            </div>
                          </div>

                          <h3
                            className="text-lg font-bold text-white group-hover:text-red-300 transition-colors leading-snug"
                            style={{ fontFamily: "'Outfit', 'Space Grotesk', sans-serif" }}
                          >
                            {song.title}
                          </h3>

                          {album && (
                            <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
                              <span className={`w-2 h-2 rounded-full bg-gradient-to-br ${album.gradient}`} />
                              {album.title}
                            </p>
                          )}

                          <p className="text-xs text-zinc-500 mt-3 line-clamp-2 font-mono leading-relaxed">
                            {previewLines || 'Sem prévia de letra...'}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs text-zinc-500">
                          <span className="flex items-center gap-1">
                            {hasChords(song.content) ? (
                              <span className="text-emerald-400 font-medium flex items-center gap-1">
                                <Guitar className="w-3.5 h-3.5" /> Cifrada
                              </span>
                            ) : (
                              <span>Só letra</span>
                            )}
                          </span>
                          <span className="group-hover:translate-x-0.5 transition-transform text-red-400 font-semibold">
                            Abrir →
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden divide-y divide-white/5">
                  {filteredSongs.map(song => {
                    const album = albums.find(a => a.id === song.albumId);
                    return (
                      <div
                        key={song.id}
                        onClick={() => openViewer(song.id)}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 hover:bg-white/[0.05] cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-red-600/10 border border-red-600/20 flex items-center justify-center shrink-0">
                            <Music className="w-4 h-4 text-red-400" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-sm text-white truncate">{song.title}</h4>
                            <p className="text-xs text-zinc-500 truncate">
                              {album ? album.title : 'Sem álbum'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs shrink-0">
                          <span className="font-mono px-2 py-0.5 rounded bg-white/5 text-red-300 font-bold">
                            {song.key}
                          </span>
                          <span className="font-mono text-zinc-400">{song.bpm} bpm</span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${STATUS_STYLES[song.status] || STATUS_STYLES['Rascunho']
                              }`}
                          >
                            {song.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* ABA 2: ÁLBUNS / PROJETOS                                       */}
          {/* ============================================================== */}
          {activeTab === 'albums' && (
            <div className="space-y-6">
              {!selectedAlbumId ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <h2
                        className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                        style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                      >
                        Álbuns & Projetos
                      </h2>
                      <p className="text-sm text-zinc-400 mt-1">
                        Organize suas faixas em EPs, discos ou pastas temáticas.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {albums.map(album => {
                      const trackCount = songs.filter(s => s.albumId === album.id).length;
                      return (
                        <div
                          key={album.id}
                          onClick={() => setSelectedAlbumId(album.id)}
                          className="group rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 hover:border-red-400/45 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_42px_rgba(0,0,0,0.5)] cursor-pointer"
                        >
                          {/* Capa estilo vinil com disco girando no hover */}
                          <div className={`h-40 bg-gradient-to-br ${album.gradient} p-5 flex flex-col justify-between relative overflow-hidden`}>
                            {/* Vinil saindo no hover */}
                            <div className="absolute -right-12 top-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-zinc-950 border-[6px] border-zinc-900 shadow-2xl flex items-center justify-center transition-all duration-500 group-hover:-right-5 group-hover:rotate-180">
                              <div className="w-24 h-24 rounded-full border border-white/10 flex items-center justify-center">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-500 to-rose-700 flex items-center justify-center">
                                  <div className="w-2.5 h-2.5 rounded-full bg-zinc-950" />
                                </div>
                              </div>
                            </div>
                            <span className="relative z-10 text-[11px] font-bold uppercase tracking-widest bg-black/35 backdrop-blur-md px-2.5 py-1 rounded-full text-white/95 border border-white/15 self-start">
                              {album.year}
                            </span>
                            <Disc3 className="relative z-10 w-9 h-9 text-white/90 group-hover:rotate-90 transition-transform duration-500 drop-shadow" />
                          </div>
                          <div className="p-5">
                            <h3
                              className="text-lg font-extrabold text-white group-hover:text-red-300 transition-colors"
                              style={{ fontFamily: "'Syne', 'Outfit', sans-serif" }}
                            >
                              {album.title}
                            </h3>
                            <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2">
                              {album.description || 'Sem descrição adicionada.'}
                            </p>
                            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs text-zinc-400">
                              <span className="font-semibold text-zinc-200">
                                {trackCount} {trackCount === 1 ? 'faixa' : 'faixas'}
                              </span>
                              <span className="text-red-400 font-semibold group-hover:translate-x-1 transition-transform">
                                Ver tracklist →
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* DETALHE DO ÁLBUM SELECIONADO */
                currentAlbum && (
                  <div className="space-y-6">
                    <button
                      onClick={() => setSelectedAlbumId(null)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" /> Voltar para Álbuns
                    </button>

                    <div className={`rounded-3xl bg-gradient-to-br ${currentAlbum.gradient} p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6 shadow-2xl`}>
                      <div>
                        <span className="text-xs font-bold uppercase tracking-widest text-white/80">
                          Álbum • {currentAlbum.year}
                        </span>
                        <h2
                          className="text-3xl sm:text-4xl font-extrabold text-white mt-2"
                          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                        >
                          {currentAlbum.title}
                        </h2>
                        <p className="text-sm text-white/85 mt-2 max-w-2xl">
                          {currentAlbum.description}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          onClick={() => openNewSongEditor(currentAlbum.id)}
                          className="px-4 py-2 rounded-xl bg-black/40 hover:bg-black/60 backdrop-blur-md text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" /> Adicionar Faixa
                        </button>
                        <button
                          onClick={() => openEditAlbumModal(currentAlbum)}
                          className="p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white cursor-pointer"
                          title="Editar Álbum"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteAlbum(currentAlbum.id)}
                          className="p-2 rounded-xl bg-black/30 hover:bg-rose-600/80 text-white cursor-pointer"
                          title="Excluir Álbum"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Tracklist */}
                    <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
                      <div className="px-5 py-3 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                        <span>Tracklist</span>
                        <span>{songs.filter(s => s.albumId === currentAlbum.id).length} faixas</span>
                      </div>
                      <div className="divide-y divide-white/5">
                        {songs.filter(s => s.albumId === currentAlbum.id).length === 0 ? (
                          <div className="p-8 text-center text-sm text-zinc-500">
                            Nenhuma música neste álbum ainda. Clique em "Adicionar Faixa".
                          </div>
                        ) : (
                          songs
                            .filter(s => s.albumId === currentAlbum.id)
                            .map((track, idx) => (
                              <div
                                key={track.id}
                                onClick={() => openViewer(track.id)}
                                className="flex items-center justify-between px-5 py-4 hover:bg-white/[0.05] cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-4">
                                  <span className="font-mono text-sm text-zinc-500 w-6">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <div>
                                    <h4 className="font-bold text-white text-sm">{track.title}</h4>
                                    <p className="text-xs text-zinc-500">{track.status}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3 text-xs font-mono">
                                  <span className="text-red-400 font-bold">{track.key}</span>
                                  <span className="text-zinc-500">{track.bpm} bpm</span>
                                </div>
                              </div>
                            ))
                        )}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* ABA 3: VISUALIZADOR DE LETRA & CIFRA (MODO ESTÚDIO / ENSAIO)   */}
          {/* ============================================================== */}
          {activeTab === 'viewer' && currentSong && (
            <div ref={viewerContainerRef} className="space-y-6 pb-24">
              {/* Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => setActiveTab('library')}
                  className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar para Biblioteca
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copySongText(currentSong)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === currentSong.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copiar
                  </button>
                  <button
                    onClick={() => openEditSongEditor(currentSong)}
                    className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Editar
                  </button>
                  <button
                    onClick={() => deleteSong(currentSong.id)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-zinc-400 hover:text-rose-400 cursor-pointer"
                    title="Excluir Música"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Cabeçalho da Música */}
              <div className="relative overflow-hidden p-6 sm:p-7 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
                {/* Equalizador decorativo sutil */}
                <div className="hidden sm:flex items-end gap-1 h-12 absolute right-7 top-7 opacity-60 pointer-events-none">
                  {[0, 0.2, 0.4, 0.15, 0.35, 0.55].map((delay, i) => (
                    <div
                      key={i}
                      className="eq-bar w-1 rounded-full bg-gradient-to-t from-red-600 via-red-500 to-rose-400"
                      style={{ animationDelay: `${delay}s` }}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${STATUS_STYLES[currentSong.status] || STATUS_STYLES['Rascunho']
                      }`}
                  >
                    {currentSong.status}
                  </span>
                  {albums.find(a => a.id === currentSong.albumId) && (
                    <span className="text-xs text-zinc-400">
                      • {albums.find(a => a.id === currentSong.albumId).title}
                    </span>
                  )}
                </div>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold bg-gradient-to-r from-white via-zinc-100 to-red-200 bg-clip-text text-transparent tracking-tight pr-16"
                  style={{ fontFamily: "'Syne', 'Alphakind', 'Outfit', sans-serif" }}
                >
                  {currentSong.title}
                </h2>
                <div className="flex flex-wrap items-center gap-4 mt-4 text-xs font-mono text-zinc-300">
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-600/10 border border-red-600/30">
                    <span className="text-zinc-400">Tom:</span>
                    <span className="text-red-400 font-bold text-sm">
                      {transposeChord(currentSong.key, transpose)}
                    </span>
                    {transpose !== 0 && (
                      <span className="text-[10px] text-zinc-400">(orig: {currentSong.key})</span>
                    )}
                  </div>
                  <div className="px-3 py-1 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-zinc-400">BPM:</span> <strong>{currentSong.bpm}</strong>
                  </div>
                  <div className="px-3 py-1 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-zinc-400">Capo:</span>{' '}
                    <strong>{currentSong.capo > 0 ? `${currentSong.capo}ª casa` : 'Sem'}</strong>
                  </div>
                </div>

                {currentSong.notes && (
                  <div className="mt-4 p-3.5 rounded-xl bg-black/30 border border-white/5 text-xs text-zinc-300 whitespace-pre-line">
                    <span className="text-red-400 font-bold uppercase tracking-wider text-[10px] block mb-1">
                      Notas de Ensaio
                    </span>
                    {currentSong.notes}
                  </div>
                )}
              </div>

              {/* Barra de Controles de Ensaio (Sticky) */}
              <div className="sticky top-2 lg:top-4 z-20 p-3 rounded-2xl bg-zinc-950/90 border border-white/15 backdrop-blur-xl shadow-2xl flex flex-wrap items-center justify-between gap-3">
                {/* Transposição */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase text-zinc-400 mr-1">Tom</span>
                  <button
                    onClick={() => setTranspose(t => t - 1)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono font-bold cursor-pointer"
                  >
                    -1
                  </button>
                  <span className="text-xs font-mono font-bold text-red-400 w-7 text-center">
                    {transpose > 0 ? `+${transpose}` : transpose}
                  </span>
                  <button
                    onClick={() => setTranspose(t => t + 1)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono font-bold cursor-pointer"
                  >
                    +1
                  </button>
                </div>

                {/* Cifras On/Off */}
                <button
                  onClick={() => setShowChords(s => !s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${showChords
                    ? 'bg-red-600/20 border-red-600/40 text-red-300'
                    : 'bg-white/5 border-white/10 text-zinc-400'
                    }`}
                >
                  {showChords ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {showChords ? 'Cifras Visíveis' : 'Cifras Ocultas'}
                </button>

                {/* Fonte */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setFontSize(f => Math.max(12, f - 2))}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold cursor-pointer"
                    title="Diminuir fonte"
                  >
                    A-
                  </button>
                  <span className="text-xs font-mono text-zinc-400 w-6 text-center">{fontSize}</span>
                  <button
                    onClick={() => setFontSize(f => Math.min(28, f + 2))}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold cursor-pointer"
                    title="Aumentar fonte"
                  >
                    A+
                  </button>
                </div>

                {/* Auto-Scroll */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsAutoScrolling(s => !s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${isAutoScrolling
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-white/10 hover:bg-white/15 text-white'
                      }`}
                  >
                    {isAutoScrolling ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isAutoScrolling ? 'Pausar Scroll' : 'Auto-Scroll'}
                  </button>
                  {isAutoScrolling && (
                    <input
                      type="range"
                      min="1"
                      max="6"
                      value={scrollSpeed}
                      onChange={e => setScrollSpeed(Number(e.target.value))}
                      className="w-16 accent-emerald-400"
                      title="Velocidade do scroll"
                    />
                  )}
                </div>
              </div>

              {/* Área da Letra & Cifra */}
              <div className="p-6 sm:p-10 rounded-3xl bg-[#0e0e14] border border-white/10 shadow-inner">
                <ChordProRenderer
                  content={currentSong.content}
                  transpose={transpose}
                  showChords={showChords}
                  fontSize={fontSize}
                />
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* ABA 4: EDITOR SPLIT VIEW                                       */}
          {/* ============================================================== */}
          {activeTab === 'editor' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    className="text-2xl font-extrabold text-white"
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    {editorForm.id ? 'Editar Música' : 'Nova Música'}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Coloque acordes entre colchetes, ex: <code className="text-red-400">[Em]Hoje eu acordei</code>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('library')}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={saveSong}
                    className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-red-600/20 cursor-pointer"
                  >
                    <Save className="w-4 h-4" /> Salvar Música
                  </button>
                </div>
              </div>

              {/* Metadados */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase text-zinc-400 block mb-1">
                    Título
                  </label>
                  <input
                    type="text"
                    value={editorForm.title}
                    onChange={e => setEditorForm(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Ex: Luzes da Madrugada"
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 focus:border-red-600/50 focus:outline-none text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-zinc-400 block mb-1">
                    Álbum
                  </label>
                  <select
                    value={editorForm.albumId}
                    onChange={e => setEditorForm(prev => ({ ...prev, albumId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/10 focus:border-red-600/50 focus:outline-none text-sm text-white"
                  >
                    <option value="">Sem álbum</option>
                    {albums.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-zinc-400 block mb-1">
                      Tom
                    </label>
                    <input
                      type="text"
                      value={editorForm.key}
                      onChange={e => setEditorForm(prev => ({ ...prev, key: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/10 focus:border-red-600/50 focus:outline-none text-sm font-mono text-red-300"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold uppercase text-zinc-400 block mb-1">
                      BPM
                    </label>
                    <input
                      type="number"
                      value={editorForm.bpm}
                      onChange={e => setEditorForm(prev => ({ ...prev, bpm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/10 focus:border-red-600/50 focus:outline-none text-sm font-mono text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-zinc-400 block mb-1">
                      Capo
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="12"
                      value={editorForm.capo}
                      onChange={e => setEditorForm(prev => ({ ...prev, capo: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 rounded-lg bg-black/40 border border-white/10 focus:border-red-600/50 focus:outline-none text-sm font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold uppercase text-zinc-400 block mb-1">
                      Status
                    </label>
                    <select
                      value={editorForm.status}
                      onChange={e => setEditorForm(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full px-2 py-2 rounded-lg bg-black/60 border border-white/10 focus:border-red-600/50 focus:outline-none text-xs text-white"
                    >
                      <option>Ideia</option>
                      <option>Rascunho</option>
                      <option>Em Arranjo</option>
                      <option>Finalizada</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Barra de Atalhos Estruturais */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-500 font-semibold mr-1">Inserir bloco:</span>
                {['Intro', 'Verso 1', 'Pré-Refrão', 'Refrão', 'Ponte', 'Solo', 'Outro'].map(block => (
                  <button
                    key={block}
                    onClick={() => insertBlockInEditor(block)}
                    className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-red-600/20 border border-white/10 hover:border-red-600/30 text-[11px] font-semibold text-zinc-300 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    + [{block}]
                  </button>
                ))}
              </div>

              {/* Split View: Editor | Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                    Editor (ChordPro)
                  </span>
                  <textarea
                    ref={textareaRef}
                    value={editorForm.content}
                    onChange={e => setEditorForm(prev => ({ ...prev, content: e.target.value }))}
                    rows={18}
                    className="w-full flex-1 p-4 rounded-2xl bg-[#0e0e14] border border-white/10 focus:border-red-600/50 focus:outline-none font-mono text-sm text-zinc-100 leading-relaxed resize-y"
                    placeholder="[Verso 1]&#10;[Em]Hoje eu acordei com o som da [C]chuva..."
                  />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-wider text-red-400 mb-2">
                    Pré-visualização em Tempo Real
                  </span>
                  <div className="flex-1 p-5 rounded-2xl bg-[#0e0e14] border border-white/10 min-h-[380px] overflow-x-auto">
                    <ChordProRenderer content={editorForm.content} showChords={true} fontSize={14} />
                  </div>
                </div>
              </div>

              {/* Anotações */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  Anotações de Ensaio / Estrutura
                </label>
                <textarea
                  value={editorForm.notes}
                  onChange={e => setEditorForm(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  placeholder="Ex: Intro com guitarra limpa e delay. Progressão: Em - C - G - D"
                  className="w-full p-3 rounded-xl bg-white/[0.03] border border-white/10 focus:border-red-600/50 focus:outline-none text-xs text-zinc-200"
                />
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* ABA 5: IMPORTAR DO EVERNOTE / BACKUP JSON                      */}
          {/* ============================================================== */}
          {activeTab === 'import' && (
            <div className="space-y-6 w-full">
              <div>
                <h2
                  className="text-2xl sm:text-3xl font-extrabold text-white"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Importar & Backup
                </h2>
                <p className="text-sm text-zinc-400 mt-1">
                  Traga suas letras do Evernote rapidamente ou faça backup de todo o seu catálogo em JSON.
                </p>
              </div>

              {/* Importação rápida Evernote */}
              <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                  <FileText className="w-4 h-4" /> Colar Texto do Evernote
                </div>
                <input
                  type="text"
                  value={evernoteTitle}
                  onChange={e => setEvernoteTitle(e.target.value)}
                  placeholder="Título da música (opcional - se vazio usa a 1ª linha)"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 focus:border-red-600/50 focus:outline-none text-sm text-white"
                />
                <textarea
                  value={evernoteText}
                  onChange={e => setEvernoteText(e.target.value)}
                  rows={8}
                  placeholder="Cole aqui a letra pura copiada do Evernote..."
                  className="w-full p-4 rounded-xl bg-black/40 border border-white/10 focus:border-red-600/50 focus:outline-none font-mono text-sm text-zinc-200"
                />
                <button
                  onClick={handleImportEvernote}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" /> Criar Música e Abrir no Editor
                </button>
              </div>

              {/* Backup JSON */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                  <h3 className="font-bold text-white flex items-center gap-2">
                    <Download className="w-4 h-4 text-emerald-400" /> Exportar Backup (JSON)
                  </h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Baixe todas as suas músicas e álbuns em um único arquivo seguro. Você nunca mais vai depender de assinaturas.
                  </p>
                  <button
                    onClick={handleExportJSON}
                    className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    Baixar qg-da-cda-backup.json
                  </button>
                </div>

                <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                  <h3 className="font-bold text-white flex items-center gap-2">
                    <Upload className="w-4 h-4 text-indigo-400" /> Restaurar Backup (JSON)
                  </h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Carregue um arquivo de backup gerado anteriormente pelo QG da CDA para restaurar sua biblioteca.
                  </p>
                  <label className="inline-block px-4 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold cursor-pointer">
                    Selecionar arquivo .json
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportJSON}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* ABA 6: PAINEL ADMIN DE USUÁRIOS                                */}
          {/* ============================================================== */}
          {activeTab === 'admin' && isAdmin && (
            <AdminPanel currentUserId={session.user.id} notify={notify} />
          )}

        </div>
      </main>

      {/* ================================================================== */}
      {/* MODAL: CRIAR / EDITAR ÁLBUM                                        */}
      {/* ================================================================== */}
      {showAlbumModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-900 border border-white/15 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3
                className="text-lg font-extrabold text-white"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                {editingAlbum ? 'Editar Álbum' : 'Novo Álbum / Projeto'}
              </h3>
              <button
                onClick={() => setShowAlbumModal(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1">Nome do Álbum</label>
                <input
                  type="text"
                  value={albumForm.title}
                  onChange={e => setAlbumForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Ex: A Teoria do Coração Partido"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1">Ano</label>
                <input
                  type="text"
                  value={albumForm.year}
                  onChange={e => setAlbumForm(prev => ({ ...prev, year: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={albumForm.description}
                  onChange={e => setAlbumForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1.5">Cor da Capa</label>
                <div className="grid grid-cols-3 gap-2">
                  {GRADIENT_PRESETS.map(preset => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setAlbumForm(prev => ({ ...prev, gradient: preset.value }))}
                      className={`h-8 rounded-lg bg-gradient-to-br ${preset.value} border-2 cursor-pointer transition-all ${albumForm.gradient === preset.value ? 'border-white scale-105' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      title={preset.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowAlbumModal(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={saveAlbum}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
              >
                {editingAlbum ? 'Salvar Alterações' : 'Criar Álbum'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}