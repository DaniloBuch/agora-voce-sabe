-- =====================================================================
-- Sugestões de categoria e tags (migração 014)
--
-- Na busca do site, os produtos que estão SEM categoria ou SEM tags ganham
-- o botão "Sugerir": quem usa o site propõe a categoria e as tags (já vem
-- um palpite automático tirado dos produtos parecidos). A sugestão fica
-- PENDENTE até alguém com login revisar na aba "Sugestões" do painel, que
-- pode editar, aprovar (grava no produto e entra no Histórico) ou recusar.
--
-- O site (anônimo) só consegue ENVIAR sugestões: não lê nem altera nada.
-- Cole no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
-- O mesmo conteúdo já está no schema.sql.
-- =====================================================================

-- 1) Tabela
create table if not exists public.sugestoes_classificacao (
  id          bigint      generated always as identity primary key,
  sku         text        not null references public.produtos (sku) on delete cascade,
  categoria   text        not null default '' check (length(categoria) <= 80),
  tags        text        not null default '' check (length(tags) <= 400),
  autor       text        not null default '' check (length(autor) <= 80),
  observacao  text        not null default '' check (length(observacao) <= 300),
  status      text        not null default 'pendente' check (status in ('pendente', 'aprovada', 'recusada')),
  criado_em   timestamptz not null default now(),
  revisado_em timestamptz,
  check (categoria <> '' or tags <> '')
);
create index if not exists sugestoes_classificacao_status_idx
  on public.sugestoes_classificacao (status, criado_em desc);

-- 2) Padroniza (sem espaços sobrando; tags em maiúsculas, sem repetir, separadas por ", ")
--    e segura abuso: no máximo 10 sugestões pendentes por produto.
create or replace function public.normalizar_sugestao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.sku        := btrim(new.sku);
  new.categoria  := btrim(coalesce(new.categoria, ''));
  if new.categoria = '-' then new.categoria := ''; end if;
  new.tags       := public.mesclar_tags('', upper(coalesce(new.tags, '')));
  new.autor      := btrim(coalesce(new.autor, ''));
  new.observacao := btrim(coalesce(new.observacao, ''));
  if tg_op = 'INSERT' then
    new.status := 'pendente';
    new.revisado_em := null;
    new.criado_em := now();
    if (select count(*) from public.sugestoes_classificacao s
        where s.sku = new.sku and s.status = 'pendente') >= 10 then
      raise exception 'Este produto já tem muitas sugestões aguardando revisão.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sugestoes_normalizar on public.sugestoes_classificacao;
create trigger sugestoes_normalizar
  before insert or update on public.sugestoes_classificacao
  for each row execute function public.normalizar_sugestao();

-- 3) Aprovar: grava a categoria (se vier) e ACRESCENTA as tags no produto, numa
--    transação só, e marca a sugestão como aprovada com o que foi gravado.
--    p_id nulo = sugestão automática do painel (não há linha na tabela).
create or replace function public.aprovar_sugestao(
  p_sku       text,
  p_categoria text default '',
  p_tags      text default '',
  p_id        bigint default null
)
returns void
language plpgsql
as $$
declare
  v_cat  text := btrim(coalesce(p_categoria, ''));
  v_tags text := public.mesclar_tags('', upper(coalesce(p_tags, '')));
begin
  if v_cat = '-' then v_cat := ''; end if;
  if v_cat = '' and v_tags = '' then
    raise exception 'Informe uma categoria ou ao menos uma tag para aprovar.';
  end if;
  update public.produtos p
     set categoria = case when v_cat <> '' then v_cat else p.categoria end,
         tags      = case when v_tags <> '' then public.mesclar_tags(p.tags, v_tags) else p.tags end
   where p.sku = btrim(p_sku);
  if not found then
    raise exception 'Produto não encontrado (talvez já tenha sido excluído).';
  end if;
  if p_id is not null then
    update public.sugestoes_classificacao
       set status = 'aprovada', categoria = v_cat, tags = v_tags, revisado_em = now()
     where id = p_id;
  end if;
end;
$$;

-- 4) Permissões: o site (anônimo) só envia sugestões; quem tem login revisa
alter table public.sugestoes_classificacao enable row level security;
drop policy if exists "sugestoes_insert_site" on public.sugestoes_classificacao;
drop policy if exists "sugestoes_select_painel" on public.sugestoes_classificacao;
drop policy if exists "sugestoes_insert_painel" on public.sugestoes_classificacao;
drop policy if exists "sugestoes_update_painel" on public.sugestoes_classificacao;
drop policy if exists "sugestoes_delete_painel" on public.sugestoes_classificacao;
create policy "sugestoes_insert_site" on public.sugestoes_classificacao
  for insert to anon with check (status = 'pendente');
create policy "sugestoes_select_painel" on public.sugestoes_classificacao
  for select to authenticated using (true);
create policy "sugestoes_insert_painel" on public.sugestoes_classificacao
  for insert to authenticated with check (true);
create policy "sugestoes_update_painel" on public.sugestoes_classificacao
  for update to authenticated using (true) with check (true);
create policy "sugestoes_delete_painel" on public.sugestoes_classificacao
  for delete to authenticated using (true);
revoke all on public.sugestoes_classificacao from anon;
grant insert on public.sugestoes_classificacao to anon;
grant select, insert, update, delete on public.sugestoes_classificacao to authenticated;

revoke execute on function public.aprovar_sugestao(text, text, text, bigint) from public, anon;
grant execute on function public.aprovar_sugestao(text, text, text, bigint) to authenticated;
