# Security reporting

Please keep vulnerability details, credentials and household data out of
public issues, pull requests and CI logs.

Use [GitHub private vulnerability reporting](https://github.com/eeelin/homie/security/advisories/new)
when available. If the form is unavailable, contact the maintainer through
an existing private channel or open a public issue asking only for a private
reporting channel. Wait for a private channel before sharing details.

Include the affected version or commit, platform, impact and minimal steps
to reproduce with synthetic data. Remove authorization links, tokens,
configuration files and identifying information from any attachments.

The current runtime is a single-user trial. Keep its local API on loopback.
A configured external model receives conversation content. Use the mock
provider for examples and CI. Treat installed configuration and OAuth files
as private. Trace events omit message bodies, but stderr may also contain
ordinary diagnostics.
