# RaatSetu | Delhi night shelter finder

[Live project](https://main.dl5k8lkt0sasv.amplifyapp.com/) · [Public report API](https://iosfhcpzib.execute-api.ap-southeast-2.amazonaws.com/shelters)

## Short writeup

On a cold Delhi night, a family of three reaches Sarai Kale Khan. A volunteer sees 47 people recorded against 50 places at NS 254. Should the family travel there? The figure comes from a previous night. The district list also gives a revised capacity of 20. The family needs an answer from someone who can confirm admission.

RaatSetu connects the Delhi Urban Shelter Improvement Board’s daily count and district directory by shelter code. The volunteer can search in English or Hindi, filter for family shelters and compare up to three records. The same shelter name can appear twice. Keeping the codes visible lets the volunteer ask the control room about the right facilities in a single call or WhatsApp message.

The site distinguishes missing reports from zero counts. In the 16 December 2026 night report, 272 of 382 listings had a count. The other 110 remain unknown. People can save a shortlist for poor connectivity. A field worker can log the outcome locally without collecting a guest’s name or phone number.

The Next.js frontend runs on AWS Amplify Hosting. EventBridge schedules an AWS Lambda import every six hours. Lambda validates the two DUSIB reports and stores the result in a private S3 bucket. API Gateway serves the dated data through Lambda. CloudWatch records refresh results. CloudFormation defines the deployment. The public website cannot issue a reservation. Shelter staff make the admission decision.

We used OpenAI ChatGPT and Codex for research, coding, testing, deployment and drafting. Sources and dependency credits are in the README.

## Demonstration notes

The accompanying captioned video follows a hypothetical family search using actual public records. No helpline is called and no message is sent. The code and report date are visible so viewers can check the source themselves.

- Start with the family’s question. Show the two different limits at NS 254 before explaining the engineering.
- Compare NS 254 and NS 255, increase the group size to three and open the combined request. Stop before sending.
- Show English and Hindi search, reporting coverage and the offline reload.
- Show the live AWS request, response and deployed domain. For a narrated cut, an optional extra shot can show the Lambda refresh event or Amplify deployment with account and personal details concealed.
- Use the figures visible on the date of recording. Do not claim actual admissions, staff partnerships or time saved without evidence.

## Before entering

Review the [Winter Hacks rules](https://www.wemakedevs.org/aws/winter/rules). Confirm the team can explain and stand behind the work, include any additional AI tools, keep an honest repository history, and check the required public repository and YouTube links in a signed-out browser. The package and walkthrough have not been submitted to the event.
