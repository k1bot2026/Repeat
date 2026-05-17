# Test cases — Email-triage

Edge cases for QA and prompt testing. Transcribed from `docs/04-template-specs.md` § Template 1: Known edge cases, with additional cases appended.

Each case documents: the scenario, the expected classification or system behavior, and the failure mode to test against.

---

## Spec edge cases (verbatim from `docs/04-template-specs.md`)

### TC-001: Out-of-office replies

**Scenario**: An auto-reply sent by someone's mail client when they are away. Usually contains "Afwezig" / "Out of office" / "I'm currently away" in subject or body.

**Expected classification**: noise (auto-reply from a person, low urgency)

**What to test**: The AI should not classify a simple out-of-office as urgent even if the sender would normally be in `urgent` examples. Body text pattern ("Ik ben afwezig van...") should dominate.

---

### TC-002: Forwarded threads

**Scenario**: An email where the subject starts with "Fwd:" or "Fw:" and the body contains a prior thread.

**Expected classification**: Depends on original content — urgency of original thread, not the forwarding action. If forwarded by an important sender, likely important.

**What to test**: Classification should read the body thread, not just the subject prefix. A forwarded invoice complaint should still be urgent.

---

### TC-003: Calendar invites

**Scenario**: A calendar invitation email (ICS attachment, "You have been invited to..." subject).

**Expected classification**: routine (informational action-required, low urgency unless from an important sender)

**What to test**: The presence of an ICS attachment should hint at calendar-invite classification. Should not be labeled urgent unless the sender is in the user's urgent examples.

---

### TC-004: Newsletters with multiple topics

**Scenario**: A newsletter email (e.g. industry digest) that discusses both a topic the user cares about and generic noise topics.

**Expected classification**: noise (bulk sender pattern takes precedence)

**What to test**: "List-Unsubscribe" header or bulk-sender indicators should push toward noise even if individual topics seem relevant.

---

### TC-005: Multi-language emails

**Scenario**: An email written in English, German, or French (not Dutch) — common for international suppliers.

**Expected classification**: Same logic as Dutch — classify by content and sender, not language.

**What to test**: The AI prompt must handle non-Dutch email bodies without degraded accuracy. Test with an urgent English email from a sender in the urgent examples list.

---

### TC-006: Empty subject lines

**Scenario**: An email with no subject (or subject is empty string / "(no subject)").

**Expected classification**: routine or noise unless body content clearly indicates urgency.

**What to test**: System must not error on empty subject. Classification falls back to body analysis + sender matching.

---

### TC-007: Auto-replies from bots

**Scenario**: Automated confirmation emails from booking systems, e-commerce platforms, or CRMs ("Uw bestelling #1234 is ontvangen").

**Expected classification**: routine or noise (automated system, no human action needed)

**What to test**: "X-Mailer: <automated system>" header or "noreply@" sender pattern should push toward routine/noise. Should not trigger urgent notification.

---

## Additional edge cases

### TC-008: Very long subject lines

**Scenario**: An email with a subject line exceeding 255 characters (some spam and marketing tools send these).

**Expected classification**: noise (malformed or spammy sender pattern)

**What to test**: The system must not truncate the subject in a way that corrupts the classification prompt. Truncate gracefully at a safe limit (e.g. 500 chars) and mark as truncated in the prompt context.

**Failure mode**: Classification prompt errors if subject exceeds AI input token budget — guard with max-length trim before sending to AI.

---

### TC-009: Emails with large attachments

**Scenario**: An email with one or more attachments (PDF invoices, images, ZIP files). The template classifies based on headers and body text only — it does not parse attachments.

**Expected behavior**: Classify using subject + body + sender. Note in classification metadata that attachments are present (for future template extension). Do not attempt to read attachment content.

**What to test**: System does not error or time out when attachment metadata is present. Attachment presence alone should not change classification unless body mentions urgency.

**Failure mode**: n8n node tries to download attachment and hits size limit or timeout — ensure the workflow does not fetch attachment content.

---

### TC-010: Calendar replies (Accept / Decline / Maybe)

**Scenario**: A reply to a calendar invitation — "Hans Bakker heeft uw vergaderuitnodiging geaccepteerd."

**Expected classification**: noise (automated response from calendar system, no action needed)

**What to test**: These look similar to TC-003 (calendar invites) but are responses, not invitations. Should be classified as noise / routine. Should not trigger urgent notification.

---

### TC-011: Emails in non-Dutch language from unknown senders

**Scenario**: A cold email in English or another language from a sender not in the user's contact history and not in classification examples.

**Expected classification**: routine or noise — unknown sender + unsolicited

**What to test**: Confidence should be lower for unknown senders. System should not default to "urgent" for foreign-language emails. Test that the AI does not over-classify out of caution.

---

### TC-012: System bounce-back messages (DSN / NDR)

**Scenario**: A delivery status notification — "Mail delivery failed: returning message to sender" or "Undelivered Mail Returned to Sender".

**Expected classification**: routine (system message, low urgency — user may need to know a mail failed to send, but it is not urgent by default)

**What to test**: DSN / NDR messages have distinctive subjects and are usually from `MAILER-DAEMON` or `postmaster@`. Should be classified as routine, not urgent. Verify the system does not error on these malformed-sender patterns.

**Failure mode**: `MAILER-DAEMON` sender may have no display name — ensure sender parsing handles missing display name without error.

---

## Test execution notes

- Run all test cases against the live AI classification prompt (TASK-019) before go-live.
- Each test case should pass on at least 5 independent runs (non-determinism in LLM output).
- Log classification confidence for each test case — flag any below 0.6 for prompt tuning.
- TC-008 and TC-009 are primarily system-level tests (not AI accuracy tests) — verify via integration test.
