# TLS chain inspection: aws-0-eu-west-1.pooler.supabase.com:5432

Generated: 2026-12-17T13:42:04.513Z

## rejectUnauthorized=true

- handshake: false
- authorizationError: ERR_SSL_WRONG_VERSION_NUMBER F4050000:error:0A00010B:SSL routines:tls_validate_record_header:wrong version number:openssl\ssl\record\methods\tlsany_meth.c:78:


## rejectUnauthorized=false (read chain only)

- handshake: false
- authorizationError: ERR_SSL_WRONG_VERSION_NUMBER F4050000:error:0A00010B:SSL routines:tls_validate_record_header:wrong version number:openssl\ssl\record\methods\tlsany_meth.c:78:

- leaf issuer org: unknown

```text
```

## Verdict

- Handshake failed even without verification: network-level block, not a cert trust issue.
