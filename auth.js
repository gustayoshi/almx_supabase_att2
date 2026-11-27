/* =========================================================
   CONTROLE DE ACESSO — TG 02-076
   Autenticação com Supabase Auth (e-mail + senha).
   O papel (admin / usuario) fica na tabela public.profiles
   e é protegido por RLS no banco — o front-end só o exibe.
   Requer: supabase-js + supabase-config.js carregados antes.
   ========================================================= */

/* Traduz as mensagens de erro mais comuns do Supabase Auth. */
function traduzirErroAuth(erro){
  const msg = (erro && erro.message ? erro.message : '').toLowerCase();
  if (msg.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (msg.includes('email not confirmed'))       return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).';
  if (msg.includes('already registered') || msg.includes('already been registered'))
                                                 return 'Este e-mail já está cadastrado.';
  if (msg.includes('password should be at least')) return 'A senha é curta demais.';
  if (msg.includes('same password') || msg.includes('different from the old'))
                                                 return 'A nova senha deve ser diferente da anterior.';
  if (msg.includes('rate limit') || msg.includes('too many'))
                                                 return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
  if (msg.includes('invalid email') || msg.includes('unable to validate email'))
                                                 return 'E-mail inválido.';
  if (msg.includes('failed to fetch') || msg.includes('network'))
                                                 return 'Sem conexão com o servidor.';
  return 'Não foi possível concluir: ' + (erro && erro.message ? erro.message : 'erro desconhecido');
}

/* Lê o perfil (nome + papel) do usuário logado. */
async function carregarPerfil(user){
  const { data, error } = await supabaseClient
    .from('profiles')
    .select('nome, papel')
    .eq('id', user.id)
    .maybeSingle();

  if (error) console.error('Erro ao ler perfil', error);

  return {
    id: user.id,
    email: user.email,
    nome: (data && data.nome) || (user.user_metadata && user.user_metadata.nome) || user.email,
    papel: (data && data.papel) || 'usuario'
  };
}

/* Retorna a sessão (com perfil) ou null se não estiver logado. */
async function obterSessao(){
  const { data, error } = await supabaseClient.auth.getSession();
  if (error || !data.session) return null;
  return carregarPerfil(data.session.user);
}

async function encerrarSessao(){
  await supabaseClient.auth.signOut();
  window.location.replace('login.html');
}

/* Garante sessão válida; senão manda para o login e retorna null. */
async function exigirSessao(){
  const sessao = await obterSessao();
  if (!sessao){
    window.location.replace('login.html');
    return null;
  }
  return sessao;
}

/* Aplica o papel ao <body> (CSS) e preenche o cabeçalho + botão sair. */
function configurarCabecalhoSessao(sessao){
  document.body.classList.remove('role-admin', 'role-usuario');
  document.body.classList.add('role-' + sessao.papel);

  const nomeEl = document.getElementById('session-name');
  const papelEl = document.getElementById('session-role');
  const btnSair = document.getElementById('btn-logout');

  if (nomeEl) nomeEl.textContent = sessao.nome;
  if (papelEl) papelEl.textContent = sessao.papel === 'admin' ? 'Administrador' : 'Usuário comum';
  if (btnSair){
    btnSair.addEventListener('click', () => {
      if (confirm('Encerrar sessão e voltar à tela de login?')) encerrarSessao();
    });
  }
}
