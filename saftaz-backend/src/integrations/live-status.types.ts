export type LiveCheck =
  | { status: 'skipped'; reason: string }
  | { status: 'offline' }
  | {
      status: 'live';
      externalId: string;
      title: string;
      viewerCount: number;
      thumbnailUrl: string | null;
      gameName: string | null;
      startedAt: Date | null;
    };

export interface ScheduledBroadcast {
  externalId: string;
  title: string;
  thumbnailUrl: string | null;
  scheduledAt: Date;
}
