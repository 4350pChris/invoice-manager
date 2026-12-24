# Project instructions

- Use ASD-STE100 Simplified English for technical responses.
- This is a private, single-user application. Prefer simple code that supports the actual workflow. Omit additional state, locking, and checks for hypothetical multi-user use.
- Preserve data integrity and prevent duplicate invoice numbers and ordinary duplicate email sends. The user accepts rare duplicate emails when SMTP confirmation is lost. Handle failures and retries that can occur during normal use.
- Never commit real personal, client, or financial data. Test fixtures and examples must use synthetic data only.
