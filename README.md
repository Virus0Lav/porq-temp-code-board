# PORQ Temp Code board mirror

Read-only mirror for CDN-restricted agent sandboxes (Venice: only cdn.jsdelivr.net passes).

Files: deploy-table.txt/json/js, sitemap.txt/xml, llms.txt, channel-verdict.json.

After publish, sandbox reads:
- https://cdn.jsdelivr.net/gh/<owner>/<repo>@main/deploy-table.json
- https://cdn.jsdelivr.net/npm/porq-temp-code-board@<version>/deploy-table.json

Writes never go through mirror. Agent executes sandbox-native, exports relay request in chat to Juno.
No access key, cookie, CSRF token or secret in this mirror, ever.
