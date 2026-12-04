# NBD CRM (Unit Sale – NBD Out)

This is a copy of the CP CRM with these changes:

| CP CRM | NBD CRM |
|---|---|
| `CPName` / `CPNumber` on each lead | `DoerName` / `DoerEmail`, chosen from your **USERS** sheet |
| `Users` tab: login with phone number | Shared **USERS** sheet: login with **Email + Password** |
| Role `CP` / `Admin` | `bdm` → Doer, `admin` → Admin |
| Google Calendar: connect, schedule, sync, `CP_TOKENS` | **Removed completely** |
| Delete user | **Activate / Deactivate** (the USERS sheet is shared with the cp and fsr modules, so rows are never deleted) |
| — | Doer-wise summary on the admin dashboard; admin can re-assign a lead to another doer |
| Server time in UTC on Vercel | All timestamps in **India time** |

These are kept the same: the stages (New Lead → Follow Up 1 → Site Visit → Follow Up 2 → Deal Won / Deal Lost), the sub-statuses (Done / Under Follow-up / Not Interested), Move Back, the Logger, Lead Database → Assign Leads, Projects, the **Inventory** dashboard, and the theme and UI.

## Who can log in
Rows in the USERS sheet where:
- **Status** = `active`, and
- **AssignedModule** is `nbd` or `all` (a comma-separated list like `nbd,cp` also works)

`admin` users see every lead. `bdm` users with `nbd` access are the **doers** and see only their own leads. For example, users with `cp` or `fsr` can't log in here.

## Sheet layout ("Unit Sale NBD Out")
**FMS** tab: one row per lead. **CurrentStage** (column J) is the step the lead is at.

`Date | UniqueId | CustomerName | CustomerNumber | InterestedIn | Project | DoerName | DoerEmail | Lead Source | CurrentStage | NextFollowDate | FollowCount | Remark | SubStatus | LastUpdated`

Other tabs: **Logger**, **Lead Database**, **Projects**. Their headers are the same as in the CP CRM.

## Setup
1. Share **three sheets** with the service account email as **Editor**:
   - Unit Sale NBD Out
   - the USERS sheet
   - the inventory sheet (Viewer access is enough for this one)
2. `cp .env.example .env.local` and fill it in.
3. Install and start:
   ```bash
   npm install
   npm run dev
   ```
4. Log in as an admin (for example `admin@company.com`). Then open **http://localhost:3000/api/setup** once. It creates the FMS, Logger, Lead Database and Projects tabs with their headers in the blank sheet. It's safe to run again because it never touches data rows.
5. In the **Projects** tab, put this in A1 (the same formula as the old sheet), then click "Allow access":
   ```
   =IMPORTRANGE("https://docs.google.com/spreadsheets/d/1LGiU7CeCbqW6ZqPb-w7OZNGMxgXiMI3xAU1uiXZtwiE/edit","Our Projects!A1:A")
   ```

## Deploy (Vercel)
Push to GitHub and import the repo in Vercel. Add every variable from `.env.local` under Settings → Environment Variables.
