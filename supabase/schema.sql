-- Retequeños: tablas, permisos y oferta diaria automática.
-- Pégalo completo en Supabase → SQL Editor → Run.

create table if not exists ofertas (
  id       text primary key,
  dia      smallint check (dia between 0 and 6),      -- oferta semanal: 0 domingo … 6 sábado
  fecha    date,                                        -- oferta del día puntual (gana sobre la semanal)
  titulo   text not null,
  mensaje  text not null,
  pct      smallint not null check (pct between 0 and 90),
  alcance  text not null default 'toda',                -- 'toda' | 'cat:Pizzas' | 'ids:promo-familiar,promo-duo'
  activa   boolean not null default true,
  creado   timestamptz not null default now()
);

create table if not exists suscripciones (
  endpoint text primary key,
  p256dh   text not null,
  auth     text not null,
  creado   timestamptz not null default now()
);

-- Clientes registrados (se crea solo al registrarse). es_admin = cuenta del local.
create table if not exists perfiles (
  id         uuid primary key references auth.users on delete cascade,
  nombre     text,
  celular    text,
  direccion  text,
  referencia text,
  es_admin   boolean not null default false,
  creado     timestamptz not null default now()
);

create or replace function crear_perfil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, celular)
  values (new.id, new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'celular')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users for each row execute function crear_perfil();

create or replace function es_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select es_admin from perfiles where id = auth.uid()), false)
$$;

create table if not exists pedidos (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users on delete set null,
  creado     timestamptz not null default now(),
  modo       text not null default 'delivery',   -- 'delivery' (Retedelivery) | 'retiro' (Pide y retira)
  nombre     text not null,
  celular    text not null,
  direccion  text not null,
  referencia text,
  pago       text not null,
  detalle    jsonb not null,
  total      numeric(8,2) not null,
  estado     text not null default 'recibido'
);

alter table ofertas       enable row level security;
alter table suscripciones enable row level security;
alter table pedidos       enable row level security;
alter table perfiles      enable row level security;

-- Cualquiera ve las ofertas; solo el local (es_admin) las cambia.
create policy "ver ofertas"      on ofertas for select using (true);
create policy "local edita"      on ofertas for all to authenticated using (es_admin()) with check (es_admin());
-- Los clientes se suscriben a avisos; solo el local ve cuántos hay.
create policy "suscribirse"      on suscripciones for insert with check (true);
create policy "local ve subs"    on suscripciones for select to authenticated using (es_admin());
-- Cada cliente ve y edita solo su perfil; el local ve todos.
create policy "mi perfil"        on perfiles for select to authenticated using (id = auth.uid() or es_admin());
create policy "edito mi perfil"  on perfiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Nadie puede volverse "local" desde la app: solo se pueden cambiar estos campos.
revoke update on perfiles from anon, authenticated;
grant update (nombre, celular, direccion, referencia) on perfiles to authenticated;
-- Pedidos: cualquiera pide (con o sin cuenta); cada cliente ve los suyos; el local ve y cambia todos.
create policy "crear pedido"     on pedidos for insert with check (user_id is null or user_id = auth.uid());
create policy "mis pedidos"      on pedidos for select to authenticated using (user_id = auth.uid() or es_admin());
create policy "local actualiza"  on pedidos for update to authenticated using (es_admin());

-- Calendario semanal inicial (se puede cambiar desde el panel).
insert into ofertas (id, dia, titulo, mensaje, pct, alcance) values
 ('lun',1,'Lunes de pizza','Hoy todas las pizzas familiares con 10 % de descuento pidiendo por la app.',10,'cat:Pizzas'),
 ('mar',2,'Martes de Retequeños','¡Toda la carta con 10 % de descuento pidiendo por la web o la app!',10,'toda'),
 ('mie',3,'Miércoles de especiales','Ají de gallina, cheddar, chocolate y más: tequeños especiales con 15 % menos.',15,'cat:Especiales'),
 ('jue',4,'Jueves de combos','Todos los combos y promos con 10 % de descuento solo en la app.',10,'cat:Combos'),
 ('vie',5,'Viernes de amigos','Promo Familiar (40 tequeños + gaseosa 2 L) con 15 % menos. ¡Arma la junta!',15,'ids:promo-familiar'),
 ('sab',6,'Sábado Tequepizza','Pizza + tequeños: Tequepizza, Mundo de Sabores y Doble Tentación con 12 % menos.',12,'ids:promo-tequepizza,promo-mundo,promo-tentacion'),
 ('dom',0,'Domingo familiar','Doble Placer (2 pizzas + Pepsi 1 L) con 10 % menos para cerrar la semana.',10,'ids:promo-placer')
on conflict (id) do nothing;

-- Para volver tu cuenta la del local (después de registrarte en la app con tu correo):
-- update perfiles set es_admin = true where id = (select id from auth.users where email = 'TU_CORREO');

-- Notificación automática todos los días a las 4:30 p. m. de Tacna (21:30 UTC).
-- Antes: Database → Extensions → activa pg_cron y pg_net.
-- Reemplaza TU-PROYECTO, TU_ANON_KEY y TU_CLAVE_CRON (la misma que pongas en el secreto CRON_SECRET).
select cron.schedule(
  'oferta-diaria',
  '30 21 * * *',
  $$
  select net.http_post(
    url     := 'https://TU-PROYECTO.supabase.co/functions/v1/enviar-oferta-diaria',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer TU_ANON_KEY','x-cron-secret','TU_CLAVE_CRON'),
    body    := '{}'::jsonb
  );
  $$
);
