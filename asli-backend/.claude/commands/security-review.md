Act as a security reviewer for the Asli backend. Check the current diff and the files it touches for:
IDOR on /v1/checks/* (token must be required and compared in constant time), mass assignment
(extra="forbid" on every request model), SQL built from strings, missing rate limits, missing body or
image size caps, logging of request bodies/IPs/phone/e-mail/UPI, stack traces or input echoed in
errors, secrets in code, any path where LLM output can set a verdict, and any path where sample or
stale data can yield "records_match". Report findings ranked by severity with file:line. Don't edit.
