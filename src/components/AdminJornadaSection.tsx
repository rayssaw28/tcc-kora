import { useMemo, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react-native';

import { AtestadoResponse, EspelhoPontoResponse } from '@/api/types';
import { AtestadosSection } from '@/components/AtestadosSection';
import { SearchInput } from '@/components/SearchInput';
import { ui } from '@/components/ui';
import { color, estilos } from '@/constants/theme';

export function AdminJornadaSection({
  atestados,
  pontos,
  onAtualizar,
  onAprovar,
  onReprovar,
  onRemover,
  onAbrirPonto,
}: {
  atestados: AtestadoResponse[];
  pontos: EspelhoPontoResponse[];
  onAtualizar: () => Promise<void>;
  onAprovar: (id: number) => void;
  onReprovar: (id: number, motivo: string) => void;
  onRemover: (id: number) => void;
  onAbrirPonto: () => void;
}) {
  const { width } = useWindowDimensions();
  const largo = width >= 1024;
  const [busca, setBusca] = useState('');
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const grupos = useMemo(() => {
    const mapa = new Map<string, EspelhoPontoResponse[]>();
    pontos
      .filter((item) => !termo || item.funcionarioNome.toLocaleLowerCase('pt-BR').includes(termo))
      .forEach((item) => {
      const chave = item.departamentoNome ?? 'Sem departamento';
      mapa.set(chave, [...(mapa.get(chave) ?? []), item]);
    });
    return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
  }, [pontos, termo]);

  function alternar(departamento: string) {
    setAbertos((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(departamento)) proximo.delete(departamento);
      else proximo.add(departamento);
      return proximo;
    });
  }

  const todosAbertos = grupos.length > 0 && grupos.every(([nome]) => termo || abertos.has(nome));

  return (
    <View style={[styles.stack, largo && styles.colunas]}>
      <View style={[styles.stack, largo && styles.colunaPrincipal]}>
        <AtestadosSection atestados={atestados} podeEnviar={false} isAdmin exibirColaborador
          onAtualizar={onAtualizar} onAprovar={onAprovar}
          onReprovar={onReprovar} onRemover={onRemover} />
      </View>
      <View style={[ui.section, largo && styles.colunaLateral]}>
        <View style={ui.headerText}>
          <Text style={ui.title}>Banco de horas da equipe</Text>
          <Text style={ui.subtitle}>Saldos de ponto por departamento e mês</Text>
        </View>
        <SearchInput
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar colaborador"
        />
        {grupos.length && !termo ? (
          <Pressable
            style={styles.alternarTodos}
            onPress={() => setAbertos(todosAbertos ? new Set() : new Set(grupos.map(([nome]) => nome)))}
            accessibilityRole="button"
          >
            <Text style={ui.linkText}>{todosAbertos ? 'Recolher todos' : 'Abrir todos'}</Text>
          </Pressable>
        ) : null}
        {grupos.map(([departamento, registros]) => {
          const aberto = Boolean(termo) || abertos.has(departamento);
          const pessoas = new Set(registros.map((item) => item.funcionarioNome)).size;
          return (
          <View key={departamento}>
            <Pressable
              onPress={() => alternar(departamento)}
              style={(estado) => [
                styles.grupo,
                ((estado as { hovered?: boolean }).hovered || estado.pressed) && styles.grupoHover,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: aberto }}
              accessibilityLabel={`${aberto ? 'Recolher' : 'Abrir'} ${departamento}`}
            >
              {aberto
                ? <ChevronDown color={color.inkSoft} size={18} strokeWidth={2.2} />
                : <ChevronRight color={color.inkSoft} size={18} strokeWidth={2.2} />}
              <Text style={[ui.groupTitle, styles.grupoTitulo]}>{departamento}</Text>
              <Text style={ui.rowMeta}>{pessoas} {pessoas === 1 ? 'pessoa' : 'pessoas'}</Text>
            </Pressable>
            {aberto ? registros.map((item) => (
              <View key={item.id} style={ui.row}>
                <View style={ui.rowText}>
                  <Text style={ui.rowTitle}>{item.funcionarioNome}</Text>
                  <Text style={ui.rowMeta}>{String(item.mes).padStart(2, '0')}/{item.ano}</Text>
                </View>
                <Text style={[ui.value, item.saldoMinutos < 0 && styles.negative]}>
                  {item.saldoMinutos > 0 ? '+' : ''}{item.saldoFormatado}
                </Text>
              </View>
            )) : null}
          </View>
          );
        })}
        {!grupos.length ? (
          <Text style={ui.empty}>
            {termo ? `Ninguém encontrado com “${busca.trim()}”.` : 'Nenhum saldo registrado.'}
          </Text>
        ) : null}
        <Pressable style={ui.link} onPress={onAbrirPonto} accessibilityRole="link">
          <Text style={ui.linkText}>Abrir sistema de ponto</Text>
          <ExternalLink color={color.brand} size={14} strokeWidth={2.2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = estilos(() => ({
  stack: { gap: 16 },
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  colunaPrincipal: { flex: 1, minWidth: 0 },
  colunaLateral: { width: 400, flexShrink: 0 },
  negative: { color: color.danger },
  alternarTodos: { alignSelf: 'flex-start' },
  grupo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  grupoHover: { backgroundColor: color.canvas },
  grupoTitulo: { flex: 1, marginTop: 0, marginBottom: 0 },
}));
