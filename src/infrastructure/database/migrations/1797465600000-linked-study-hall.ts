import type { MigrationInterface, QueryRunner } from 'typeorm';

export class LinkedStudyHall1797465600000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
 CREATE TABLE accounts(
 user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 email text UNIQUE NOT NULL CHECK(email=lower(trim(email)) AND email<>''),
 linked_at timestamptz NOT NULL DEFAULT now(),
 digest_key uuid NOT NULL DEFAULT gen_random_uuid(),
 revision bigint NOT NULL DEFAULT 0);
 CREATE TABLE devices(
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
 UNIQUE(user_id,id));
 CREATE TABLE sessions(
 token_hash text PRIMARY KEY,device_id uuid NOT NULL REFERENCES devices ON DELETE CASCADE,
 expires_at timestamptz NOT NULL,revoked_at timestamptz);
 CREATE INDEX session_device ON sessions(device_id);
 ALTER TABLE sittings ADD COLUMN controller_id uuid,
 ADD FOREIGN KEY(user_id,controller_id) REFERENCES devices(user_id,id);
 ALTER TABLE sitting_events ADD COLUMN device_id uuid;
 CREATE TABLE merge_previews(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 source_id uuid NOT NULL,source_digest text NOT NULL,destination_revision bigint NOT NULL,
 expires_at timestamptz(3) NOT NULL DEFAULT now()+interval '30 minutes',confirmed_at timestamptz);
 CREATE INDEX preview_expiry ON merge_previews(user_id,expires_at);
 CREATE TABLE sync_changes(
 user_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,revision bigint NOT NULL,
 resource_type text NOT NULL,resource_id uuid NOT NULL,mutation_id uuid NOT NULL,
 request_digest text NOT NULL,result_version integer,committed_at timestamptz DEFAULT now(),
 PRIMARY KEY(user_id,revision),UNIQUE(user_id,mutation_id));
 CREATE TABLE mutation_receipts(
 user_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,mutation_id uuid NOT NULL,
 digest text NOT NULL,ack jsonb NOT NULL,PRIMARY KEY(user_id,mutation_id));
 CREATE TABLE compliments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 threshold_hours integer NOT NULL CHECK(threshold_hours IN (50,100)),
 awarded_at timestamptz(3) NOT NULL DEFAULT now(),seen_at timestamptz(3),
 UNIQUE(user_id,threshold_hours));
 CREATE INDEX recent_sittings ON sittings(user_id,started_at DESC,id DESC);
 `);
  }
  async down(runner: QueryRunner) {
    await runner.query(`
 DROP TABLE compliments,mutation_receipts,sync_changes,merge_previews;
 ALTER TABLE sitting_events DROP COLUMN device_id;
 ALTER TABLE sittings DROP COLUMN controller_id;
 DROP TABLE sessions,devices,accounts;
 `);
  }
}
