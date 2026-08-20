import { pool } from "./db";

/**
 * Idempotent startup migration: brings any database (fresh or legacy) up to
 * the boards/multi-user schema. Safe to run on every boot.
 */
export async function runMigrations(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS boards (
      id serial PRIMARY KEY,
      name text NOT NULL,
      owner_id text NOT NULL DEFAULT '',
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS board_members (
      id serial PRIMARY KEY,
      board_id integer NOT NULL,
      email text NOT NULL,
      user_id text,
      created_at timestamp NOT NULL DEFAULT now(),
      CONSTRAINT board_members_board_id_email_unique UNIQUE (board_id, email)
    );

    -- Base tables (no-ops on databases that already have them).
    CREATE TABLE IF NOT EXISTS columns (
      id serial PRIMARY KEY,
      board_id integer NOT NULL DEFAULT 1,
      title text NOT NULL,
      position integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id serial PRIMARY KEY,
      board_id integer NOT NULL DEFAULT 1,
      name text NOT NULL,
      color text DEFAULT '#3B82F6',
      default_owner text,
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS owners (
      id serial PRIMARY KEY,
      board_id integer NOT NULL DEFAULT 1,
      name text NOT NULL,
      email text,
      color text DEFAULT '#6B7280',
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS cards (
      id serial PRIMARY KEY,
      board_id integer NOT NULL DEFAULT 1,
      title text NOT NULL,
      description text,
      project text,
      due_date text,
      owner text,
      priority text DEFAULT 'medium',
      column_id integer NOT NULL,
      position integer NOT NULL,
      archived_at text,
      card_type text DEFAULT 'task',
      image_url text,
      link_url text,
      link_preview_data jsonb,
       application_links jsonb,
      checklist_items jsonb,
      tracking_number text,
      shipping_stage text,
      vendor text,
      price text,
      estimated_delivery text,
      highlight text,
      time_to_consume text,
      auto_tags jsonb,
      is_pinned text DEFAULT 'false',
      recipient text,
      occasion text,
      budget_estimated text,
      budget_actual text,
      gift_status text,
      recurrence text,
      reminder_at text,
      reminder_notified_at text,
      event_date text,
      habit_frequency text,
      habit_streak integer DEFAULT 0,
      habit_last_checked text,
      habit_log jsonb
    );

    -- Legacy databases predating boards: add the scoping column.
    ALTER TABLE columns  ADD COLUMN IF NOT EXISTS board_id integer NOT NULL DEFAULT 1;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS board_id integer NOT NULL DEFAULT 1;
    ALTER TABLE owners   ADD COLUMN IF NOT EXISTS board_id integer NOT NULL DEFAULT 1;
    ALTER TABLE cards    ADD COLUMN IF NOT EXISTS board_id integer NOT NULL DEFAULT 1;
    ALTER TABLE cards    ADD COLUMN IF NOT EXISTS application_links jsonb;

    -- Names are now unique per board, not globally.
    ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_name_unique;
    ALTER TABLE owners   DROP CONSTRAINT IF EXISTS owners_name_unique;

    DO $$ BEGIN
      ALTER TABLE projects ADD CONSTRAINT projects_board_id_name_unique UNIQUE (board_id, name);
    EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;

    DO $$ BEGIN
      ALTER TABLE owners ADD CONSTRAINT owners_board_id_name_unique UNIQUE (board_id, name);
    EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;

    -- Legacy data defaulted to board_id 1: make sure that board exists so
    -- the first signed-in user can claim it (owner_id = '').
    INSERT INTO boards (id, name, owner_id)
    SELECT 1, 'My Board', ''
    WHERE EXISTS (SELECT 1 FROM columns WHERE board_id = 1)
      AND NOT EXISTS (SELECT 1 FROM boards WHERE id = 1);

    -- Keep the sequence ahead of any explicitly-inserted id.
    SELECT setval(pg_get_serial_sequence('boards', 'id'),
                  GREATEST((SELECT COALESCE(MAX(id), 0) FROM boards), 1), true);
  `);
}
