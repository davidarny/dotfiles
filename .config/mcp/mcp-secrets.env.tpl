# MCP secrets template — resolve with: just mcp-secrets
# References are safe for git; the resolved file is gitignored and never leaves this machine.
export HINDSIGHT_MCP_TOKEN='op://Personal/Hindsight Self-hosted/password'
export CONTEXT7_API_KEY='op://Personal/Context7/API key'
export EXA_API_KEY='op://Hobby/Exa/API key'
export BROWSER_USE_API_KEY='op://Hobby/Browser Use/API key'
export CONFLUENCE_API_TOKEN='op://Dats.Team/Confluence/API key'
export JIRA_API_TOKEN='op://Dats.Team/Jira/API key'
export GRAFANA_API_KEY='op://Dats.Team/Grafana/API token'
export SENTRY_ACCESS_TOKEN='op://Dats.Team/Sentry/API token'
export ELASTICSEARCH_PASSWORD='op://Dats.Team/Kibana/password'
export TESTRAIL_API_KEY='op://Dats.Team/TestRail/API key'
export SUPERSET_USERNAME='op://Dats.Team/Superset/username'
export SUPERSET_PASSWORD='op://Dats.Team/Superset/confirm_password'
export ROCKETCHAT_USER_ID='op://Dats.Team/Rocket/user ID'
export ROCKETCHAT_AUTH_TOKEN='op://Dats.Team/Rocket/MCP token'
# MinIO keys keep their own names so AWS tools never pick them up by default;
# mcp/servers.toml maps them to AWS_* for the *-minio servers only.
export SITESPEED_MINIO_ACCESS_KEY_ID='op://Dats.Team/ba2flaipp5yssejpnjts773whu/accessKey'
export SITESPEED_MINIO_SECRET_ACCESS_KEY='op://Dats.Team/ba2flaipp5yssejpnjts773whu/secretKey'
export HEAPDUMPS_MINIO_ACCESS_KEY_ID='op://Dats.Team/ks4rmupsnk7nxwnn3ae4w6x5fy/accessKey'
export HEAPDUMPS_MINIO_SECRET_ACCESS_KEY='op://Dats.Team/ks4rmupsnk7nxwnn3ae4w6x5fy/secretKey'
export DATS_TEAM_AI_API_KEY='op://Dats.Team/Dats AI/API key'
# Karakeep CLI (karakeep skill); the server address is not secret
export KARAKEEP_API_KEY='op://Personal/Karakeep/API/API key'
export KARAKEEP_SERVER_ADDR='https://194.247.187.96:8443'
