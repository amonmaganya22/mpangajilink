# Role and account management

The application keeps the `/admin`, `/dashboard`, and `/tenant` entry points. Landlord registration creates landlord accounts, and tenant accounts are still created through invitations.

Implemented:

- Added active/inactive account state and an administrator audit log. Admin account changes are audited; role, status, and profile changes invalidate existing sessions.
- Added role checks to landlord and tenant APIs and protected admin user-management APIs. Dashboard navigation only links to pages available to that role.
- Added an admin user directory for searching accounts, editing names/emails/roles, deactivating or reactivating accounts, and emailing password-reset links. It does not create or hard-delete accounts. The last active admin cannot be demoted or deactivated.
- Kept admin business-data access to the existing system-wide statistics.
- Updated the admin and tenant dashboard layouts to follow the landlord   styling.
- Added a language selector to login and registration for Kiswahili, English, French, Russian, Chinese, and Italian, with a description that MpangajiLink manages properties, tenants, and rent payments.
- Added a create-only admin seed. It requires `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`; it does not change an existing account.
- Added direct ICT Support contact details for AMON MAGANYA (0768940971), with click-to-call and WhatsApp actions in the support dialog.

Before deploying, run `npm run db:deploy`. For the initial admin only, set the three `ADMIN_*` environment variables and run `npm run db:seed-admin`. Use a unique strong password and remove the seed credentials from the environment after the account is created.

## Portal access

- Landlords register at `/sign-up` and sign in at `/login`; successful sign-in routes them to `/dashboard`.
- Landlords invite tenants from a vacant room. The app generates a single-use link that expires after 7 days; no SMTP configuration is needed. Copy it from the invitation dialog and send it via WhatsApp, SMS, or another channel.
- Tenants open the link, complete their details, and set a password of at least 12 characters. The app signs them in and opens `/tenant`. The invitation email is used as the tenant's login name, not for sending the link.
- Tenants do not have to use the portal. Landlords can register and manage tenant details through `/dashboard` without creating a tenant login.
- Admin accounts cannot be created through public sign-up. After creating an admin with the seed, sign in at `/login` using the same `ADMIN_EMAIL` and `ADMIN_PASSWORD`; the admin role routes the account to `/admin`, where admins can search and manage landlord accounts. If the seed email already belongs to a non-admin account, the seed refuses to change that account, so choose a different email. Password-reset emails require SMTP.
