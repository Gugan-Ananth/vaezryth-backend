import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StudyHallCore1797292800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE sitting_end_reason AS ENUM ('stopped', 'closed');
      CREATE TYPE clock_action AS ENUM (
        'start', 'checkpoint', 'pause', 'resume', 'stop', 'reconcile', 'correct', 'takeover'
      );
      CREATE TYPE compliment_mode AS ENUM ('show', 'silent', 'off');

      CREATE TABLE users (
        id uuid PRIMARY KEY,
        timezone text NOT NULL DEFAULT 'UTC',
        created_at timestamptz(3) NOT NULL DEFAULT now(),
        updated_at timestamptz(3) NOT NULL DEFAULT now()
      );

      CREATE TABLE preferences (
        user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        encouragement boolean NOT NULL DEFAULT true,
        note_previews boolean NOT NULL DEFAULT true,
        insights boolean NOT NULL DEFAULT false,
        compliments compliment_mode NOT NULL DEFAULT 'show',
        zen_sound_key text,
        version integer NOT NULL DEFAULT 0 CHECK (version >= 0)
      );

      CREATE TABLE tasks (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title varchar(200) NOT NULL CHECK (length(trim(title)) > 0),
        created_at timestamptz(3) NOT NULL DEFAULT now(),
        UNIQUE (user_id, id)
      );

      CREATE TABLE sittings (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        task_id uuid NOT NULL,
        timezone text NOT NULL,
        local_date date NOT NULL,
        started_at timestamptz(3) NOT NULL,
        last_seen_at timestamptz(3) NOT NULL,
        paused_at timestamptz(3),
        ended_at timestamptz(3),
        end_reason sitting_end_reason,
        break_ms bigint NOT NULL DEFAULT 0 CHECK (break_ms >= 0),
        recorded_ms bigint,
        clock_version integer NOT NULL CHECK (clock_version >= 1),
        note varchar(2000) CHECK (length(trim(note)) > 0),
        note_version integer NOT NULL DEFAULT 0 CHECK (note_version >= 0),
        updated_at timestamptz(3) NOT NULL DEFAULT now(),
        UNIQUE (user_id, id),
        FOREIGN KEY (user_id, task_id) REFERENCES tasks(user_id, id) ON DELETE CASCADE,
        CHECK (last_seen_at >= started_at),
        CHECK (paused_at BETWEEN started_at AND last_seen_at),
        CONSTRAINT valid_sitting_state CHECK (
          (ended_at IS NULL AND end_reason IS NULL AND recorded_ms IS NULL
            AND note IS NULL AND note_version = 0)
          OR
          (ended_at IS NOT NULL AND end_reason IS NOT NULL AND paused_at IS NULL
            AND ended_at >= last_seen_at AND recorded_ms IS NOT NULL
            AND recorded_ms >= 0
            AND recorded_ms + break_ms = extract(epoch FROM ended_at - started_at) * 1000)
        )
      );

      CREATE UNIQUE INDEX one_open_sitting ON sittings (user_id) WHERE ended_at IS NULL;
      CREATE INDEX sitting_log ON sittings (user_id, local_date, started_at, id);
      CREATE INDEX sitting_home ON sittings (user_id, ended_at, id);
      CREATE INDEX sitting_history ON sittings (user_id, task_id, started_at);

      CREATE TABLE sitting_events (
        id uuid PRIMARY KEY,
        sitting_id uuid NOT NULL REFERENCES sittings(id) ON DELETE CASCADE,
        sequence integer NOT NULL CHECK (sequence > 0),
        action clock_action NOT NULL,
        occurred_at timestamptz(3) NOT NULL,
        received_at timestamptz(3) DEFAULT now(),
        effective_end timestamptz(3),
        effective_start timestamptz(3),
        corrected_break_ms bigint CHECK (corrected_break_ms >= 0),
        UNIQUE (sitting_id, sequence)
      );
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE sitting_events, sittings, tasks, preferences, users;
      DROP TYPE sitting_end_reason, clock_action, compliment_mode;
    `);
  }
}
