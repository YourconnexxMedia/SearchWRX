# SearchWRX on Cloudflare Pages

The directory and its full address list at /api are public. Only publish addresses you have permission to share. The password protects changes. For a private directory, restrict the entire site including /api with Cloudflare Access and check every hostname before entering data.

## First deployment

Use Git integration. Dashboard drag-and-drop skips the Pages Functions folder and will leave the dashboard unable to save.

1. Extract the ZIP. Create a private GitHub repository and upload the contents of SearchWRX to its root. Confirm that functions/api.js and public/index.html are in separate folders at the top level. No password belongs in Git.
2. In Cloudflare, open Storage & databases → D1 SQL database. Create a database called `searchwrx`. Leave it empty. The application creates its table automatically.
3. In Workers & Pages, choose Create application → Pages → Connect to Git or Import an existing Git repository. Select your repository. Use the main branch, no framework, a blank build command (or `exit 0` if required), the default repository root, and `public` as the build output directory. Deploy. The first deployment will show a loading error until the binding is set.
4. In your Pages project settings, select Production. Under Bindings, add a D1 database with variable name `DB` and select `searchwrx`. Under Variables and Secrets, add an encrypted secret named `ADMIN_PASSWORD`. Use a password manager to generate at least 32 random letters and numbers. Keep it in the password manager.
5. Save and redeploy from Deployments → Retry deployment on the latest production build. Binding or password changes require a new deployment. Keep production secrets and production D1 out of preview deployments.
6. Open the production pages.dev URL and click Admin or visit /admin. Sign in, add a test address and check it on the homepage. Edit and delete it. Refresh any existing directory tabs to see changes. The live directory starts empty.

## Managing data

- Use Add address or upload a UTF-8 comma-separated CSV or an .xlsx workbook. Use only trusted files. The first worksheet should have street, city, state and zip in row one. Replace the sample row in public/template.csv. Use a two-letter state and ZIP or ZIP+4. Format ZIP as text in Excel. Short numeric ZIPs are padded to five digits.
- Import up to 1,000 rows per file, under 2 MB. Invalid rows stop the import before saving. Duplicates match all four fields ignoring case and extra spaces. Street abbreviations are not expanded. Imports only add new records.
- Sign out when finished. The dashboard holds the shared password in memory for the tab and sends it over HTTPS with each change. Refreshing requires signing in again. Rotate a lost password in Cloudflare and redeploy. Consider rate limiting POST requests to /api on a custom domain.
- Back up D1 before large changes. Keep the same DB binding when deploying updates. Changes to records do not need a new deployment.
- If /api shows HTML, verify Pages detected functions/api.js at repository root. If you see a binding error, check the exact uppercase DB name and redeploy. For login failures, confirm the secret name, length and production environment.

## Included files

The static site is in public. The server runs in functions/api.js. No local build is required. The import bundle includes Papa Parse and read-excel-file with fflate. See public/licenses.txt. The sample CSV is for download only.
