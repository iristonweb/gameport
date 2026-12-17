# TLS inspect via pg SSLRequest: aws-0-eu-west-1.pooler.supabase.com:5432

Generated: 2026-12-17T13:47:22.160Z

## mode: ssl=false (no TLS)
- ok: false
- error:
```text
error: password authentication failed for user "postgres"
  code=28P01
  severity=FATAL
```

## mode: ssl={rejectUnauthorized:false}
- ok: false
- server_version: n/a
- error:
```text
error: password authentication failed for user "postgres"
  code=28P01
  severity=FATAL
```

## mode: ssl={rejectUnauthorized:true}
- ok: false
- error:
```text
Error: self-signed certificate in certificate chain
  code=SELF_SIGNED_CERT_IN_CHAIN
```

## Verdict

- Neither TLS nor plain connection works. Check network/firewall.
