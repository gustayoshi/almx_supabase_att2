/* Tela de acesso: entrar, criar conta e recuperar senha. */
const SENHA_MIN = 8;

document.addEventListener('DOMContentLoaded', async () => {
  // Já logado? Vai direto para o sistema.
  if (await obterSessao()){
    window.location.replace('index.html');
    return;
  }

  const views = {
    entrar:   document.getElementById('view-entrar'),
    cadastro: document.getElementById('view-cadastro'),
    recuperar:document.getElementById('view-recuperar')
  };
  const msg = document.getElementById('login-msg');
  const titulos = {
    entrar: 'Entrar',
    cadastro: 'Criar conta',
    recuperar: 'Recuperar senha'
  };
  const tag = document.getElementById('login-tag');

  function mostrar(nome){
    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== nome; });
    tag.textContent = titulos[nome].toUpperCase();
    aviso('');
    const primeiro = views[nome].querySelector('input');
    if (primeiro) primeiro.focus();
  }

  function aviso(texto, ok){
    msg.textContent = texto;
    msg.classList.toggle('is-visible', !!texto);
    msg.classList.toggle('is-ok', !!ok);
  }

  function ocupado(form, sim){
    form.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = sim; });
  }

  document.querySelectorAll('[data-view]').forEach(el => {
    el.addEventListener('click', () => mostrar(el.dataset.view));
  });

  /* ---------- ENTRAR ---------- */
  const formEntrar = document.getElementById('login-form');
  formEntrar.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('l-email').value.trim().toLowerCase();
    const senha = document.getElementById('l-senha').value;

    ocupado(formEntrar, true);
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password: senha });
    ocupado(formEntrar, false);

    if (error){
      aviso(traduzirErroAuth(error));
      document.getElementById('l-senha').value = '';
      document.getElementById('l-senha').focus();
      return;
    }
    window.location.replace('index.html');
  });

  /* ---------- CADASTRO ---------- */
  const formCad = document.getElementById('cadastro-form');
  formCad.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = document.getElementById('c-nome').value.trim();
    const email = document.getElementById('c-email').value.trim().toLowerCase();
    const senha = document.getElementById('c-senha').value;
    const senha2 = document.getElementById('c-senha2').value;

    if (nome.length < 3) return aviso('Informe seu nome completo (ou nome de guerra).');
    if (senha.length < SENHA_MIN) return aviso(`A senha deve ter ao menos ${SENHA_MIN} caracteres.`);
    if (senha !== senha2) return aviso('As senhas não conferem.');

    ocupado(formCad, true);
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password: senha,
      options: {
        data: { nome },
        emailRedirectTo: new URL('login.html', window.location.href).href
      }
    });
    ocupado(formCad, false);

    if (error) return aviso(traduzirErroAuth(error));

    // E-mail já cadastrado (com confirmação ligada, o Supabase devolve usuário sem identidades).
    if (data.user && data.user.identities && data.user.identities.length === 0){
      return aviso('Este e-mail já está cadastrado.');
    }

    if (data.session){
      // Confirmação de e-mail desligada no projeto: já entra logado.
      window.location.replace('index.html');
      return;
    }

    formCad.reset();
    mostrar('entrar');
    aviso('Conta criada! Enviamos um link de confirmação para o seu e-mail.', true);
  });

  /* ---------- RECUPERAR SENHA ---------- */
  const formRec = document.getElementById('recuperar-form');
  formRec.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('r-email').value.trim().toLowerCase();

    ocupado(formRec, true);
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: new URL('reset.html', window.location.href).href
    });
    ocupado(formRec, false);

    if (error) return aviso(traduzirErroAuth(error));
    aviso('Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.', true);
    formRec.reset();
  });
});
