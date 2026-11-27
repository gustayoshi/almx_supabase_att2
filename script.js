/* =========================================================
   ALMOXARIFADO DIGITAL — TG 02-076
   Persistência no Supabase (PostgreSQL) via API
   ========================================================= */

// O cliente do Supabase (supabaseClient) vem de supabase-config.js.

// Cópias locais dos dados (carregadas do banco) usadas para desenhar a tela.
let itens = [];
let historico = [];
let categorias = [];
let locais = [];

/* ---------------------------------------------------------
   PERSISTÊNCIA (SUPABASE)
   --------------------------------------------------------- */

// O código exibido (001, 002...) é calculado a partir do id do banco.
function codigoDoId(id){
  return String(id).padStart(3, '0');
}

// Converte uma linha da tabela "itens" para o formato usado na tela.
function mapearItem(linha){
  return {
    id: String(linha.id),
    codigo: codigoDoId(linha.id),
    nome: linha.nome,
    categoria: linha.categoria,
    local: linha.local,
    quantidade: linha.quantidade,
    minimo: linha.minimo
  };
}

// Converte uma linha da tabela "historico" para o formato usado na tela.
function mapearHistorico(linha){
  return {
    id: linha.id,
    data: linha.data,
    itemId: linha.item_id === null ? null : String(linha.item_id),
    codigoItem: linha.codigo_item,
    nomeItem: linha.nome_item,
    categoriaItem: linha.categoria_item,
    tipo: linha.tipo,
    quantidade: linha.quantidade,
    responsavel: linha.responsavel,
    observacao: linha.observacao
  };
}

function tratarErro(erro, contexto){
  console.error(contexto, erro);
  mostrarToast('Erro: ' + contexto + '. Detalhes no console (F12).');
}

// Impede clique duplo enquanto a gravação está em andamento.
function bloquearFormulario(form, bloqueado){
  form.querySelectorAll('button:not([type="button"])').forEach(b => { b.disabled = bloqueado; });
}

// Lê as quatro tabelas do Supabase. Retorna true se deu tudo certo.
async function carregarDados(){
  const [rItens, rHist, rCats, rLocs] = await Promise.all([
    supabaseClient.from('itens').select('*').order('id'),
    supabaseClient.from('historico').select('*').order('data', { ascending: false }),
    supabaseClient.from('categorias').select('nome').order('nome'),
    supabaseClient.from('locais').select('nome').order('nome')
  ]);

  const erro = rItens.error || rHist.error || rCats.error || rLocs.error;
  if (erro){
    tratarErro(erro, 'não foi possível carregar os dados do banco');
    return false;
  }

  itens = rItens.data.map(mapearItem);
  historico = rHist.data.map(mapearHistorico);
  categorias = rCats.data.map(c => c.nome);
  locais = rLocs.data.map(l => l.nome);
  return true;
}

/* ---------------------------------------------------------
   UTILITÁRIOS
   --------------------------------------------------------- */
