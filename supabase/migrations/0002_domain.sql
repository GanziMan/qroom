-- StayLabel — 0002_domain.sql (PRD v1.0 §5 sections 5-9, with fixes listed in DECISIONS.md)

-- 5) 도메인: 숙소 -----------------------------------------------------------
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  property_type text check (property_type in ('apartment','house','villa','guesthouse','room','other')),
  town text,                                -- "Mangwon-dong, Seoul" (정확한 주소는 게스트 페이지에 자동 노출하지 않음)
  timezone text not null default 'Asia/Seoul',
  host_lang text not null default 'en',     -- 호스트가 입력하는 원문 언어
  default_guest_lang text not null default 'en',
  languages text[] not null default '{en}', -- 활성화된 게스트 언어 (en,ko,ja,zh-Hans,es,de,fr,pt)
  accent_color text default '#111827',
  cover_path text,                          -- 'uploads' 버킷
  listing_url text,                         -- 참고용(스크래핑 안 함)
  listing_source jsonb,                     -- {type:'text'|'screenshot'|'url_meta', raw_text, ocr_text}
  guide_code text not null unique default public.random_code(8),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  guide_draft jsonb,                        -- S8 초안 결과
  questions_for_host jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index properties_user_idx on public.properties(user_id, created_at desc);
alter table public.properties enable row level security;
create policy "own properties" on public.properties for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create trigger properties_touch before update on public.properties for each row execute function public.touch_updated_at();

-- 6) 도메인: 가이드 섹션과 번역 ---------------------------------------------
create table public.guide_sections (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('welcome','checkin','wifi','house_rules','appliances','trash','checkout','neighborhood','emergency','custom')),
  sort_order int not null default 0,
  is_visible boolean not null default true,
  is_private boolean not null default false,   -- true면 /a/{token} 비공개 도착 링크에서만 노출(도어락 코드 등)
  icon text,                                    -- lucide 아이콘 이름
  title text not null,
  body text,                                    -- 제한 마크다운(굵게·불릿·링크만)
  items jsonb not null default '[]',            -- [{label, value, icon}] (Wi-Fi 등 구조화 항목)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guide_sections_property_idx on public.guide_sections(property_id, sort_order);
alter table public.guide_sections enable row level security;
create policy "own guide sections" on public.guide_sections for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create trigger guide_sections_touch before update on public.guide_sections for each row execute function public.touch_updated_at();

create table public.section_translations (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.guide_sections(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  lang text not null,
  title text,
  body text,
  items jsonb,
  status text not null default 'ready' check (status in ('pending','ready','failed','stale')),
  is_edited boolean not null default false,   -- 호스트가 직접 수정한 번역(재번역 시 보존)
  source_hash text,                           -- 원문 해시: 바뀌면 stale 판정
  model text,
  updated_at timestamptz not null default now(),
  unique(section_id, lang)
);
create index section_translations_property_idx on public.section_translations(property_id, lang);
alter table public.section_translations enable row level security;
create policy "own section translations" on public.section_translations for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 7) 도메인: 가전 · 라벨 ----------------------------------------------------
create table public.appliances (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,                         -- 호스트 표기 "보일러" (비우면 AI device_name_en)
  device_type text,                           -- boiler | air_conditioner | ... (src/lib/appliances/types.ts)
  device_name_en text,
  brand text,
  model text,
  icon text,
  status text not null default 'draft'
    check (status in ('draft','queued','analyzing','needs_review','ready','failed')),
  photo_paths text[] not null default '{}',   -- 'uploads' 버킷: {user_id}/{property_id}/{appliance_id}/{i}.jpg (정규화 2000px)
  primary_photo_index int not null default 0,
  photo_width int,
  photo_height int,
  detected_lang text,                         -- 버튼에 적힌 원문 언어(ko, ja, de ...)
  analysis jsonb,                             -- Pass A 원본(controls, steps, safety_notes, confidence ...)
  analysis_model text,
  verification jsonb,                         -- Pass C 결과 요약
  summary_i18n jsonb not null default '{}',   -- { "en": {"name","summary","safety_notes":[...]}, "ja": {...} }
  steps jsonb not null default '[]',          -- [{order, text_en, warning, i18n:{en,ja,...}}]
  pins_path text,                             -- 'renders' 버킷: .../pins-{hash}.webp (언어 중립 번호 핀)
  qr_code text,                               -- qr_codes.code (kind='appliance'), 승인 시 발급
  is_published boolean not null default true,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  analyzed_at timestamptz,
  approved_at timestamptz
);
create index appliances_property_idx on public.appliances(property_id, created_at);
create index appliances_user_idx on public.appliances(user_id);
alter table public.appliances enable row level security;
create policy "own appliances" on public.appliances for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create trigger appliances_touch before update on public.appliances for each row execute function public.touch_updated_at();

