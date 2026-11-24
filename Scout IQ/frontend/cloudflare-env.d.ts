declare namespace Cloudflare {
  interface Env {
    SCOUTIQ_API_ORIGIN?: string;
    SCOUTIQ_DATASET_LABEL?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
