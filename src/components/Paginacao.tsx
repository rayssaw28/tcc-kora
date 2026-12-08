import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

import { color, estilos, radius, type } from '@/constants/theme';

export function usePaginacao<T>(itens: T[], porPagina: number, reiniciarCom: string = '') {
  const [pagina, setPagina] = useState(1);
  const total = Math.max(1, Math.ceil(itens.length / porPagina));
  const atual = Math.min(pagina, total);

  useEffect(() => {
    setPagina(1);
  }, [reiniciarCom]);

  const visiveis = useMemo(
    () => itens.slice((atual - 1) * porPagina, atual * porPagina),
    [itens, atual, porPagina],
  );

  return { pagina: atual, total, setPagina, visiveis, totalItens: itens.length, porPagina };
}

type Props = {
  pagina: number;
  total: number;
  totalItens: number;
  porPagina: number;
  onChange: (pagina: number) => void;
};

export function Paginacao({ pagina, total, totalItens, porPagina, onChange }: Props) {
  if (total <= 1) return null;

  const inicio = (pagina - 1) * porPagina + 1;
  const fim = Math.min(pagina * porPagina, totalItens);

  return (
    <View style={styles.barra} accessibilityRole="toolbar" accessibilityLabel="Paginação">
      <Text style={styles.resumo}>{inicio}–{fim} de {totalItens}</Text>
      <View style={styles.controles}>
        <Botao
          rotulo="Página anterior"
          desabilitado={pagina === 1}
          onPress={() => onChange(pagina - 1)}
        >
          <ChevronLeft color={pagina === 1 ? color.placeholder : color.inkSoft} size={16} strokeWidth={2.2} />
        </Botao>
        {paginasVisiveis(pagina, total).map((item, i) => (
          item === '…' ? (
            <Text key={`e${i}`} style={styles.reticencias}>…</Text>
          ) : (
            <Botao
              key={item}
              rotulo={`Página ${item}`}
              ativo={item === pagina}
              onPress={() => onChange(item)}
            >
              <Text style={[styles.numero, item === pagina && styles.numeroAtivo]}>{item}</Text>
            </Botao>
          )
        ))}
        <Botao
          rotulo="Próxima página"
          desabilitado={pagina === total}
          onPress={() => onChange(pagina + 1)}
        >
          <ChevronRight color={pagina === total ? color.placeholder : color.inkSoft} size={16} strokeWidth={2.2} />
        </Botao>
      </View>
    </View>
  );
}

function Botao({
  rotulo,
  ativo = false,
  desabilitado = false,
  onPress,
  children,
}: {
  rotulo: string;
  ativo?: boolean;
  desabilitado?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desabilitado}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ selected: ativo, disabled: desabilitado }}
      style={(estado) => [
        styles.botao,
        ativo && styles.botaoAtivo,
        ((estado as { hovered?: boolean }).hovered || estado.pressed) && !ativo && !desabilitado && styles.botaoHover,
      ]}
    >
      {children}
    </Pressable>
  );
}

function paginasVisiveis(atual: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const itens: (number | '…')[] = [1];
  const de = Math.max(2, atual - 1);
  const ate = Math.min(total - 1, atual + 1);
  if (de > 2) itens.push('…');
  for (let p = de; p <= ate; p += 1) itens.push(p);
  if (ate < total - 1) itens.push('…');
  itens.push(total);
  return itens;
}

const styles = estilos(() => ({
  barra: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  resumo: { color: color.muted, ...type.caption },
  controles: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  botao: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  botaoHover: { backgroundColor: color.canvas, borderColor: color.line },
  botaoAtivo: { backgroundColor: color.brand, borderColor: color.brand },
  numero: { color: color.inkSoft, ...type.small, fontWeight: '600' },
  numeroAtivo: { color: color.onBrand },
  reticencias: { color: color.muted, ...type.small, paddingHorizontal: 2 },
}));
