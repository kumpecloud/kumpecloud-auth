---
"@logto/core": patch
"@logto/schemas": patch
"@logto/console": patch
---

keep customer API resources on `*.kumpe.app/api` editable

API resources whose identifier is `https://<app>.kumpe.app/api` were treated as the built-in Management API, so the console hid edit and delete and the API rejected changes. Only the current tenant's Management API stays locked. The admin tenant still treats every tenant Management API indicator as built-in.
