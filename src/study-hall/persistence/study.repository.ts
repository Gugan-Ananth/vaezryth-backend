import { WorkRepository } from './work.repository.js';
import type { Preferences, Page, Card } from '../domain/models.js';
import { fail } from '../domain/error.js';
const cardFields =
  'id,threshold_hours "thresholdHours",awarded_at "awardedAt",seen_at "seenAt"';
export class StudyRepository extends WorkRepository {
  async preferences() {
    return (
      (
        await this.rows<Preferences>(
          'SELECT version,encouragement,note_previews "notePreviews",insights,compliments,zen_sound_key "zenSoundKey" FROM preferences WHERE user_id=$1',
        )
      )[0] ?? fail('UNAVAILABLE')
    );
  }
  async update(p: Preferences) {
    await this.rows(
      'UPDATE preferences SET encouragement=$2,note_previews=$3,insights=$4,compliments=$5,zen_sound_key=$6,version=$7 WHERE user_id=$1',
      p.encouragement,
      p.notePreviews,
      p.insights,
      p.compliments,
      p.zenSoundKey,
      p.version,
    );
    this.changed('preferences', this.session.userId, p.version);
  }
  async total() {
    return (
      await this.rows<{ ms: number }>(
        'SELECT coalesce(sum(recorded_ms),0)::float8 ms FROM sittings WHERE user_id=$1 AND ended_at IS NOT NULL',
      )
    )[0].ms;
  }
  async award(hours: number, guest?: Card) {
    const [row] = await this.rows<{ id: string }>(
      `INSERT INTO compliments(user_id,threshold_hours,id,awarded_at,seen_at)
 VALUES($1,$2,coalesce($3,gen_random_uuid()),coalesce($4,clock_timestamp()),$5)
 ON CONFLICT(user_id,threshold_hours) DO UPDATE SET awarded_at=least(compliments.awarded_at,excluded.awarded_at),seen_at=least(compliments.seen_at,excluded.seen_at)
 WHERE excluded.awarded_at<compliments.awarded_at OR excluded.seen_at<compliments.seen_at OR (compliments.seen_at IS NULL AND excluded.seen_at IS NOT NULL)
 RETURNING id`,
      hours,
      guest?.id,
      guest?.awardedAt,
      guest?.seenAt,
    );
    if (row) this.changed('compliment', row.id);
  }
  async cards(query: Page, enabled: boolean) {
    const p = this.paging(query, 'compliments');
    const rows = enabled
      ? await this.rows<Card>(
          'SELECT ' +
            cardFields +
            ' FROM compliments WHERE user_id=$1 AND ($2::timestamptz IS NULL OR (awarded_at,id)<($2,$3::uuid)) ORDER BY awarded_at DESC,id DESC LIMIT $4',
          p.at,
          p.id,
          p.limit,
        )
      : [];
    return p.finish(rows, (r) => [r.awardedAt, r.id]);
  }
  async card(id: string) {
    return (
      (
        await this.rows<Card>(
          'SELECT ' +
            cardFields +
            ' FROM compliments WHERE user_id=$1 AND id=$2',
          id,
        )
      )[0] ?? fail('NOT_FOUND')
    );
  }
  async seen(id: string) {
    const [row] = await this.rows<Card>(
      'WITH changed AS (UPDATE compliments SET seen_at=now() WHERE user_id=$1 AND id=$2 AND seen_at IS NULL RETURNING *) SELECT ' +
        cardFields +
        ' FROM changed',
      id,
    );
    if (row) this.changed('compliment', id);
    return row ?? this.card(id);
  }
  async preview(source: string, digest: string) {
    await this.rows(
      'DELETE FROM merge_previews WHERE user_id=$1 AND expires_at<now()',
    );
    return (
      await this.rows<{ previewId: string; expiresAt: string }>(
        `INSERT INTO merge_previews(user_id,source_id,source_digest,destination_revision) VALUES($1,$2,$3,$4) RETURNING id "previewId",expires_at "expiresAt"`,
        source,
        digest,
        this.revision,
      )
    )[0];
  }
  async confirm(id: string, digest: string) {
    const [row] = await this.rows<{ valid: boolean }>(
      'SELECT source_digest=$3 AND destination_revision=$4 AND confirmed_at IS NULL AND expires_at>clock_timestamp() AS valid FROM merge_previews WHERE user_id=$1 AND id=$2',
      id,
      digest,
      this.revision,
    );
    if (!row) fail('NOT_FOUND');
    if (!row.valid) fail('PREVIEW_STALE');
    await this.rows(
      'UPDATE merge_previews SET confirmed_at=now() WHERE user_id=$1 AND id=$2',
      id,
    );
  }
  changes(after: number, limit: number) {
    return this.rows<{
      revision: number;
      resourceType: 'task' | 'sitting' | 'preferences' | 'compliment';
      resourceId: string;
    }>(
      'SELECT revision::float8 revision,resource_type "resourceType",resource_id "resourceId" FROM sync_changes WHERE user_id=$1 AND revision>$2 ORDER BY revision LIMIT $3',
      after,
      limit + 1,
    );
  }
}
