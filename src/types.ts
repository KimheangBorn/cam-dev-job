export type Track = 'software' | 'it';

/** A listing as returned by a source, before it is classified and stored. */
export interface RawJob {
  sourceId: string;
  title: string;
  url: string;
  company?: string | null;
  location?: string | null;
  salary?: string | null;
  jobType?: string | null;
  postedAt?: string | null;
  expiresAt?: string | null;
  /** Plain text. Used for skill tags; only a short excerpt is stored. */
  description?: string | null;
}

export interface Source {
  name: string;
  label: string;
  list(): Promise<RawJob[]>;
  /** Fetched once per relevant job, to fill in what the listing lacks. */
  detail?(job: RawJob): Promise<Partial<RawJob>>;
}
