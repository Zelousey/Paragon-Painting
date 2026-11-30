# Written Information Security Program: DRAFT outline

Massachusetts 201 CMR 17.00 requires a written information security program (WISP) for businesses
that keep personal information about Massachusetts residents. This outline is a starting point
for the owner and an attorney or IT advisor; it is **not** legal advice and not a finished WISP.

1. **Responsible person:** the owner (name), reviewed yearly and after any incident.
2. **What we keep:** customer names, phone numbers, emails, project addresses and photos of homes;
   employee and applicant records. We do **not** collect Social Security numbers, driver's licence
   numbers or bank/card numbers through the website. Payroll data stays with the payroll provider.
3. **Where it is:** Google Firebase (Firestore, Cloud Storage) in the United States; Google
   accounts for email. No customer data on personal laptops or USB drives.
4. **Access:** only staff who need it; individual accounts; two-step sign-in required; access removed
   on the day someone leaves; owner reviews the staff list quarterly.
5. **Technical safeguards:** encrypted in transit (HTTPS) and at rest (Google); security rules tested
   automatically; audit log of important actions; daily backups; phones used for work have a screen
   lock and can be wiped remotely.
6. **Vendors:** only vendors that protect data (Google, payroll provider); review their terms.
7. **Training:** staff told how to handle customer information and photos; no sharing of customer
   photos without written permission.
8. **Incidents:** if data may have been exposed, the owner follows the breach-notice steps in
   M.G.L. c.93H (notify the Attorney General, OCABR and affected residents) with legal advice.
9. **Retention:** see the retention schedule (to be set with counsel).
