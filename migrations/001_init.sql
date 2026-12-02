CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  date_time TEXT NOT NULL,
  description TEXT NOT NULL,
  flyer_image TEXT NOT NULL DEFAULT ''
);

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
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE volunteer_card_templates ADD COLUMN IF NOT EXISTS front_html TEXT NOT NULL DEFAULT '';
ALTER TABLE volunteer_card_templates ADD COLUMN IF NOT EXISTS back_html TEXT NOT NULL DEFAULT '';

ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS volunteer_code TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS profile_token TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS card_template TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE IF EXISTS volunteers ADD COLUMN IF NOT EXISTS public_profile_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS volunteers ALTER COLUMN status SET DEFAULT 'pending';

UPDATE volunteers SET profile_token = gen_random_uuid()::text WHERE profile_token = '';
CREATE UNIQUE INDEX IF NOT EXISTS volunteers_profile_token_unique ON volunteers (profile_token);
CREATE UNIQUE INDEX IF NOT EXISTS volunteers_code_unique ON volunteers (volunteer_code) WHERE volunteer_code <> '';
