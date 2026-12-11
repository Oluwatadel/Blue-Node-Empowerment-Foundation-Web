CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  date_time TEXT NOT NULL,
  description TEXT NOT NULL,
  flyer_image TEXT NOT NULL DEFAULT ''
);

ALTER TABLE events ADD COLUMN IF NOT EXISTS banner_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS banner_message TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS banner_info TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS banner_cta_label TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS banner_cta_url TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS banner_days_before INTEGER NOT NULL DEFAULT 15;

CREATE TABLE IF NOT EXISTS programs (
  slug TEXT PRIMARY KEY,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  image_id TEXT NOT NULL DEFAULT '',
  gallery_image_ids JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS social_links (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  href TEXT NOT NULL,
  icon TEXT NOT NULL,
  handle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  portfolio TEXT NOT NULL,
  portfolio_id TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  phone_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  career TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS portfolio_id TEXT NOT NULL DEFAULT '';

ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS portfolio_categories (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL,
  read_at TEXT
);

CREATE TABLE IF NOT EXISTS volunteers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  phone_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  photo_url TEXT NOT NULL DEFAULT '',
  volunteer_code TEXT NOT NULL DEFAULT '',
  position TEXT NOT NULL DEFAULT '',
  profile_token TEXT NOT NULL DEFAULT '',
  card_template TEXT NOT NULL DEFAULT 'classic',
  public_profile_consent BOOLEAN NOT NULL DEFAULT FALSE,
  public_details_consent BOOLEAN NOT NULL DEFAULT FALSE,
  id_download_token TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  occupation TEXT NOT NULL DEFAULT '',
  birth_day SMALLINT,
  birth_month SMALLINT,
  birth_year SMALLINT,
  address TEXT NOT NULL DEFAULT '',
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteer_card_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  primary_color TEXT NOT NULL DEFAULT '#1652bd',
  accent_color TEXT NOT NULL DEFAULT '#ef7628',
  tagline TEXT NOT NULL DEFAULT '',
  founder_name TEXT NOT NULL DEFAULT '',
  founder_title TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  founder_signature_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE volunteer_card_templates ADD COLUMN IF NOT EXISTS front_html TEXT NOT NULL DEFAULT '';
ALTER TABLE volunteer_card_templates ADD COLUMN IF NOT EXISTS back_html TEXT NOT NULL DEFAULT '';
ALTER TABLE volunteer_card_templates ADD COLUMN IF NOT EXISTS founder_signature_url TEXT NOT NULL DEFAULT '';

ALTER TABLE users ADD COLUMN IF NOT EXISTS user_type TEXT NOT NULL DEFAULT 'team';
ALTER TABLE users ADD COLUMN IF NOT EXISTS volunteer_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS member_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN IF NOT EXISTS volunteer_location TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS volunteer_code TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_token TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS id_download_token TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS id_issued_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS card_template TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE users ADD COLUMN IF NOT EXISTS public_profile_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS public_details_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS about TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS occupation TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_day SMALLINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_month SMALLINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_year SMALLINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS volunteer_code TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS profile_token TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS card_template TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS public_profile_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS public_details_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS id_download_token TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS about TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS occupation TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS birth_day SMALLINT;
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS birth_month SMALLINT;
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS birth_year SMALLINT;
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS user_id TEXT;
ALTER TABLE IF EXISTS volunteers ALTER COLUMN status SET DEFAULT 'pending';

UPDATE volunteers SET profile_token = gen_random_uuid()::text WHERE profile_token = '';
UPDATE volunteers SET id_download_token = gen_random_uuid()::text WHERE id_download_token = '';
CREATE UNIQUE INDEX IF NOT EXISTS volunteers_profile_token_unique ON volunteers (profile_token);
CREATE UNIQUE INDEX IF NOT EXISTS volunteers_id_download_token_unique ON volunteers (id_download_token) WHERE id_download_token <> '';
CREATE UNIQUE INDEX IF NOT EXISTS volunteers_code_unique ON volunteers (volunteer_code) WHERE volunteer_code <> '';
CREATE UNIQUE INDEX IF NOT EXISTS users_volunteer_id_unique ON users (volunteer_id);
CREATE UNIQUE INDEX IF NOT EXISTS users_volunteer_profile_token_unique ON users (profile_token) WHERE profile_token <> '';
CREATE UNIQUE INDEX IF NOT EXISTS users_volunteer_download_token_unique ON users (id_download_token) WHERE id_download_token <> '';
DROP INDEX IF EXISTS users_volunteer_code_unique;
CREATE UNIQUE INDEX users_volunteer_code_unique ON users (volunteer_code) WHERE volunteer_code <> '';

INSERT INTO users
  (id, name, portfolio, portfolio_id, image_url, phone_number, email, career, display_order,
   user_type, volunteer_id, member_status, volunteer_location, volunteer_code, position, profile_token,
   id_download_token, id_issued_at, card_template, public_profile_consent, public_details_consent,
   about, occupation, birth_day, birth_month, birth_year, address, social_links)
SELECT COALESCE(NULLIF(v.user_id, ''), 'volunteer-user-' || v.id), v.name, 'Volunteers', '', v.photo_url,
       v.phone_number, v.email, v.occupation, 1, 'volunteer', v.id, 'active', v.location,
       v.volunteer_code, v.position, v.profile_token, v.id_download_token, NOW(), v.card_template,
       v.public_profile_consent, v.public_details_consent, v.about, v.occupation, v.birth_day,
       v.birth_month, v.birth_year, v.address, v.social_links
FROM volunteers v
WHERE v.status = 'active'
ON CONFLICT (volunteer_id) DO UPDATE SET
  name = EXCLUDED.name,
  image_url = EXCLUDED.image_url,
  phone_number = EXCLUDED.phone_number,
  email = EXCLUDED.email,
  career = EXCLUDED.career,
  member_status = 'active',
  volunteer_location = EXCLUDED.volunteer_location,
  volunteer_code = EXCLUDED.volunteer_code,
  position = EXCLUDED.position,
  profile_token = EXCLUDED.profile_token,
  id_download_token = EXCLUDED.id_download_token,
  id_issued_at = COALESCE(users.id_issued_at, EXCLUDED.id_issued_at),
  card_template = EXCLUDED.card_template,
  public_profile_consent = EXCLUDED.public_profile_consent,
  public_details_consent = EXCLUDED.public_details_consent,
  about = EXCLUDED.about,
  occupation = EXCLUDED.occupation,
  birth_day = EXCLUDED.birth_day,
  birth_month = EXCLUDED.birth_month,
  birth_year = EXCLUDED.birth_year,
  address = EXCLUDED.address,
  social_links = EXCLUDED.social_links;

UPDATE volunteers v SET user_id = u.id FROM users u WHERE u.volunteer_id = v.id AND v.user_id IS DISTINCT FROM u.id;
