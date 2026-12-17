# Port Lab: security notes for the prototype

State on 17.12.2026. This is a hackathon prototype on synthetic data. It has not had a third-party penetration test and is not connected to any system of the Port of Tarragona.

## What is in place

| Threat | Measure | Test |
| --- | --- | --- |
| Guessing role codes | Codes of 20+ characters, constant-time comparison, a client is blocked for 15 minutes after 10 failures | `TestCabinetBruteForceAndProxyTrust` |
| One role acting as another | Every endpoint lists the roles it accepts; a carrier sees only its own visits and ratings | `TestCabinetRolesBookingGateAndExport` |
| Entering on someone else's pass or truck | Signed pass (ECDSA P-256) bound to the plate; the officer confirms the document and the trailer plate | `TestCabinetRolesBookingGateAndExport` |
| Extra or different cargo | Declared net weight checked against the weighbridge within 5 %, declared seal number checked; a mismatch refuses entry and records an incident | `TestCabinetWeightAndSeal` |
| Rewriting the gate log | Gate events form a SHA-256 hash chain, checked by `GET /api/cab/audit` | `TestCabinetWeightAndSeal` |
| Theft of the data file | AES-256-GCM encryption of the account data file when `PORTLAB_CABINET_KEY` is set; document numbers are stored only as last four characters and a salted hash | `TestCabinetDataEncryptedAtRest` |
| Spreadsheet formula injection | The CSV export contains only server-generated values (time, gate, direction, the word `truck`) | `TestCabinetRolesBookingGateAndExport` |
| Tampering with the public API sandbox | Each client works in its own sandbox, visit ids are random | `TestConnectSandbox` |
| Secrets in Git | Keys and role codes live in the root-owned env file on the server | manual |

## Residual risks

- While `PORTLAB_OPEN_DEMO=1`, anyone on the internet can act in all three demo roles on shared synthetic data. Switch it off after the event.
- The hash chain detects edited or removed events inside the retained log. Someone who controls the server can recompute it; a pilot should anchor the head hash outside the server.
- Encryption at rest protects a copied data file, not a compromised server: the key is on the same host.
- Single-node JSON storage, no backups policy, no hardware security module, shared role codes instead of personal accounts.
- Tare weights, the 5 % tolerance, risk weights and surcharge values are assumptions, not port rules.
