export const SAMPLE_ORIGINAL = `{
  "name": "aurora-dashboard",
  "version": "2.3.1",
  "private": true,
  "description": "Internal analytics dashboard",
  "license": "MIT",
  "engines": { "node": ">=18" },
  "features": {
    "darkMode": false,
    "betaReports": true,
    "maxExportRows": 5000
  },
  "maintainers": [
    { "name": "Ana Lima", "email": "ana@example.com", "role": "lead" },
    { "name": "Jon Park", "email": "jon@example.com", "role": "reviewer" }
  ],
  "regions": ["us-east-1", "eu-west-1"],
  "retryPolicy": { "attempts": 3, "backoffMs": 250 },
  "deprecatedFlag": true
}
`;

export const SAMPLE_MODIFIED = `{
  "name": "aurora-dashboard",
  "version": "2.4.0",
  "private": true,
  "description": "Internal analytics dashboard",
  "license": "MIT",
  "engines": { "node": ">=20" },
  "features": {
    "darkMode": true,
    "betaReports": true,
    "maxExportRows": 10000,
    "sharing": { "enabled": true, "expiresInDays": 14 }
  },
  "maintainers": [
    { "name": "Ana Lima", "email": "ana@example.com", "role": "owner" },
    { "name": "Jon Park", "email": "jon@example.com", "role": "reviewer" },
    { "name": "Mei Chen", "email": "mei@example.com", "role": "reviewer" }
  ],
  "regions": ["us-east-1", "eu-central-1", "ap-south-1"],
  "retryPolicy": { "attempts": 5, "backoffMs": 250 }
}
`;
