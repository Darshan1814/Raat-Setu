# Raat-Setu

**Find a Delhi night shelter, compare dated records and call ahead before travelling.**

[Open RaatSetu](https://main.dl5k8lkt0sasv.amplifyapp.com/) · [Try shelter NS 254](https://main.dl5k8lkt0sasv.amplifyapp.com/#ns=254) · [Sample district report](docs/report.pdf) · [Mobile view](docs/mobile.png)

![RaatSetu showing a family shelter in Sarai Kale Khan alongside other Delhi shelters](docs/desktop.png)

## Problem statement

A family of three needs shelter tonight. A volunteer sees **47 people recorded against a capacity of 50**. Subtracting those numbers suggests three places, but the count came from a previous night. The district directory may also list a different revised capacity. Sending the family across Delhi on that evidence alone risks a wasted journey.

The Delhi Urban Shelter Improvement Board (DUSIB) publishes [occupancy reports](https://delhishelterboard.in/occupancy-report/index-dt.php) and a [shelter directory](https://delhishelterboard.in/occupancy-report/index-ag2.php). RaatSetu brings the two together by shelter code. It keeps the report date, category, recorded count and capacity visible while the user checks alternatives and contacts staff.

**Only shelter staff can confirm admission.** RaatSetu is an independent directory. It cannot reserve beds, dispatch rescue teams or certify current vacancies.

## Try the workflow

1. Search for **Sarai Kale Khan** or **सराय काले खान**. Select Families.
2. Compare NS 254 and NS 255. Their names may match, so use the codes when calling.
3. Check the night count, revised capacity and seven-night trend. A dash means the source has no count.
4. Save alternatives and review the call or WhatsApp draft. During a demo, close the draft without contacting a working helpline.
5. Open Reports to compare districts. Export a CSV for analysis or print a one-page brief.

## Features and access

| Need | What the app provides |
| --- | --- |
| Find a suitable shelter | 1. Locality and ID search · 2. Group and district filters · 3. Address search with OpenStreetMap |
| Decide where to call | 4. Side-by-side comparison · 5. Dated occupancy charts · 6. Call and WhatsApp drafts |
| Work in the field | 7. Saved shortlist · 8. Device-local field log · 9. Offline snapshot after first load |
| Share findings | 10. District summaries · 11. CSV export · 12. Printable brief |
| Get additional context | 13. Groq shelter assistant · 14. Delhi weather and official web search |

Guests can use the public directory in English or Hindi without signing in. Verified members can access the three external services. On mobile, open **Menu** for additional tools. The map shows Delhi and offers an address search because verified entrance coordinates are unavailable.

## AWS architecture

The deployed site uses Sydney (ap-southeast-2). Two Lambda functions separate public report delivery from authenticated tools. The scheduled refresh runs independently of user traffic.

```mermaid
flowchart TD
    U["Phone or desktop"] --> A["Amplify Hosting"]
    A --> B["Next.js app in browser"]
    B -->|Sign in| C["Cognito"]
    B -->|HTTPS| G["API Gateway"]
    C -->|JWT issuer| G
    G -->|GET /shelters| R["Reports Lambda"]
    E["EventBridge every 6 hours"] --> R
    R -->|Read published tables| D["DUSIB"]
    R <-->|current.json| S["Private S3 bucket"]
    G -->|GET /tools and protected POST /tools| T["Tools Lambda"]
    T -->|Read report| S
    T --> P["SSM Parameter Store"]
    T <--> K["DynamoDB"]
    T --> X["Groq, Serper and WeatherAPI"]
    T --> L["CloudWatch Logs"]
    R --> L
```

### Why these services

| Service | Design decision |
| --- | --- |
| Amplify Hosting | Serves a static export so public pages need no always-running Next.js server. |
| API Gateway HTTP API | Routes browser requests, restricts cross-origin reads and validates JWTs on paid tool requests. |
| Lambda | Runs the parser on schedule and handles requests on demand. Separate functions isolate provider failures from the directory. |
| EventBridge | Refreshes reports every six hours without scraping on every page view. |
| S3 | Stores one private, shared JSON snapshot. The browser retrieves it through the reports API. |
| DynamoDB | Holds expiring weather and search results plus per-user and global daily counters. Conditional updates enforce quotas. |
| Cognito | Handles email verification and sign-in. Public shelter lookup stays open to guests. |
| Systems Manager Parameter Store | Supplies encrypted provider keys to the backend at request time. Rotation does not require a frontend rebuild. |
| IAM | Limits access to the report object, provider parameters, table and log streams through execution roles. |
| CloudWatch Logs | Records refresh activity and error types for troubleshooting with seven-day log retention. |
| CloudFormation | Describes a reproducible combined deployment. The live tools integration was provisioned separately, as explained below. |

## Technology stack

| Layer | Choice and rationale |
| --- | --- |
| Interface | Next.js 16, React 19, JavaScript, CSS and Lucide icons support a responsive static site with reusable controls. |
| Local storage | A service worker caches app assets. Browser storage retains the last report, shortlist and field outcomes on the device. |
| Backend | Node.js 24 and AWS SDK for JavaScript v3 provide serverless access to AWS resources. |
| AI | Groq runs GPT-OSS 20B against a selected public record. Charts use the recorded numbers directly. |
| Search and weather | Serper searches the DUSIB domain. WeatherAPI through RapidAPI uses Delhi coordinates and checks the returned region. |
| Testing and packaging | Node's test runner covers parsing and access rules. Playwright checks browser flows. Python packages the static export. |

## API contract

[Public report endpoint](https://iosfhcpzib.execute-api.ap-southeast-2.amazonaws.com/shelters)

| Method and path | Access | Purpose |
| --- | --- | --- |
| GET /shelters | Public | Returns schema, check timestamp, dates and shelter rows. |
| GET /tools | Public | Returns the public Cognito app client ID. |
| POST /tools | Verified email and bearer ID token | Accepts chat, sources or weather mode. |

Example chat request body

```json
{"mode":"chat","id":254,"q":"What does the latest night count mean?","hi":false}
```

Each row stores alternating day and night counts for the dates array. A null value means unknown. District totals exclude missing observations. A recent download time can still accompany an older report date.

## Run locally

Use Node.js 24, npm and Python 3. From the repository root run

```bash
npm ci
npm test
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). To reproduce the static release and test the bundled snapshot run

```bash
npm run build
npm run bundle
npm run serve
```

Open [the static preview](http://127.0.0.1:4037). The preview uses snapshot mode. The hosted API restricts browser requests to the deployed origin. Use a separate development API for authenticated local testing.

## Deploy and operate

1. Review [the operations guide](docs/operations.md). Run `npm run infrastructure` to generate the CloudFormation template in build/template.json. Review IAM permissions, region and costs before deploying a new stack.
2. For a new environment configure the three Standard SecureString parameters below. Keep all values out of Git, browser code and screenshots.
3. Run the report refresh Lambda with `{"action":"refresh"}`. Check the report date and row count. Set public/source.json to the new report URL and adjust the Cognito region in app/tools.jsx if changing regions.
4. Build and upload build/hosting.zip to Amplify. Check that guests can search, unauthenticated POST requests fail, and a verified test account can use each provider.
5. Monitor refresh errors, provider failures and request counts. Retain the previous working hosting archive for rollback.

**Existing installation:** The December 19 CloudFormation update rolled back. The live companion Lambda, JWT routes and CORS changes were then configured separately using existing Cognito and DynamoDB resources. Reconcile those resources before updating the original stack. The combined template targets a separate deployment.

| Secure parameter | Provider |
| --- | --- |
| /raatsetu/groq | [Groq](https://console.groq.com/keys) |
| /raatsetu/serper | [Serper](https://serper.dev/api-key) |
| /raatsetu/rapidapi | [RapidAPI WeatherAPI](https://rapidapi.com/weatherapi/api/weatherapi-com) |

Weather caches for 15 minutes and search results for six hours. The tools share a limit of 30 attempted requests per account and 500 overall per UTC day. Provider billing and AWS charges can still apply.

## Privacy and limitations

The selected shelter and question go to Groq. Avoid sharing names, medical details or personal addresses. Clear local field records on shared phones. The application has no staff approval queue or administrator portal. Email delivery and recovery require end-to-end validation before wider rollout.

## Repository guide

- [app](app) contains the directory, member dialogs, translations and responsive styling.
- [lib](lib) contains source parsing, search, storage and report calculations.
- [aws](aws) contains both Lambda handlers and infrastructure generators.
- [public](public) contains the fallback dataset, endpoint configuration and offline assets.
- [tests](tests) and [scripts](scripts) cover validation, refresh, packaging and preview.
- [Demo narrative](docs/demo.md) and [original deployment notes](docs/original.md) preserve the earlier prototype context.
- [Third-party notices](licenses) and [font licence](public/OFL.txt) accompany the bundled assets.

## Project history

The December 17, 2026 snapshot supplied the original offline directory. The December 19 release added the companion tools, mobile navigation and printable district brief. The Git history records the subsequent source import by component.
