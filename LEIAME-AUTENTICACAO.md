# Login, cadastro e recuperação de senha (Supabase Auth)

## O que foi adicionado
- `login.html` / `login.js` — entrar, criar conta e "esqueci minha senha" (3 abas na mesma tela)
- `reset.html` / `reset.js` — tela aberta pelo link do e-mail para definir a nova senha
- `auth.js` — sessão via Supabase Auth (substitui as contas fixas do front-end)
- `supabase-config.js` — cliente do Supabase compartilhado (saiu do `script.js`)
- `supabase.sql` — script para colar no SQL Editor do Supabase

## Passo a passo
1. Supabase → **SQL Editor → New query** → cole o conteúdo de `supabase.sql` → **Run**.
2. Supabase → **Authentication → URL Configuration**:
   - **Site URL**: endereço onde o sistema está publicado (ex.: `https://seuusuario.github.io/almx/`)
   - **Redirect URLs**: adicione `.../reset.html` e `.../login.html` do mesmo endereço
     (para testar local, adicione também `http://localhost:5500/**` ou a porta que usar).
3. (Opcional) **Authentication → Sign In / Providers → Email**: desligue *Confirm email*
   se quiser que o cadastro já entre logado, sem confirmar por e-mail.
4. Abra `login.html` (use um servidor local, ex.: extensão Live Server — não funciona bem via `file://`),
   crie sua conta. **O primeiro usuário cadastrado vira administrador**; os seguintes são "usuário comum".

## Papéis
| Papel | Pode |
|---|---|
| admin | tudo: itens, categorias, locais, movimentações |
| usuario | consultar e registrar movimentações |

As regras são aplicadas no banco (RLS), não só escondidas na tela.
Para promover alguém: `update public.profiles set papel='admin' where email='...';`

## Observações
- Sem login, o banco não responde a nada (as tabelas ficam fechadas para `anon`).
- O envio de e-mail padrão do Supabase tem limite baixo por hora; para a apresentação, considere
  deixar *Confirm email* desligado ou configurar um SMTP próprio.
