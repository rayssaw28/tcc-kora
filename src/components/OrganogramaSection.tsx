import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Crosshair,
  Maximize2,
  Rows3,
  Minus,
  Plus,
  X,
} from 'lucide-react-native';

import { OrganogramaNode } from '@/api/types';
import { SearchInput } from '@/components/SearchInput';
import { ui } from '@/components/ui';
import { color, estilos, radius, tomDoNome, type } from '@/constants/theme';

type Pessoa = OrganogramaNode & {
  gestorId: number | null;
  nivel: number;
  totalEquipe: number;
};

const ZOOM_MIN = 0.15;
const ZOOM_MAX = 1.4;
const PROFUNDIDADE_INICIAL = 1;

export function OrganogramaSection({ organograma }: { organograma: OrganogramaNode[] }) {
  const { width, height } = useWindowDimensions();
  const largo = width >= 1024;
  const web = Platform.OS === 'web';

  const pessoas = useMemo(() => indexar(organograma), [organograma]);
  const [abertos, setAbertos] = useState<Set<number>>(() => abertosAte(organograma, PROFUNDIDADE_INICIAL));
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const [focoId, setFocoId] = useState<number | null>(null);
  const [zoom, setZoom] = useState(largo ? 1 : 0.8);
  const [pesquisa, setPesquisa] = useState('');
  const [compacto, setCompacto] = useState(false);
  const alturaCanvas = Math.max(520, Math.round(height - (largo ? 230 : 300)));

  const refs = useRef(new Map<number, View | null>());
  const nos = useRef(new Map<number, View | null>());
  const viewportRef = useRef<View>(null);
  const conteudoRef = useRef<View>(null);
  const vista = useRef({ x: 0, y: 0, k: largo ? 1 : 0.8 });
  const medidas = useRef({ vw: 0, vh: 0, cw: 0, ch: 0, ajustado: false });
  const ancora = useRef<{ id: number; left: number; top: number; abrindo: boolean } | null>(null);

  useEffect(() => {
    setAbertos(abertosAte(organograma, PROFUNDIDADE_INICIAL));
    medidas.current.ajustado = false;
  }, [organograma]);

  const raizes = useMemo(() => {
    if (focoId !== null) {
      const foco = pessoas.get(focoId);
      if (foco) return [foco as OrganogramaNode];
    }
    return organograma;
  }, [focoId, organograma, pessoas]);

  const selecionado = selecionadoId !== null ? pessoas.get(selecionadoId) ?? null : null;
  const termo = pesquisa.trim().toLocaleLowerCase('pt-BR');
  const resultados = termo
    ? [...pessoas.values()]
        .filter((p) => `${p.nome} ${p.cargoNome ?? ''} ${p.departamentoNome ?? ''}`
          .toLocaleLowerCase('pt-BR').includes(termo))
        .slice(0, 6)
    : [];

  const aplicar = useCallback((animar = false) => {
    const el = conteudoRef.current as unknown as HTMLElement | null;
    if (!el?.style) return;
    const { x, y, k } = vista.current;
    el.style.transition = animar ? 'transform 260ms cubic-bezier(.2,.7,.2,1)' : 'none';
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
  }, []);

  const visaoInicial = useCallback((animar = false) => {
    const m = medidas.current;
    if (!m.cw || !m.vw) return;
    vista.current = { k: 1, x: (m.vw - m.cw) / 2, y: 0 };
    setZoom(1);
    aplicar(animar);
  }, [aplicar]);

  const ajustarATela = useCallback((animar = true) => {
    const m = medidas.current;
    if (!m.cw || !m.vw) return;
    const k = Math.min(Math.max(Math.min((m.vw - 48) / m.cw, (m.vh - 48) / m.ch, 1), ZOOM_MIN), ZOOM_MAX);
    vista.current = {
      k,
      x: (m.vw - m.cw * k) / 2,
      y: Math.max(24, (m.vh - m.ch * k) / 2),
    };
    setZoom(+k.toFixed(2));
    aplicar(animar);
  }, [aplicar]);

  const zoomEm = useCallback((fator: number, cx?: number, cy?: number, animar = false) => {
    const v = vista.current;
    const m = medidas.current;
    const px = cx ?? m.vw / 2;
    const py = cy ?? m.vh / 2;
    const k = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v.k * fator));
    const r = k / v.k;
    vista.current = { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
    setZoom(+k.toFixed(2));
    aplicar(animar);
  }, [aplicar]);

  const centralizarNo = useCallback((id: number) => {
    if (!web) return;
    setTimeout(() => {
      const no = refs.current.get(id) as unknown as HTMLElement | null;
      const vp = viewportRef.current as unknown as HTMLElement | null;
      if (!no?.getBoundingClientRect || !vp) return;
      const a = no.getBoundingClientRect();
      const b = vp.getBoundingClientRect();
      vista.current.x += b.left + b.width / 2 - (a.left + a.width / 2);
      vista.current.y += b.top + b.height / 2 - (a.top + a.height / 2);
      aplicar(true);
    }, 80);
  }, [aplicar, web]);

  const alternar = useCallback((id: number) => {
    const el = refs.current.get(id) as unknown as HTMLElement | null;
    if (el?.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      ancora.current = { id, left: r.left, top: r.top, abrindo: false };
    }
    setAbertos((atual) => {
      if (ancora.current) ancora.current.abrindo = !atual.has(id);
      const proximo = new Set(atual);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });
  }, []);

  // Mantém o cartão clicado parado na tela quando a árvore cresce ou encolhe.
  useLayoutEffect(() => {
    const a = ancora.current;
    if (!a) return;
    ancora.current = null;
    const el = refs.current.get(a.id) as unknown as HTMLElement | null;
    if (!el?.getBoundingClientRect) return;
    const r = el.getBoundingClientRect();
    vista.current.x -= r.left - a.left;
    vista.current.y -= r.top - a.top;
    aplicar();

    if (!a.abrindo) return;
    // Ao abrir uma equipe, enquadra o cartão e seus subordinados na tela.
    const ramo = nos.current.get(a.id) as unknown as HTMLElement | null;
    const raiz = conteudoRef.current as unknown as HTMLElement | null;
    const m = medidas.current;
    if (!ramo?.getBoundingClientRect || !raiz?.getBoundingClientRect || !m.vw) return;
    const k0 = vista.current.k;
    const rb = ramo.getBoundingClientRect();
    const cb = raiz.getBoundingClientRect();
    const left = (rb.left - cb.left) / k0;
    const top = (rb.top - cb.top) / k0;
    const w = rb.width / k0;
    const h = rb.height / k0;
    const k = Math.min(1, Math.max(ZOOM_MIN, Math.min((m.vw - 64) / w, (m.vh - 64) / h)));
    vista.current = { k, x: m.vw / 2 - (left + w / 2) * k, y: 32 - top * k };
    setZoom(+k.toFixed(2));
    aplicar(true);
  }, [abertos, aplicar]);

  function irPara(id: number) {
    const caminho = caminhoAte(id, pessoas);
    setAbertos((atual) => new Set([...atual, ...caminho]));
    if (focoId !== null && !caminho.includes(focoId)) setFocoId(null);
    setSelecionadoId(id);
    setPesquisa('');
    centralizarNo(id);
  }

  function focar(id: number | null) {
    setFocoId(id);
    if (id !== null) {
      setAbertos((atual) => new Set([...atual, id]));
      setSelecionadoId(id);
    }
    setTimeout(() => ajustarATela(), 120);
  }

  function abrirTudo() {
    setAbertos(new Set(pessoas.keys()));
    setTimeout(() => ajustarATela(), 150);
  }

  function recolher() {
    setAbertos(new Set(raizes.map((r) => r.id)));
    setTimeout(() => visaoInicial(true), 150);
  }

  function alternarDensidade() {
    setCompacto((c) => !c);
    setTimeout(() => ajustarATela(), 150);
  }

  // Arraste livre em qualquer ponto da área, zoom no cursor e pinça (somente web).
  useEffect(() => {
    if (!web) return;
    const vp = viewportRef.current as unknown as HTMLElement | null;
    if (!vp) return;

    const ponteiros = new Map<number, { x: number; y: number }>();
    let arrastou = false;
    let distancia = 0;
    let inicio = { x: 0, y: 0 };

    const aoDescer = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      inicio = { x: e.clientX, y: e.clientY };
      arrastou = false;
      if (ponteiros.size === 2) {
        const [a, b] = [...ponteiros.values()];
        distancia = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };

    const aoMover = (e: PointerEvent) => {
      const anterior = ponteiros.get(e.pointerId);
      if (!anterior) return;
      const rect = vp.getBoundingClientRect();

      if (ponteiros.size === 2) {
        ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...ponteiros.values()];
        const nova = Math.hypot(a.x - b.x, a.y - b.y);
        if (distancia > 0) {
          zoomEm(nova / distancia, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
        }
        distancia = nova;
        arrastou = true;
        return;
      }

      if (!arrastou && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 5) return;
      if (!arrastou) {
        arrastou = true;
        vp.setPointerCapture?.(e.pointerId);
        vp.style.cursor = 'grabbing';
      }
      vista.current.x += e.clientX - anterior.x;
      vista.current.y += e.clientY - anterior.y;
      ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      aplicar();
    };

    const aoSubir = (e: PointerEvent) => {
      ponteiros.delete(e.pointerId);
      vp.style.cursor = 'grab';
      if (ponteiros.size < 2) distancia = 0;
    };

    const aoRolar = (e: WheelEvent) => {
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const passo = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomEm(Math.exp(-passo * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - rect.left, e.clientY - rect.top);
    };

    const aoClicar = (e: MouseEvent) => {
      if (arrastou) {
        e.stopPropagation();
        e.preventDefault();
        arrastou = false;
      }
    };

    vp.addEventListener('pointerdown', aoDescer);
    vp.addEventListener('pointermove', aoMover);
    vp.addEventListener('pointerup', aoSubir);
    vp.addEventListener('pointercancel', aoSubir);
    vp.addEventListener('wheel', aoRolar, { passive: false });
    vp.addEventListener('click', aoClicar, true);
    return () => {
      vp.removeEventListener('pointerdown', aoDescer);
      vp.removeEventListener('pointermove', aoMover);
      vp.removeEventListener('pointerup', aoSubir);
      vp.removeEventListener('pointercancel', aoSubir);
      vp.removeEventListener('wheel', aoRolar);
      vp.removeEventListener('click', aoClicar, true);
    };
  }, [web, aplicar, zoomEm]);

  const caminhoFoco = focoId !== null ? caminhoAte(focoId, pessoas) : [];

  const arvore = useMemo(() => (
    <View style={styles.floresta}>
      {raizes.map((raiz) => (
        <No
          key={raiz.id}
          pessoa={raiz}
          abertos={abertos}
          selecionadoId={selecionadoId}
          pessoas={pessoas}
          compacto={compacto}
          refs={refs.current}
          nos={nos.current}
          onAlternar={alternar}
          onSelecionar={setSelecionadoId}
        />
      ))}
    </View>
  ), [raizes, abertos, selecionadoId, pessoas, compacto, alternar]);

  return (
    <View style={[ui.section, styles.secao]}>
      <View style={styles.ferramentas}>
        <View style={styles.busca}>
          <SearchInput
            value={pesquisa}
            onChangeText={setPesquisa}
            placeholder="Buscar pessoa, cargo ou departamento"
          />
          {termo ? (
            <View style={styles.resultados}>
              {resultados.length ? resultados.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => irPara(p.id)}
                  style={(estado) => [
                    styles.resultado,
                    ((estado as { hovered?: boolean }).hovered || estado.pressed) && styles.resultadoHover,
                  ]}
                  accessibilityRole="button"
                >
                  <Avatar nome={p.nome} pequeno />
                  <View style={ui.rowText}>
                    <Text style={styles.resultadoNome} numberOfLines={1}>{p.nome}</Text>
                    <Text style={ui.rowMeta} numberOfLines={1}>
                      {p.cargoNome ?? 'Cargo não informado'}
                      {p.departamentoNome ? `, ${p.departamentoNome}` : ''}
                    </Text>
                  </View>
                </Pressable>
              )) : <Text style={[ui.empty, styles.semResultado]}>Ninguém encontrado com “{pesquisa.trim()}”.</Text>}
            </View>
          ) : null}
        </View>

        <View style={styles.botoes}>
          <BotaoFerramenta rotulo="Abrir tudo" Icone={ChevronsUpDown} onPress={abrirTudo} />
          <BotaoFerramenta
            rotulo={compacto ? 'Cartões completos' : 'Visão compacta'}
            Icone={Rows3}
            onPress={alternarDensidade}
          />
          <BotaoFerramenta rotulo="Ajustar à tela" Icone={Maximize2} onPress={() => ajustarATela()} />
          <BotaoFerramenta rotulo="Recolher" Icone={ChevronsDownUp} onPress={recolher} />
          {web ? (
            <View style={styles.zoom}>
              <Pressable
                onPress={() => zoomEm(1 / 1.2, undefined, undefined, true)}
                style={styles.zoomBotao}
                accessibilityRole="button"
                accessibilityLabel="Diminuir zoom"
              >
                <Minus color={color.inkSoft} size={16} strokeWidth={2.2} />
              </Pressable>
              <Pressable
                onPress={() => zoomEm(1 / vista.current.k, undefined, undefined, true)}
                accessibilityRole="button"
                accessibilityLabel="Zoom padrão"
              >
                <Text style={styles.zoomValor}>{Math.round(zoom * 100)}%</Text>
              </Pressable>
              <Pressable
                onPress={() => zoomEm(1.2, undefined, undefined, true)}
                style={styles.zoomBotao}
                accessibilityRole="button"
                accessibilityLabel="Aumentar zoom"
              >
                <Plus color={color.inkSoft} size={16} strokeWidth={2.2} />
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      {focoId !== null ? (
        <View style={styles.trilha}>
          <Pressable onPress={() => focar(null)} accessibilityRole="link">
            <Text style={styles.trilhaLink}>Empresa inteira</Text>
          </Pressable>
          {caminhoFoco.map((id, i) => {
            const p = pessoas.get(id);
            const ultimo = i === caminhoFoco.length - 1;
            return (
              <View key={id} style={styles.trilhaItem}>
                <ChevronRight color={color.placeholder} size={14} strokeWidth={2} />
                {ultimo ? (
                  <Text style={styles.trilhaAtual}>Equipe de {p?.nome}</Text>
                ) : (
                  <Pressable onPress={() => focar(id)} accessibilityRole="link">
                    <Text style={styles.trilhaLink}>{p?.nome}</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      ) : null}

      <View style={styles.area}>
        <View style={styles.canvasMoldura}>
          {web ? (
            <View
              ref={viewportRef}
              onLayout={(e: LayoutChangeEvent) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                medidas.current.vw = w;
                medidas.current.vh = h;
                if (!medidas.current.ajustado && medidas.current.cw) {
                  medidas.current.ajustado = true;
                  visaoInicial(false);
                }
              }}
              style={[styles.canvas, styles.viewport, { height: alturaCanvas }, { cursor: 'grab', touchAction: 'none' } as object]}
            >
              <View
                ref={conteudoRef}
                onLayout={(e: LayoutChangeEvent) => {
                  const { width: w, height: h } = e.nativeEvent.layout;
                  medidas.current.cw = w;
                  medidas.current.ch = h;
                  if (!medidas.current.ajustado && medidas.current.vw) {
                    medidas.current.ajustado = true;
                    visaoInicial(false);
                  }
                }}
                style={[styles.conteudoPan, { transformOrigin: '0 0' } as object]}
              >
                {arvore}
              </View>
            </View>
          ) : (
            <ScrollView style={[styles.canvas, { height: alturaCanvas }]}>
              <ScrollView horizontal nestedScrollEnabled>
                <View style={styles.conteudoNativo}>{arvore}</View>
              </ScrollView>
            </ScrollView>
          )}

          <Detalhe
            pessoa={selecionado}
            pessoas={pessoas}
            largo={largo}
            flutuante={largo}
            focado={focoId === selecionadoId}
            onFechar={() => setSelecionadoId(null)}
            onIrPara={irPara}
            onFocar={focar}
          />
          {web ? (
            <Text style={styles.dica}>
              {pessoas.size} pessoas. Arraste em qualquer ponto, role para dar zoom e clique numa pessoa para ver detalhes.
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function No({
  pessoa,
  abertos,
  selecionadoId,
  pessoas,
  compacto,
  refs,
  nos,
  onAlternar,
  onSelecionar,
}: {
  pessoa: OrganogramaNode;
  abertos: Set<number>;
  selecionadoId: number | null;
  pessoas: Map<number, Pessoa>;
  compacto: boolean;
  refs: Map<number, View | null>;
  nos: Map<number, View | null>;
  onAlternar: (id: number) => void;
  onSelecionar: (id: number) => void;
}) {
  const filhos = pessoa.subordinados;
  const aberto = abertos.has(pessoa.id) && filhos.length > 0;
  const ativo = selecionadoId === pessoa.id;
  const total = pessoas.get(pessoa.id)?.totalEquipe ?? 0;

  return (
    <View style={styles.no} ref={(r) => { nos.set(pessoa.id, r); }}>
      <Pressable
        ref={(r) => { refs.set(pessoa.id, r as unknown as View | null); }}
        onPress={() => onSelecionar(pessoa.id)}
        accessibilityRole="button"
        accessibilityLabel={`${pessoa.nome}, ${pessoa.cargoNome ?? 'cargo não informado'}`}
        accessibilityState={{ selected: ativo }}
        style={(estado) => [
          styles.card,
          compacto && styles.cardCompacto,
          (estado as { hovered?: boolean }).hovered && !ativo && styles.cardHover,
          ativo && styles.cardAtivo,
        ]}
      >
        <Avatar nome={pessoa.nome} destaque={ativo} pequeno={compacto} />
        <View style={[styles.cardTexto, compacto && styles.cardTextoCompacto]}>
          <Text style={styles.cardNome} numberOfLines={compacto ? 2 : 1}>{pessoa.nome}</Text>
          <Text style={styles.cardCargo} numberOfLines={1}>{pessoa.cargoNome ?? 'Cargo não informado'}</Text>
          {compacto ? null : (
            <Text style={styles.cardDepto} numberOfLines={1}>{pessoa.departamentoNome ?? 'Sem departamento'}</Text>
          )}
        </View>
      </Pressable>

      {filhos.length ? (
        <>
          <View style={styles.linhaV} />
          <Pressable
            onPress={() => onAlternar(pessoa.id)}
            accessibilityRole="button"
            accessibilityLabel={aberto ? `Recolher equipe de ${pessoa.nome}` : `Abrir equipe de ${pessoa.nome}`}
            accessibilityState={{ expanded: aberto }}
            style={(estado) => [
              styles.alternar,
              aberto && styles.alternarAberto,
              (estado as { hovered?: boolean }).hovered && styles.alternarHover,
            ]}
          >
            {aberto
              ? <ChevronDown color={color.brandStrong} size={14} strokeWidth={2.4} />
              : <ChevronRight color={color.inkSoft} size={14} strokeWidth={2.4} />}
            <Text style={[styles.alternarTexto, aberto && styles.alternarTextoAberto]}>
              {aberto ? filhos.length : total}
            </Text>
          </Pressable>
        </>
      ) : null}

      {aberto ? (
        <>
          <View style={styles.linhaV} />
          <View style={styles.filhos}>
            {filhos.map((filho, i) => (
              <View key={filho.id} style={[styles.ramo, compacto && styles.ramoCompacto]}>
                <View style={styles.conector}>
                  <View style={[styles.conectorMetade, styles.conectorEsquerda, i > 0 && styles.conectorTopo]} />
                  <View style={[styles.conectorMetade, i < filhos.length - 1 && styles.conectorTopo]} />
                </View>
                <No
                  pessoa={filho}
                  abertos={abertos}
                  selecionadoId={selecionadoId}
                  pessoas={pessoas}
                  compacto={compacto}
                  refs={refs}
                  nos={nos}
                  onAlternar={onAlternar}
                  onSelecionar={onSelecionar}
                />
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function Detalhe({
  pessoa,
  pessoas,
  largo,
  flutuante,
  focado,
  onFechar,
  onIrPara,
  onFocar,
}: {
  pessoa: Pessoa | null;
  pessoas: Map<number, Pessoa>;
  largo: boolean;
  flutuante: boolean;
  focado: boolean;
  onFechar: () => void;
  onIrPara: (id: number) => void;
  onFocar: (id: number) => void;
}) {
  if (!pessoa) return null;

  const gestor = pessoa.gestorId !== null ? pessoas.get(pessoa.gestorId) : undefined;
  const Conteudo = flutuante ? ScrollView : View;
  return (
    <Conteudo style={[styles.detalhe, flutuante ? styles.detalheFlutuante : styles.detalheCompacto]}>
      <View style={styles.detalheTopo}>
        <Avatar nome={pessoa.nome} grande />
        <View style={ui.rowText}>
          <Text style={styles.detalheNome}>{pessoa.nome}</Text>
          <Text style={ui.subtitle}>{pessoa.cargoNome ?? 'Cargo não informado'}</Text>
        </View>
        <Pressable onPress={onFechar} style={ui.iconButton} accessibilityRole="button" accessibilityLabel="Fechar detalhes">
          <X color={color.muted} size={18} strokeWidth={2} />
        </Pressable>
      </View>

      <View>
        <Info rotulo="Departamento" valor={pessoa.departamentoNome ?? 'Sem departamento'} />
        <Info rotulo="Equipe direta" valor={String(pessoa.subordinados.length)} />
        <Info rotulo="Equipe total" valor={String(pessoa.totalEquipe)} />
      </View>

      <View style={styles.detalheBloco}>
        <Text style={styles.detalheRotulo}>Responde a</Text>
        {gestor ? (
          <PessoaLinha pessoa={gestor} onPress={() => onIrPara(gestor.id)} />
        ) : (
          <Text style={ui.rowMeta}>Conselho e acionistas</Text>
        )}
      </View>

      {pessoa.subordinados.length ? (
        <View style={styles.detalheBloco}>
          <Text style={styles.detalheRotulo}>Equipe direta</Text>
          {pessoa.subordinados.map((s) => (
            <PessoaLinha key={s.id} pessoa={s} onPress={() => onIrPara(s.id)} />
          ))}
        </View>
      ) : null}

      {pessoa.subordinados.length && !focado ? (
        <Pressable
          onPress={() => onFocar(pessoa.id)}
          style={({ pressed }) => [ui.btnSm, ui.btnSecondary, styles.focarBotao, pressed && { backgroundColor: color.sunken }]}
          accessibilityRole="button"
        >
          <Crosshair color={color.inkSoft} size={14} strokeWidth={2.2} />
          <Text style={ui.btnTextSm}>Mostrar só esta equipe</Text>
        </Pressable>
      ) : null}
    </Conteudo>
  );
}

function PessoaLinha({ pessoa, onPress }: { pessoa: OrganogramaNode; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={(estado) => [
        styles.pessoaLinha,
        ((estado as { hovered?: boolean }).hovered || estado.pressed) && styles.resultadoHover,
      ]}
      accessibilityRole="link"
    >
      <Avatar nome={pessoa.nome} pequeno />
      <View style={ui.rowText}>
        <Text style={styles.resultadoNome} numberOfLines={1}>{pessoa.nome}</Text>
        <Text style={ui.rowMeta} numberOfLines={1}>{pessoa.cargoNome ?? 'Cargo não informado'}</Text>
      </View>
      <ChevronRight color={color.placeholder} size={16} strokeWidth={2} />
    </Pressable>
  );
}

function Info({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={styles.info}>
      <Text style={ui.rowMeta}>{rotulo}</Text>
      <Text style={styles.infoValor}>{valor}</Text>
    </View>
  );
}

function BotaoFerramenta({
  rotulo,
  Icone,
  onPress,
}: {
  rotulo: string;
  Icone: typeof Plus;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [ui.btnSm, ui.btnSecondary, pressed && { backgroundColor: color.sunken }]}
      accessibilityRole="button"
    >
      <Icone color={color.inkSoft} size={14} strokeWidth={2.2} />
      <Text style={ui.btnTextSm}>{rotulo}</Text>
    </Pressable>
  );
}

function Avatar({
  nome,
  destaque = false,
  pequeno = false,
  grande = false,
}: {
  nome: string;
  destaque?: boolean;
  pequeno?: boolean;
  grande?: boolean;
}) {
  const tom = tomDoNome(nome);
  return (
    <View
      style={[
        styles.avatar,
        { backgroundColor: tom.suave },
        pequeno && styles.avatarPequeno,
        grande && styles.avatarGrande,
        destaque && styles.avatarDestaque,
      ]}
    >
      <Text style={[styles.avatarTexto, { color: tom.texto }, pequeno && styles.avatarTextoPequeno, destaque && styles.avatarTextoDestaque]}>
        {iniciais(nome)}
      </Text>
    </View>
  );
}

function indexar(nodes: OrganogramaNode[]): Map<number, Pessoa> {
  const mapa = new Map<number, Pessoa>();
  const visitar = (no: OrganogramaNode, gestorId: number | null, nivel: number): number => {
    const pessoa: Pessoa = { ...no, gestorId, nivel, totalEquipe: 0 };
    mapa.set(no.id, pessoa);
    pessoa.totalEquipe = no.subordinados.reduce((soma, f) => soma + 1 + visitar(f, no.id, nivel + 1), 0);
    return pessoa.totalEquipe;
  };
  nodes.forEach((raiz) => visitar(raiz, null, 0));
  return mapa;
}

function abertosAte(nodes: OrganogramaNode[], profundidade: number): Set<number> {
  const ids = new Set<number>();
  const visitar = (no: OrganogramaNode, nivel: number) => {
    if (nivel >= profundidade) return;
    ids.add(no.id);
    no.subordinados.forEach((f) => visitar(f, nivel + 1));
  };
  nodes.forEach((raiz) => visitar(raiz, 0));
  return ids;
}

function caminhoAte(id: number, pessoas: Map<number, Pessoa>): number[] {
  const caminho: number[] = [];
  let atual = pessoas.get(id);
  const vistos = new Set<number>();
  while (atual && !vistos.has(atual.id)) {
    vistos.add(atual.id);
    caminho.unshift(atual.id);
    atual = atual.gestorId !== null ? pessoas.get(atual.gestorId) : undefined;
  }
  return caminho;
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}

const LARGURA_CARD = 220;
const ALTURA_LIGACAO = 18;

const styles = estilos(() => ({
  secao: { gap: 14 },
  ferramentas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    zIndex: 5,
  },
  busca: { flexGrow: 1, flexBasis: 280, maxWidth: 440, zIndex: 5 },
  resultados: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: 6,
    shadowColor: '#17211C',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  resultado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  resultadoHover: { backgroundColor: color.canvas },
  resultadoNome: { color: color.ink, ...type.small, fontWeight: '600' },
  semResultado: { paddingHorizontal: 8 },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  zoom: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: color.lineStrong,
    borderRadius: radius.md,
    height: 32,
  },
  zoomBotao: { width: 32, height: 30, alignItems: 'center', justifyContent: 'center' },
  zoomValor: { minWidth: 44, textAlign: 'center', color: color.inkSoft, ...type.small, fontWeight: '600' },
  trilha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  trilhaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trilhaLink: { color: color.brand, ...type.small, fontWeight: '600' },
  trilhaAtual: { color: color.ink, ...type.small, fontWeight: '600' },

  area: { gap: 16 },
  canvasMoldura: { gap: 6, position: 'relative' },
  canvas: {
    backgroundColor: color.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  viewport: { overflow: 'hidden', position: 'relative' },
  conteudoPan: { position: 'absolute', top: 0, left: 0, padding: 32 },
  conteudoNativo: { padding: 32 },
  dica: { color: color.muted, ...type.caption },

  floresta: { flexDirection: 'row', alignItems: 'flex-start', gap: 48 },
  no: { alignItems: 'center' },
  card: {
    width: LARGURA_CARD,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  cardCompacto: { width: 150, padding: 8, gap: 8, borderRadius: radius.md },
  cardTextoCompacto: { gap: 0 },
  cardHover: { borderColor: color.lineStrong },
  cardAtivo: { borderColor: color.brand, borderWidth: 2, padding: 9 },
  cardTexto: { flex: 1, minWidth: 0 },
  cardNome: { color: color.ink, ...type.small, fontWeight: '600' },
  cardCargo: { color: color.text, ...type.caption },
  cardDepto: { color: color.muted, ...type.caption },
  linhaV: { width: 1, height: ALTURA_LIGACAO / 2, backgroundColor: color.lineStrong },
  alternar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 22,
    paddingLeft: 5,
    paddingRight: 8,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
  },
  alternarAberto: { borderColor: color.brandLine, backgroundColor: color.brandSoft },
  alternarHover: { borderColor: color.brand },
  alternarTexto: { color: color.inkSoft, ...type.caption, fontWeight: '600' },
  alternarTextoAberto: { color: color.brandStrong },
  filhos: { flexDirection: 'row', alignItems: 'flex-start' },
  ramo: { alignItems: 'center', paddingHorizontal: 10 },
  ramoCompacto: { paddingHorizontal: 5 },
  conector: { flexDirection: 'row', alignSelf: 'stretch', height: ALTURA_LIGACAO, marginHorizontal: -10 },
  conectorMetade: { flex: 1, borderColor: color.lineStrong },
  conectorEsquerda: { borderRightWidth: 1 },
  conectorTopo: { borderTopWidth: 1 },

  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPequeno: { width: 30, height: 30, borderRadius: 15 },
  avatarGrande: { width: 48, height: 48, borderRadius: 24 },
  avatarDestaque: { backgroundColor: color.brand },
  avatarTexto: { color: color.brandStrong, ...type.small, fontWeight: '700' },
  avatarTextoPequeno: { ...type.caption, fontWeight: '600' },
  avatarTextoDestaque: { color: color.onBrand },

  detalhe: {
    width: 300,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: 16,
    gap: 14,
    backgroundColor: color.surface,
  },
  detalheCompacto: { width: '100%' },
  detalheFlutuante: {
    position: 'absolute',
    top: 12,
    right: 12,
    maxHeight: '85%',
    zIndex: 4,
    shadowColor: '#17211C',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
  },
  detalheTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detalheNome: { color: color.ink, ...type.lead, fontWeight: '600' },
  detalheBloco: { gap: 2 },
  detalheRotulo: { color: color.muted, ...type.caption, fontWeight: '600', marginBottom: 4 },
  pessoaLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
    paddingVertical: 6,
    marginHorizontal: -6,
    borderRadius: radius.md,
  },
  info: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  infoValor: { color: color.ink, ...type.small, fontWeight: '600' },
  focarBotao: { alignSelf: 'flex-start' },
}));
