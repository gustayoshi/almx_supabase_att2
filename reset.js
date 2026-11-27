/* Redefinição de senha — aberta pelo link enviado por e-mail.
   O Supabase troca o token da URL por uma sessão temporária de
   "recuperação" e dispara o evento PASSWORD_RECOVERY. */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('reset-form');
  const espera = document.getElementById('reset-espera');
  const msg = document.getElementById('login-msg');

  function aviso(texto, ok){
    msg.textContent = texto;
    msg.classList.toggle('is-visible', !!texto);
    msg.classList.toggle('is-ok', !!ok);
  }

  function liberarFormulario(){
    espera.hidden = true;
    form.hidden = false;
    document.getElementById('n-senha').focus();
  }

  supabaseClient.auth.onAuthStateChange((evento) => {
    if (evento === 'PASSWORD_RECOVERY') liberarFormulario();
  });

  // Se o link for inválido/expirado, nenhum evento chega.
  setTimeout(async () => {
    if (!form.hidden) return;
    const url = window.location.hash + window.location.search;
    if (/error_code|error_description|error=/.test(url)){
      espera.textContent = 'Este link é inválido ou expirou. Solicite um novo na tela de login.';
    } else {
      const { data } = await supabaseClient.auth.getSession();
      if (data.session) liberarFormulario();
      else espera.textContent = 'Link de recuperação não encontrado. Solicite um novo na tela de login.';
    }
  }, 2500);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const senha = document.getElementById('n-senha').value;
    const senha2 = document.getElementById('n-senha2').value;

    if (senha.length < 8) return aviso('A senha deve ter ao menos 8 caracteres.');
    if (senha !== senha2) return aviso('As senhas não conferem.');

    form.querySelector('button[type="submit"]').disabled = true;
    const { error } = await supabaseClient.auth.updateUser({ password: senha });

    if (error){
      form.querySelector('button[type="submit"]').disabled = false;
      return aviso(traduzirErroAuth(error));
    }

    aviso('Senha alterada com sucesso! Redirecionando…', true);
    await supabaseClient.auth.signOut();
    setTimeout(() => window.location.replace('login.html'), 1500);
  });
});
