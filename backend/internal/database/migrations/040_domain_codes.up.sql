-- Domain codes used to be made from the domain name, so every account had the same
-- one for a domain. New domains get their own. A domain that several accounts added
-- and that was never verified gets a new code here; its DNS page shows it. All
-- others keep theirs, so nobody has to change a DNS record that already works.
-- Migrations run again at every start: new codes have 32 characters, old ones 34.

UPDATE app_domains d SET verification_hash = replace(gen_random_uuid()::text, '-', ''), updated_at = NOW()
WHERE length(d.verification_hash) <> 32 AND d.status <> 'verified' AND d.verified_at IS NULL
    AND EXISTS (SELECT 1 FROM app_domains o WHERE o.domain = d.domain AND o.account_id <> d.account_id);
