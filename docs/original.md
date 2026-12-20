# RaatSetu

An independent English and Hindi night shelter finder for Delhi. A person or outreach worker can look up a shelter, check its dated record, compare alternatives and contact the Delhi Urban Shelter Improvement Board (DUSIB) for confirmation. The site accepts no reservations and has no staff credentials.

[Open RaatSetu](https://main.dl5k8lkt0sasv.amplifyapp.com/) · [View NS 254](https://main.dl5k8lkt0sasv.amplifyapp.com/#ns=254) · [Read the AWS report](https://iosfhcpzib.execute-api.ap-southeast-2.amazonaws.com/shelters)

## A useful first search

1. Type **Sarai Kale Khan** or **सराय काले खान** and choose **Families**. Compare NS 254 and NS 255. The names match, but the shelter codes and the reports differ.
2. Switch between day and night, read the seven-day chart and open **All report dates**. A dash indicates a missing count. Occupancy uses the ordinary capacity from the dated report. The district directory can publish a different revised capacity. Group size uses historical arithmetic only.
3. Open **Ask DUSIB about this shortlist**. Set the number of people. Review the wording in English or Hindi. The visitor decides whether to call or open a WhatsApp draft. Please avoid contacting an operational helpline during a demonstration.
4. Open **Saved**, **Field log** or **Reports**. A worker can record an outcome, remove an entry, copy a handover or export a filtered CSV. A shared shelter link contains a public code. Google Maps receives an address search when opened. Always check the entrance and eligibility with staff.
5. After the first successful online load and service worker installation, reopen the page offline. The browser can show the saved report and local shortlist. Internet access is needed for updates, external records, map searches and WhatsApp. Phone calls require phone service.

## Data and boundaries

The bundled snapshot was fetched by Lambda on 17 December 2026 at 23:43 IST. It covers 1–16 December 2026. At night on 16 December there were 382 listings, 272 counts and 110 missing counts. The sum of reported counts was 6,700. These are historical observations, with no inference about tonight's admission. Later imports can change these figures. Some facilities serve particular groups or seasons. Two records in this snapshot have no district and four have no group.

- [DUSIB daily occupancy](https://delhishelterboard.in/occupancy-report/index-dt.php) supplies dates, day and night counts, ordinary capacity, location, managing agency and code.
- [DUSIB directory](https://delhishelterboard.in/occupancy-report/index-ag2.php) supplies district, group, building type and revised capacity.
- [DUSIB Winter Action Plan 2026–27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf) is the source for the contact channels. Check this seasonal source again before a subsequent winter.
- [Example of the linked shelter detail](https://delhishelterboard.in/occupancy-report/ns-detail.php?nsid=254)

The importer fetches two public tables. It checks headers, dates, row shape, code, ordinary capacity and name, and rejects duplicate occupancy codes or unexpected count values. An older report or substantial loss of same-day coverage cannot replace the stored data. A failed import leaves the previously published object available. The frontend flags old reports and failed updates. The official HTML may change. Inspect the source before adapting the parser. Official names remain in the source language. Hindi search supports common locality aliases and digits, without promising every spelling.

No personal details are requested. Search and filters run in the browser. Up to 100 field outcomes, saved codes, language and a cached report use local storage. People sharing the same browser profile can see those entries. Use the removal buttons or clear the site's data after a handover. The API exposes only shelter records and cannot update a shelter. Hosting, external maps, messaging and telecommunications providers may process normal connection information. The site has no government affiliation or guarantee of admission.

The archive also includes the deployed build/hosting.zip and its build/template.json. The website bundle targets the existing API. Rebuild after changing the destination.

## Run locally

Use Node.js 24 with npm. Start in the extracted project directory.

```sh
npm ci
npm test
npm run build
npm run serve
```

Visit [the local build](http://127.0.0.1:4037). The local static server overrides source.json with snapshot mode because production API CORS allows the deployed origin. The build includes real data and works without AWS credentials. For edits, use `npm run dev`. A development origin without CORS permission displays the saved report if its refresh fails. Use the production build for offline testing.

- `npm run refresh` fetches the public tables with curl and updates the local snapshot after validation. Rebuild to package a changed snapshot. For an archived pair use `node scripts/refresh.mjs occupancy.html directory.html 2026-12-17T23:43:28+05:30` with the actual collection time.
- `npm test` runs 13 tests without network access. The launch-day comparison applies only when the last report is 16 December 2026.
- The optional browser test uses Python 3 and Playwright. Run `python3 -m pip install playwright` and `python3 -m playwright install chromium`, then `python3 tests/browser.py` while serving locally. An HTTPS site URL as the first argument tests a deployment. The test uses an isolated browser profile. It checks links without sending messages.
- `npm run infrastructure` writes the CloudFormation template and inline Lambda source to build. `npm run bundle` uses Python 3 to package the exported website at build/hosting.zip after a build.

## AWS deployment

The running CloudFormation stack is **raatsetu-delhi** in **ap-southeast-2 (Sydney)**. This was the available Amplify region for this account. The Next.js App Router exports a static site. The backend runs independently, so updating the public report requires no frontend build.

| Service | Use |
| --- | --- |
| Amplify Hosting | Serves the Next.js export on the main production branch over HTTPS. |
| EventBridge | Invokes the report import every six hours. The first import was invoked directly. |
| Lambda | Node.js 24 reads both DUSIB pages on refresh and serves the current report for HTTP requests. |
| S3 | Stores current.json in a private encrypted bucket with public access blocked. |
| API Gateway | Exposes GET /shelters with origin-specific browser CORS. The default stage targets 5 requests per second with burst 20. |
| IAM | Limits the Lambda role to the report object, bucket listing and its log group. |
| CloudWatch Logs | Retains Lambda logs for seven days. Check for refresh events and errors here. |
| CloudFormation | Defines 13 resources and outputs the hosting and API details. |

The API and hosting URLs are public. This source contains no access keys. The API is read only and the refresh action cannot be invoked by a public HTTP route. The refresh button reads the most recent stored report. It does not trigger another government website scrape.

### Update the existing deployment

1. Open [CloudFormation in Sydney](https://ap-southeast-2.console.aws.amazon.com/cloudformation/home?region=ap-southeast-2#/stacks) and choose raatsetu-delhi. Confirm the output Site and ApiURL. For infrastructure changes, generate the template and review the stack change set before applying it.
2. Keep public/source.json pointed at the stack's ApiURL. Run the tests, build and bundle commands. In [Amplify](https://ap-southeast-2.console.aws.amazon.com/amplify/apps/dl5k8lkt0sasv/overview?region=ap-southeast-2) use the existing app and main branch for a manual deploy of build/hosting.zip. This ZIP contains index.html at the root. The source archive itself is for developers.
3. Check that the Amplify job succeeds, the GET endpoint returns schema 2 and the visible source date is correct. Test a fresh page load and an offline reload after installation.

### Deploy to another account

Only do this if a separate environment is needed. Another stack can incur additional charges.

1. Generate build/template.json. Create a CloudFormation stack using this file with a short stack name in an AWS region supporting the listed services. Review the IAM role and acknowledge IAM resource creation.
2. Use the stack's FunctionName output to open the Lambda test panel and invoke once with `{"action":"refresh"}`. Check the returned date, count and coverage. Confirm the ApiURL returns the JSON report. Save it to public/shelters.json for an updated first-load snapshot.
3. Set public/source.json to `{"format":"api","endpoint":"YOUR_API_URL"}` using the actual ApiURL. Rebuild, bundle and manually publish to the stack's main Amplify branch. The generated CORS policy targets that branch. Update it when moving to a custom domain.
4. To troubleshoot a failed update, inspect the latest Lambda log, the EventBridge target, source schema and timestamp of current.json. Do not replace a missing report with fabricated rows.

### Costs and cleanup

Static hosting, data transfer, API requests, compute, logging, storage and scheduled work can consume credits. No spend ceiling was configured. Throttling limits bursts and does not cap the bill. Check the account's credits, billing and budgets before inviting heavy traffic. There is no continuously running database or VM. When the site is no longer needed, identify the correct stack and bucket through Outputs, preserve any wanted copy of current.json, empty only that dedicated bucket and delete the stack. This takes the public website and API offline.

## Credits

DUSIB publishes the underlying facts and retains its rights. Review the source terms before wider reuse. This independent directory does not represent DUSIB. Next.js and React are MIT licensed. Lucide React is distributed under the ISC license with applicable icon credits. DM Sans is distributed under the SIL Open Font License in public/OFL.txt. The team used OpenAI ChatGPT and Codex for research, implementation, testing, deployment and writing.
