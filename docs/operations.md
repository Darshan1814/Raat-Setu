# RaatSetu • Delhi night shelters
[Open the site](https://main.dl5k8lkt0sasv.amplifyapp.com/)

This release extends the original public directory. original.md and demo.md describe the earlier version. Use this guide for the December 19 release.

## Field workflow
Search a locality or code, choose a household group, filter for group size and compare up to three records. Confirm admission with staff. A dated count cannot establish current vacancies. Addresses opened on OpenStreetMap are search queries. The map shows Delhi because the source lacks verified coordinates.

Saved records and contact outcomes stay on this device. Clear them after using a shared phone. Use Reports for district comparisons, Print brief for a one-page PDF and CSV for offline analysis. English and Hindi are supported. In the mobile Menu, choose Ask RaatSetu to ask about the selected record. Each question stands alone. The chart uses the source counts. Avoid personal details.

## Build and test
Use Node 24 and Python 3. Run npm ci, npm test, npm run build and npm run bundle. The deployable Amplify archive is build/hosting.zip. For offline testing run npm run serve on port 4037. The live AWS origin is the only allowed browser origin for authenticated tools. Run npm run infrastructure then node aws/companion.mjs to regenerate the standalone function source. Package build/companion.js as index.js at the root of a ZIP for the existing tools function.

## Live resources in ap-southeast-2
The existing raatsetu-delhi stack serves GET /shelters, including EventBridge refreshes to S3. The additional raatsetu-delhi-tools Lambda, /tools routes, JWT authorizer, CORS changes and RaatSetuTools role policy are managed separately after a stack rollback. The companion reuses the raatsetu-companion Cognito pool, role and DynamoDB table with id and ttl attributes. The generated template includes a combined alternative for a separate environment. Do not apply it over the current stack without reconciling resources and routes. Check actual stack state before future changes.

GET /tools returns the public client ID. POST requires the Cognito ID token for a verified account. Access is guest or verified member. No one can edit shelter occupancy. Tokens stay in page memory. Provider credentials live under /raatsetu/groq, /raatsetu/serper and /raatsetu/rapidapi as SecureString parameters. Replace exposed values before wider use. The function reads them on demand. Weather responses cache for 15 minutes and DUSIB search results for six hours. Limits count attempted requests across tools, 30 per member and 500 total per UTC day. No chat text is stored in DynamoDB.

Before public rollout test verification email delivery, password recovery, provider quotas, browser accessibility and monitoring. Check CloudWatch /aws/lambda/raatsetu-delhi-tools for provider status errors. No actual bed booking, rescue dispatch or staff authentication is provided.
