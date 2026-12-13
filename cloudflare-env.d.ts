declare namespace Cloudflare {
  interface Env {
    ASSETS: Fetcher;
    DB?: D1Database; FIELD_OWNER_SHA256?:string;
    BUCKET?: R2Bucket;
  }
}