function formatarDataHora(dataIso){
  const d = new Date(dataIso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'});
}

function ehHoje(dataIso){
  const d = new Date(dataIso);
  const hoje = new Date();
  return d.getFullYear() === hoje.getFullYear() &&
         d.getMonth() === hoje.getMonth() &&
         d.getDate() === hoje.getDate();
}

function mostrarToast(mensagem){
  const toast = document.getElementById('toast');
  toast.textContent = mensagem;
  toast.classList.add('is-visible');
  clearTimeout(mostrarToast._t);
  mostrarToast._t = setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* Preenche um <select> com uma lista de strings, preservando o
   valor atual quando ele ainda existir na nova lista. */
function popularSelect(select, lista, htmlPlaceholder){
  if (!select) return;
  const atual = select.value;
  const ordenada = [...lista].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  select.innerHTML = htmlPlaceholder + ordenada.map(
    v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`
  ).join('');
  if (lista.includes(atual)) select.value = atual;
}

/* Garante que um valor existente (mesmo fora da lista mestre) continue
   selecionável num <select> — usado ao editar itens antigos. */
function garantirOpcaoSelecionavel(selectId, valor){
  const select = document.getElementById(selectId);
  if (!select || !valor) return;
  const existe = Array.from(select.options).some(o => o.value === valor);
  if (!existe){
    const opt = document.createElement('option');
    opt.value = valor;
    opt.textContent = valor + ' (fora do cadastro)';
    select.appendChild(opt);
  }
}

/* ---------------------------------------------------------
   RELÓGIO DO CABEÇALHO
   --------------------------------------------------------- */
function atualizarRelogio(){
  const agora = new Date();
  document.getElementById('rel-date').textContent =
    agora.toLocaleDateString('pt-BR', { weekday:'long', day:'2-digit', month:'long', year:'numeric' });
  document.getElementById('rel-time').textContent =
    agora.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
}

/* ---------------------------------------------------------
   ABAS (menu lateral + atalho móvel ficam sincronizados)
   --------------------------------------------------------- */
function configurarAbas(){
  const botoes = document.querySelectorAll('.tab-btn');
  botoes.forEach(botao => {
    botao.addEventListener('click', () => {
      const alvo = botao.dataset.tab;

      botoes.forEach(b => {
        const ativo = b.dataset.tab === alvo;
        b.classList.toggle('is-active', ativo);
        b.setAttribute('aria-selected', ativo ? 'true' : 'false');
      });

      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('is-active'));
      document.getElementById('panel-' + alvo).classList.add('is-active');

      if (alvo === 'movimentar') preencherSelectMovimentacao();
    });
  });
}

/* ---------------------------------------------------------
   RENDERIZAÇÃO — INDICADORES
   --------------------------------------------------------- */
function renderizarIndicadores(){
  const totalItens = itens.length;
  const totalUnidades = itens.reduce((soma, i) => soma + i.quantidade, 0);
  const totalBaixo = itens.filter(i => i.quantidade < i.minimo).length;
  const movHoje = historico.filter(h => ehHoje(h.data)).length;

  document.getElementById('stat-total').textContent = totalItens;
  document.getElementById('stat-unidades').textContent = totalUnidades;
  document.getElementById('stat-baixo').textContent = totalBaixo;
  document.getElementById('stat-mov').textContent = movHoje;

  document.getElementById('next-code').textContent = 'NOVA';
}

/* ---------------------------------------------------------
   RENDERIZAÇÃO — SELECTS DEPENDENTES DE CATEGORIAS/LOCAIS
   --------------------------------------------------------- */
function atualizarSelectsCategorias(){
  popularSelect(document.getElementById('f-categoria'), categorias, '<option value="" disabled selected>Selecione</option>');
  popularSelect(document.getElementById('filter-categoria'), categorias, '<option value="">Todas as categorias</option>');
  popularSelect(document.getElementById('c-categoria'), categorias, '<option value="">Todas as categorias</option>');
  atualizarDicaFormularioItem();
}

function atualizarSelectLocais(){
  popularSelect(document.getElementById('f-local'), locais, '<option value="" disabled selected>Selecione</option>');
  atualizarDicaFormularioItem();
}

function atualizarDicaFormularioItem(){
  const dica = document.getElementById('item-form-hint');
  if (!dica) return;
  if (categorias.length === 0 || locais.length === 0){
    dica.textContent = 'Cadastre ao menos uma categoria e uma localização antes de lançar itens (menu lateral → Cadastros).';
    dica.style.color = 'var(--rust)';
  } else {
    dica.textContent = '';
    dica.style.color = '';
  }
}

/* ---------------------------------------------------------
   RENDERIZAÇÃO — TABELA DE ITENS
   --------------------------------------------------------- */
function renderizarTabelaItens(){
  const termoBusca = document.getElementById('search-input').value.trim().toLowerCase();
  const categoriaFiltro = document.getElementById('filter-categoria').value;

  const filtrados = itens.filter(item => {
    const casaBusca = !termoBusca ||
      item.nome.toLowerCase().includes(termoBusca) ||
      item.codigo.toLowerCase().includes(termoBusca);
    const casaCategoria = !categoriaFiltro || item.categoria === categoriaFiltro;
    return casaBusca && casaCategoria;
  });

  const tbody = document.getElementById('items-tbody');
  const vazio = document.getElementById('items-empty');

  if (filtrados.length === 0){
    tbody.innerHTML = '';
    vazio.classList.add('is-visible');
    vazio.textContent = itens.length === 0
      ? 'Nenhum item lançado ainda. Preencha a requisição ao lado.'
      : 'Nenhum item encontrado para essa busca.';
    return;
  }
  vazio.classList.remove('is-visible');

  tbody.innerHTML = filtrados.map(item => {
    const baixo = item.quantidade < item.minimo;
    return `
      <tr data-id="${item.id}">
        <td class="item-code">#${item.codigo}</td>
        <td>${escapeHtml(item.nome)}</td>
        <td>${escapeHtml(item.categoria)}</td>
        <td>${escapeHtml(item.local)}</td>
        <td>${item.quantidade}</td>
        <td>${item.minimo}</td>
        <td><span class="stamp ${baixo ? 'stamp--baixo' : 'stamp--ok'}">${baixo ? 'Abaixo do mín.' : 'Regular'}</span></td>
        <td>
          <div class="row-actions admin-only">
            <button class="icon-btn" data-acao="editar" title="Editar item" aria-label="Editar item">✎</button>
            <button class="icon-btn icon-btn--danger" data-acao="remover" title="Remover item" aria-label="Remover item">✕</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ---------------------------------------------------------
   RENDERIZAÇÃO — SELECT DE MOVIMENTAÇÃO
   --------------------------------------------------------- */
function preencherSelectMovimentacao(){
  const select = document.getElementById('m-item');
  const atual = select.value;
  select.innerHTML = '<option value="" disabled' + (atual ? '' : ' selected') + '>Selecione um item cadastrado</option>' +
    itens.map(i => `<option value="${i.id}">#${i.codigo} — ${escapeHtml(i.nome)} (estoque: ${i.quantidade})</option>`).join('');
  if (itens.some(i => i.id === atual)) select.value = atual;
}

/* ---------------------------------------------------------
   RENDERIZAÇÃO — HISTÓRICO
   --------------------------------------------------------- */
function renderizarHistorico(){
  const tbody = document.getElementById('history-tbody');
  const vazio = document.getElementById('history-empty');

  if (historico.length === 0){
    tbody.innerHTML = '';
    vazio.classList.add('is-visible');
    return;
  }
  vazio.classList.remove('is-visible');

  const ordenado = [...historico].sort((a, b) => new Date(b.data) - new Date(a.data));

  tbody.innerHTML = ordenado.map(h => `
    <tr>
      <td>${formatarDataHora(h.data)}</td>
      <td>#${h.codigoItem} — ${escapeHtml(h.nomeItem)}</td>
      <td><span class="stamp ${h.tipo === 'entrada' ? 'stamp--ok' : 'stamp--baixo'}">${h.tipo === 'entrada' ? 'Entrada' : 'Saída'}</span></td>
      <td>${h.quantidade}</td>
      <td>${escapeHtml(h.responsavel)}</td>
      <td>${escapeHtml(h.observacao || '—')}</td>
    </tr>`).join('');
}

/* ---------------------------------------------------------
   RENDERIZAÇÃO — LISTAS DE CATEGORIAS E LOCALIZAÇÕES
   --------------------------------------------------------- */
function renderizarListaCategorias(){
  const ul = document.getElementById('categorias-lista');
  const vazio = document.getElementById('categorias-empty');
  if (!ul) return;

  if (categorias.length === 0){
    ul.innerHTML = '';
    vazio.classList.add('is-visible');
    return;
  }
  vazio.classList.remove('is-visible');

  const ordenadas = [...categorias].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  ul.innerHTML = ordenadas.map(c => `
    <li class="tag-item">
      <span>${escapeHtml(c)}</span>
      <button class="icon-btn icon-btn--danger" data-nome="${escapeHtml(c)}" title="Remover categoria" aria-label="Remover categoria">✕</button>
    </li>`).join('');
}

function renderizarListaLocais(){
  const ul = document.getElementById('locais-lista');
  const vazio = document.getElementById('locais-empty');
  if (!ul) return;

  if (locais.length === 0){
    ul.innerHTML = '';
    vazio.classList.add('is-visible');
    return;
  }
  vazio.classList.remove('is-visible');

  const ordenados = [...locais].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  ul.innerHTML = ordenados.map(l => `
    <li class="tag-item">
      <span>${escapeHtml(l)}</span>
      <button class="icon-btn icon-btn--danger" data-nome="${escapeHtml(l)}" title="Remover localização" aria-label="Remover localização">✕</button>
    </li>`).join('');
}

function renderizarTudo(){
  renderizarIndicadores();
  renderizarTabelaItens();
  renderizarHistorico();
  renderizarListaCategorias();
  renderizarListaLocais();
}

/* ---------------------------------------------------------
   CADASTRO DE ITEM
   --------------------------------------------------------- */
let idEmEdicao = null;

function configurarFormularioItem(){
  const form = document.getElementById('item-form');

  form.addEventListener('submit', async evento => {
    evento.preventDefault();

    const nome = document.getElementById('f-nome').value.trim();
    const categoria = document.getElementById('f-categoria').value;
    const local = document.getElementById('f-local').value;
    const quantidade = parseInt(document.getElementById('f-qtd').value, 10);
    const minimo = parseInt(document.getElementById('f-min').value, 10);

    if (!nome || !categoria || !local || isNaN(quantidade) || isNaN(minimo)) return;

    bloquearFormulario(form, true);
    try{
      if (idEmEdicao){
        const { data, error } = await supabaseClient
          .from('itens')
          .update({ nome, categoria, local, quantidade, minimo })
          .eq('id', idEmEdicao)
          .select()
          .single();
        if (error) throw error;

        const posicao = itens.findIndex(i => i.id === idEmEdicao);
        itens[posicao] = mapearItem(data);
        mostrarToast(`Item #${itens[posicao].codigo} atualizado.`);
        idEmEdicao = null;
        form.querySelector('.btn-primary').textContent = 'Lançar no manifesto';
      } else {
        const { data, error } = await supabaseClient
          .from('itens')
          .insert({ nome, categoria, local, quantidade, minimo })
          .select()
          .single();
        if (error) throw error;

        const novo = mapearItem(data);
        itens.push(novo);
        mostrarToast(`Item #${novo.codigo} lançado no manifesto.`);
      }
    }catch(erro){
      tratarErro(erro, 'não foi possível salvar o item');
      return;
    }finally{
      bloquearFormulario(form, false);
    }

    renderizarTudo();
    form.reset();
    document.getElementById('f-qtd').value = 0;
    document.getElementById('f-min').value = 1;
  });
}

function iniciarEdicao(id){
  const item = itens.find(i => i.id === id);
  if (!item) return;

  garantirOpcaoSelecionavel('f-categoria', item.categoria);
  garantirOpcaoSelecionavel('f-local', item.local);

  document.getElementById('f-nome').value = item.nome;
  document.getElementById('f-categoria').value = item.categoria;
  document.getElementById('f-local').value = item.local;
  document.getElementById('f-qtd').value = item.quantidade;
  document.getElementById('f-min').value = item.minimo;

  idEmEdicao = id;
  document.querySelector('#item-form .btn-primary').textContent = `Salvar alterações (#${item.codigo})`;
  document.getElementById('f-nome').focus();
}

async function removerItem(id){
  const item = itens.find(i => i.id === id);
  if (!item) return;
  if (!confirm(`Remover o item #${item.codigo} — ${item.nome}? Esta ação não pode ser desfeita.`)) return;

  const { error } = await supabaseClient.from('itens').delete().eq('id', id);
  if (error){
    tratarErro(error, 'não foi possível remover o item');
    return;
  }

  itens = itens.filter(i => i.id !== id);
  // No banco, o histórico do item removido fica com item_id vazio (ON DELETE SET NULL).
  historico.forEach(h => { if (h.itemId === id) h.itemId = null; });
  renderizarTudo();
  mostrarToast(`Item #${item.codigo} removido.`);
}

function configurarAcoesTabela(){
  document.getElementById('items-tbody').addEventListener('click', evento => {
    const botao = evento.target.closest('button[data-acao]');
    if (!botao) return;
    const linha = botao.closest('tr');
    const id = linha.dataset.id;

    if (botao.dataset.acao === 'editar') iniciarEdicao(id);
    if (botao.dataset.acao === 'remover') removerItem(id);
  });
}

/* ---------------------------------------------------------
   BUSCA E FILTRO
   --------------------------------------------------------- */
function configurarBuscaEFiltro(){
  document.getElementById('search-input').addEventListener('input', renderizarTabelaItens);
  document.getElementById('filter-categoria').addEventListener('change', renderizarTabelaItens);
}

/* ---------------------------------------------------------
   MOVIMENTAÇÃO (ENTRADA / SAÍDA)
   --------------------------------------------------------- */
function configurarFormularioMovimentacao(){
  const form = document.getElementById('move-form');
  const dica = document.getElementById('move-hint');

  form.addEventListener('submit', async evento => {
    evento.preventDefault();

    const itemId = document.getElementById('m-item').value;
    const tipo = form.querySelector('input[name="m-tipo"]:checked').value;
    const quantidade = parseInt(document.getElementById('m-qtd').value, 10);
    const responsavel = document.getElementById('m-resp').value.trim();
    const observacao = document.getElementById('m-obs').value.trim();

    const item = itens.find(i => i.id === itemId);
    if (!item || !quantidade || quantidade < 1 || !responsavel) return;

    if (tipo === 'saida' && quantidade > item.quantidade){
      dica.textContent = `Estoque insuficiente: há apenas ${item.quantidade} unidade(s) de "${item.nome}".`;
      dica.style.color = 'var(--rust)';
      return;
    }

    const quantidadeAnterior = item.quantidade;
    const novaQuantidade = quantidadeAnterior + (tipo === 'entrada' ? quantidade : -quantidade);

    bloquearFormulario(form, true);
    try{
      // 1) atualiza o estoque do item
      const upd = await supabaseClient
        .from('itens')
        .update({ quantidade: novaQuantidade })
        .eq('id', item.id)
        .select()
        .single();
      if (upd.error) throw upd.error;

      // 2) registra a movimentação no histórico
      const ins = await supabaseClient
        .from('historico')
        .insert({
          item_id: Number(item.id),
          codigo_item: item.codigo,
          nome_item: item.nome,
          categoria_item: item.categoria,
          tipo,
          quantidade,
          responsavel,
          observacao: observacao || null
        })
        .select()
        .single();

      if (ins.error){
        // Se o histórico falhar, devolve o estoque ao valor anterior.
        await supabaseClient.from('itens').update({ quantidade: quantidadeAnterior }).eq('id', item.id);
        throw ins.error;
      }

      item.quantidade = novaQuantidade;
      historico.push(mapearHistorico(ins.data));
    }catch(erro){
      tratarErro(erro, 'não foi possível registrar a movimentação');
      return;
    }finally{
      bloquearFormulario(form, false);
    }

    renderizarTudo();
    preencherSelectMovimentacao();

    dica.style.color = '';
    dica.textContent = `${tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${quantidade} unidade(s) registrada para #${item.codigo} — ${item.nome}.`;
    mostrarToast('Movimentação registrada no livro.');

    form.reset();
    document.getElementById('m-qtd').value = 1;
    document.getElementById('m-item').value = itemId;
  });
}

/* ---------------------------------------------------------
   CADASTRO DE CATEGORIAS
   --------------------------------------------------------- */
function configurarFormularioCategoria(){
  const form = document.getElementById('categoria-form');
  if (!form) return;

  form.addEventListener('submit', async evento => {
    evento.preventDefault();
    const campo = document.getElementById('cat-nome');
    const nome = campo.value.trim();
    if (!nome) return;

    if (categorias.some(c => c.toLowerCase() === nome.toLowerCase())){
      mostrarToast('Essa categoria já está cadastrada.');
      return;
    }

    bloquearFormulario(form, true);
    const { error } = await supabaseClient.from('categorias').insert({ nome });
    bloquearFormulario(form, false);
    if (error){
      tratarErro(error, 'não foi possível cadastrar a categoria');
      return;
    }

    categorias.push(nome);
    renderizarListaCategorias();
    atualizarSelectsCategorias();
    campo.value = '';
    campo.focus();
    mostrarToast(`Categoria "${nome}" cadastrada.`);
  });

  document.getElementById('categorias-lista').addEventListener('click', evento => {
    const botao = evento.target.closest('button[data-nome]');
    if (!botao) return;
    removerCategoria(botao.dataset.nome);
  });
}

async function removerCategoria(nome){
  const emUso = itens.some(i => i.categoria === nome);
  if (emUso){
    alert(`Não é possível remover "${nome}": ainda há itens cadastrados nessa categoria.`);
    return;
  }
  if (!confirm(`Remover a categoria "${nome}"?`)) return;

  const { error } = await supabaseClient.from('categorias').delete().eq('nome', nome);
  if (error){
    tratarErro(error, 'não foi possível remover a categoria');
    return;
  }

  categorias = categorias.filter(c => c !== nome);
  renderizarListaCategorias();
  atualizarSelectsCategorias();
  mostrarToast(`Categoria "${nome}" removida.`);
}

/* ---------------------------------------------------------
   CADASTRO DE LOCALIZAÇÕES
   --------------------------------------------------------- */
function configurarFormularioLocal(){
  const form = document.getElementById('local-form');
  if (!form) return;

  form.addEventListener('submit', async evento => {
    evento.preventDefault();
    const campo = document.getElementById('loc-nome');
    const nome = campo.value.trim();
    if (!nome) return;

    if (locais.some(l => l.toLowerCase() === nome.toLowerCase())){
      mostrarToast('Essa localização já está cadastrada.');
      return;
    }

    bloquearFormulario(form, true);
    const { error } = await supabaseClient.from('locais').insert({ nome });
    bloquearFormulario(form, false);
    if (error){
      tratarErro(error, 'não foi possível cadastrar a localização');
      return;
    }

    locais.push(nome);
    renderizarListaLocais();
    atualizarSelectLocais();
    campo.value = '';
    campo.focus();
    mostrarToast(`Localização "${nome}" cadastrada.`);
  });

  document.getElementById('locais-lista').addEventListener('click', evento => {
    const botao = evento.target.closest('button[data-nome]');
    if (!botao) return;
    removerLocal(botao.dataset.nome);
  });
}

async function removerLocal(nome){
  const emUso = itens.some(i => i.local === nome);
  if (emUso){
    alert(`Não é possível remover "${nome}": ainda há itens cadastrados nessa localização.`);
    return;
  }
  if (!confirm(`Remover a localização "${nome}"?`)) return;

  const { error } = await supabaseClient.from('locais').delete().eq('nome', nome);
  if (error){
    tratarErro(error, 'não foi possível remover a localização');
    return;
  }

  locais = locais.filter(l => l !== nome);
  renderizarListaLocais();
  atualizarSelectLocais();
  mostrarToast(`Localização "${nome}" removida.`);
}

/* ---------------------------------------------------------
   CONSULTAS (data, mês, categoria, tipo)
   --------------------------------------------------------- */
function obterCategoriaDoRegistro(h){
  if (h.categoriaItem) return h.categoriaItem;
  const item = itens.find(i => i.id === h.itemId);
  return item ? item.categoria : '';
}

function obterHistoricoFiltrado(filtros){
  return historico.filter(h => {
    if (filtros.data){
      const d = new Date(h.data);
      const dataIso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (dataIso !== filtros.data) return false;
    } else if (filtros.mes){
      const d = new Date(h.data);
      const mesIso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      if (mesIso !== filtros.mes) return false;
    }

    if (filtros.categoria && obterCategoriaDoRegistro(h) !== filtros.categoria) return false;
    if (filtros.tipo && h.tipo !== filtros.tipo) return false;

    return true;
  });
}

function executarConsulta(){
  const filtros = {
    data: document.getElementById('c-data').value,
    mes: document.getElementById('c-mes').value,
    categoria: document.getElementById('c-categoria').value,
    tipo: document.getElementById('c-tipo').value
  };
  renderizarResultadoConsulta(obterHistoricoFiltrado(filtros));
}

function renderizarResultadoConsulta(lista){
  const tbody = document.getElementById('consulta-tbody');
  const vazio = document.getElementById('consulta-empty');
  const resumo = document.getElementById('consulta-resumo');

  if (lista === null){
    tbody.innerHTML = '';
    resumo.innerHTML = '';
    vazio.textContent = 'Ajuste os filtros e toque em "Consultar" para ver os resultados.';
    vazio.classList.add('is-visible');
    return;
  }

  if (lista.length === 0){
    tbody.innerHTML = '';
    resumo.innerHTML = '';
    vazio.textContent = 'Nenhuma movimentação encontrada para os filtros selecionados.';
    vazio.classList.add('is-visible');
    return;
  }
  vazio.classList.remove('is-visible');

  const ordenado = [...lista].sort((a, b) => new Date(b.data) - new Date(a.data));
  const totalEntradas = ordenado.filter(h => h.tipo === 'entrada').reduce((s, h) => s + h.quantidade, 0);
  const totalSaidas = ordenado.filter(h => h.tipo === 'saida').reduce((s, h) => s + h.quantidade, 0);

  resumo.innerHTML = `
    <span class="consulta-resumo-item"><strong>${ordenado.length}</strong> registro(s)</span>
    <span class="consulta-resumo-item consulta-resumo-ok">Entradas: <strong>${totalEntradas}</strong></span>
    <span class="consulta-resumo-item consulta-resumo-baixo">Saídas: <strong>${totalSaidas}</strong></span>
  `;

  tbody.innerHTML = ordenado.map(h => `
    <tr>
      <td>${formatarDataHora(h.data)}</td>
      <td>#${h.codigoItem} — ${escapeHtml(h.nomeItem)}</td>
      <td>${escapeHtml(obterCategoriaDoRegistro(h) || '—')}</td>
      <td><span class="stamp ${h.tipo === 'entrada' ? 'stamp--ok' : 'stamp--baixo'}">${h.tipo === 'entrada' ? 'Entrada' : 'Saída'}</span></td>
      <td>${h.quantidade}</td>
      <td>${escapeHtml(h.responsavel)}</td>
      <td>${escapeHtml(h.observacao || '—')}</td>
    </tr>`).join('');
}

function configurarFormularioConsulta(){
  const form = document.getElementById('consulta-form');
  if (!form) return;

  form.addEventListener('submit', evento => {
    evento.preventDefault();
    executarConsulta();
  });

  document.getElementById('c-data').addEventListener('change', () => {
    if (document.getElementById('c-data').value) document.getElementById('c-mes').value = '';
  });
  document.getElementById('c-mes').addEventListener('change', () => {
    if (document.getElementById('c-mes').value) document.getElementById('c-data').value = '';
  });

  document.getElementById('btn-limpar-consulta').addEventListener('click', () => {
    form.reset();
    renderizarResultadoConsulta(null);
  });

  renderizarResultadoConsulta(null);
}

/* ---------------------------------------------------------
   INICIALIZAÇÃO
   --------------------------------------------------------- */
async function inicializar(){
  const sessao = await exigirSessao();
  if (!sessao) return; // sem sessão válida, já foi redirecionado ao login

  document.body.classList.remove('auth-pending');
  configurarCabecalhoSessao(sessao);

  // Sugere o usuário logado como responsável pela movimentação.
  const campoResp = document.getElementById('m-resp');
  if (campoResp && !campoResp.value) campoResp.value = sessao.nome;

  // Sessão encerrada em outra aba ou expirada: volta ao login.
  supabaseClient.auth.onAuthStateChange((evento) => {
    if (evento === 'SIGNED_OUT') window.location.replace('login.html');
  });

  configurarAbas();
  configurarFormularioItem();
  configurarAcoesTabela();
  configurarBuscaEFiltro();
  configurarFormularioMovimentacao();
  configurarFormularioCategoria();
  configurarFormularioLocal();
  configurarFormularioConsulta();

  atualizarRelogio();
  setInterval(atualizarRelogio, 1000);

  // Busca os dados no Supabase e só então desenha a tela.
  await carregarDados();

  atualizarSelectsCategorias();
  atualizarSelectLocais();
  renderizarTudo();
  preencherSelectMovimentacao();
}

document.addEventListener('DOMContentLoaded', inicializar);