create table public.appliance_labels (
  id uuid primary key default gen_random_uuid(),
  appliance_id uuid not null references public.appliances(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  idx int not null,                           -- 화면에 표시되는 번호(1..N), unique(appliance_id, idx)
  photo_index int not null default 0,         -- 어느 사진 위의 박스인지
  text_original text,                         -- 기기에 적힌 원문 그대로 ("실내온도")
  legible boolean not null default true,
  kind text not null default 'button'
    check (kind in ('button','dial','display','switch','led','slider','label','port','other')),
  box jsonb not null,                         -- 정규화 0~1000 {"x","y","w","h"}
  shape text not null default 'rect' check (shape in ('rect','circle')),
  function_en text,                           -- 쉬운 영어 설명
  action_en text,                             -- 누르면/돌리면 어떻게 되는지
  risk text not null default 'safe' check (risk in ('safe','caution','danger')),
  confidence numeric(4,3),
  is_verified boolean not null default false, -- Pass C 통과 + 호스트 확인
  is_host_added boolean not null default false,
  i18n jsonb not null default '{}',           -- { "en": {"label","function","action"}, "ja": {...} }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appliance_labels_idx_unique unique (appliance_id, idx) deferrable initially deferred
);
create index appliance_labels_idx on public.appliance_labels(appliance_id, idx);
alter table public.appliance_labels enable row level security;
create policy "own appliance labels" on public.appliance_labels for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create trigger appliance_labels_touch before update on public.appliance_labels for each row execute function public.touch_updated_at();

-- 8) 도메인: QR 코드 · 스캔 --------------------------------------------------
create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  appliance_id uuid references public.appliances(id) on delete cascade,
  kind text not null check (kind in ('guide','appliance')),
  code text not null unique default public.random_code(7),
  label text,                                 -- 스티커에 인쇄할 표시명 ("A1")
  scans_count int not null default 0,
  last_scanned_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index qr_codes_property_idx on public.qr_codes(property_id);
alter table public.qr_codes enable row level security;
create policy "own qr codes" on public.qr_codes for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- 가이드 QR: 숙소 발행 시(kind='guide', appliance_id is null) 1개. 회전 시 is_active=false + 새 행.

create table public.qr_scans (
  id bigint generated always as identity primary key,
  qr_code_id uuid not null references public.qr_codes(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  appliance_id uuid references public.appliances(id) on delete set null,
  lang text,
  country text,                               -- Vercel geo 헤더(국가 코드만)
  device_type text,                           -- mobile | tablet | desktop | bot | unknown
  referrer text,
  ip_hash text,                               -- HMAC-SHA256(IP, SCAN_HASH_PEPPER). 원본 IP 미저장
  scanned_at timestamptz not null default now()
);
create index qr_scans_code_idx on public.qr_scans(qr_code_id, scanned_at desc);
create index qr_scans_property_idx on public.qr_scans(property_id, scanned_at desc);
alter table public.qr_scans enable row level security;
create policy "own scans read" on public.qr_scans for select using (
  exists (select 1 from public.qr_codes q where q.id = qr_code_id and q.user_id = auth.uid())
);
-- INSERT는 서버(service_role)만: /q/[code] 라우트에서 기록

-- 9) 도메인: 출력물 · 예약별 비공개 링크 -------------------------------------
create table public.print_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  kind text not null check (kind in ('sticker_sheet','poster_a5','wifi_card','appliance_card')),
  lang text,
  storage_path text not null,                 -- 'exports' 비공개 버킷
  meta jsonb,                                 -- {appliance_ids:[...], pages:1, watermarked:false}
  created_at timestamptz not null default now()
);
create index print_exports_property_idx on public.print_exports(property_id, created_at desc);
alter table public.print_exports enable row level security;
create policy "own exports read" on public.print_exports for select using (auth.uid() = user_id);

create table public.booking_access (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique default public.random_code(20),
  guest_name text,                            -- 호스트 메모 "Sarah · Dec 21–26"
  checkin_date date,
  checkout_date date,
  expires_at timestamptz,                     -- 기본: 체크아웃 다음날 23:59 (호스트 조정 가능)
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
create index booking_access_property_idx on public.booking_access(property_id);
alter table public.booking_access enable row level security;
create policy "own booking links" on public.booking_access for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- QR scan: insert + counter in one call. Returns where /q/[code] should redirect.
create or replace function public.log_scan(
  p_code text, p_lang text, p_country text, p_device text, p_referrer text, p_ip_hash text, p_count boolean)
returns table (kind text, guide_code text, appliance_code text, languages text[], default_lang text, is_active boolean)
language plpgsql security definer set search_path = '' as $$
declare q public.qr_codes%rowtype; p public.properties%rowtype;
begin
  select * into q from public.qr_codes where code = p_code;
  if not found then return; end if;
  select * into p from public.properties where id = q.property_id;
  if q.is_active and p_count then
    insert into public.qr_scans(qr_code_id, property_id, appliance_id, lang, country, device_type, referrer, ip_hash)
    values (q.id, q.property_id, q.appliance_id, p_lang, p_country, p_device, p_referrer, p_ip_hash);
    update public.qr_codes set scans_count = scans_count + 1, last_scanned_at = now() where id = q.id;
  end if;
  return query select q.kind, p.guide_code, case when q.kind = 'appliance' then q.code end,
                      p.languages, p.default_guest_lang, q.is_active;
end $$;
revoke all on function public.log_scan(text,text,text,text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.log_scan(text,text,text,text,text,text,boolean) to service_role;
