import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const ref = (Ref) => ({ Ref }),
  get = (name, prop) => ({ 'Fn::GetAtt': [name, prop] }),
  sub = (text) => ({ 'Fn::Sub': text })
const Resources = {}
const add = (name, Type, Properties) => (Resources[name] = { Type: 'AWS::' + Type, Properties })
const inline =
  readFileSync('lib/dusib.mjs', 'utf8')
    .split('export function search')[0]
    .replace(/export /g, '') +
  '\n' +
  readFileSync('aws/handler.cjs','utf8') + String.fromCharCode(10) + readFileSync('aws/tools.cjs','utf8')
const site = sub('https://main.${Web.DefaultDomain}')
add('Web', 'Amplify::App', {
  Name: ref('AWS::StackName'),
  Platform: 'WEB',
  Description: 'Delhi night shelter directory using public DUSIB records',
})
add('Main', 'Amplify::Branch', {
  AppId: get('Web', 'AppId'),
  BranchName: 'main',
  EnableAutoBuild: false,
  Stage: 'PRODUCTION',
})
add('Storage', 'S3::Bucket', {
  PublicAccessBlockConfiguration: {
    BlockPublicAcls: true,
    BlockPublicPolicy: true,
    IgnorePublicAcls: true,
    RestrictPublicBuckets: true,
  },
  BucketEncryption: {
    ServerSideEncryptionConfiguration: [{ ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } }],
  },
})
add('Logs', 'Logs::LogGroup', {
  LogGroupName: sub('/aws/lambda/${AWS::StackName}-reports'),
  RetentionInDays: 7,
})
add('Role', 'IAM::Role', {
  AssumeRolePolicyDocument: {
    Version: '2012-10-17',
    Statement: [
      { Effect: 'Allow', Principal: { Service: 'lambda.amazonaws.com' }, Action: 'sts:AssumeRole' },
    ],
  },
  Policies: [
    {
      PolicyName: 'ReadPublishShelterReports',
      PolicyDocument: {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Action: ['s3:GetObject', 's3:PutObject'],
            Resource: sub('${Storage.Arn}/current.json'),
          },
          { Effect: 'Allow', Action: 's3:ListBucket', Resource: get('Storage', 'Arn') },
          {
            Effect: 'Allow',
            Action: ['logs:CreateLogStream', 'logs:PutLogEvents'],
            Resource: get('Logs', 'Arn'),
          },
        ],
      },
    },
  ],
})
add('Reports', 'Lambda::Function', {
  FunctionName: sub('${AWS::StackName}-reports'),
  Runtime: 'nodejs24.x',
  Handler: 'index.handler',
  Role: get('Role', 'Arn'),
  Timeout: 35,
  MemorySize: 384,
  Environment: { Variables: { DATA_BUCKET: ref('Storage') } },
  Code: { ZipFile: inline },
})
add('Refresh', 'Events::Rule', {
  Description: 'Read DUSIB every six hours',
  ScheduleExpression: 'rate(6 hours)',
  State: 'ENABLED',
  Targets: [
    {
      Arn: get('Reports', 'Arn'),
      Id: 'refresh',
      RetryPolicy: { MaximumRetryAttempts: 1, MaximumEventAgeInSeconds: 3600 },
    },
  ],
})
add('ScheduleAccess', 'Lambda::Permission', {
  Action: 'lambda:InvokeFunction',
  Principal: 'events.amazonaws.com',
  FunctionName: ref('Reports'),
  SourceArn: get('Refresh', 'Arn'),
})
add('Api', 'ApiGatewayV2::Api', {
  Name: ref('AWS::StackName'),
  ProtocolType: 'HTTP',
  CorsConfiguration: {
    AllowOrigins: [site],
    AllowMethods: ['GET'],
    AllowHeaders: ['content-type'],
    MaxAge: 3600,
  },
})
add('Integration', 'ApiGatewayV2::Integration', {
  ApiId: ref('Api'),
  IntegrationType: 'AWS_PROXY',
  IntegrationMethod: 'POST',
  PayloadFormatVersion: '2.0',
  TimeoutInMillis: 10000,
  IntegrationUri: sub(
    'arn:${AWS::Partition}:apigateway:${AWS::Region}:lambda:path/2015-03-31/functions/${Reports.Arn}/invocations',
  ),
})
add('Route', 'ApiGatewayV2::Route', {
  ApiId: ref('Api'),
  RouteKey: 'GET /shelters',
  Target: sub('integrations/${Integration}'),
})
add('ApiAccess', 'Lambda::Permission', {
  Action: 'lambda:InvokeFunction',
  Principal: 'apigateway.amazonaws.com',
  FunctionName: ref('Reports'),
  SourceArn: sub(
    'arn:${AWS::Partition}:execute-api:${AWS::Region}:${AWS::AccountId}:${Api}/*/GET/shelters',
  ),
})
add('Stage', 'ApiGatewayV2::Stage', {
  ApiId: ref('Api'),
  StageName: '$default',
  AutoDeploy: true,
  DefaultRouteSettings: { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 20 },
}).DependsOn = ['Route', 'ApiAccess']
//INSERT
add('Pool','Cognito::UserPool',{UsernameAttributes:['email'],AutoVerifiedAttributes:['email'],UsernameConfiguration:{CaseSensitive:false},Policies:{PasswordPolicy:{MinimumLength:10,RequireNumbers:true,RequireLowercase:true,RequireUppercase:true,RequireSymbols:true}}})
add('Client','Cognito::UserPoolClient',{UserPoolId:ref('Pool'),GenerateSecret:false,ExplicitAuthFlows:['ALLOW_USER_PASSWORD_AUTH','ALLOW_REFRESH_TOKEN_AUTH'],PreventUserExistenceErrors:'ENABLED'})
add('Cache','DynamoDB::Table',{BillingMode:'PAY_PER_REQUEST',AttributeDefinitions:[{AttributeName:'pk',AttributeType:'S'}],KeySchema:[{AttributeName:'pk',KeyType:'HASH'}],TimeToLiveSpecification:{AttributeName:'expiresAt',Enabled:true}})
add('Jwt','ApiGatewayV2::Authorizer',{ApiId:ref('Api'),Name:'Member',AuthorizerType:'JWT',IdentitySource:['$request.header.Authorization'],JwtConfiguration:{Audience:[ref('Client')],Issuer:get('Pool','ProviderURL')}})
for(const method of ['GET','POST']){
 add('Tools'+method,'ApiGatewayV2::Route',{ApiId:ref('Api'),RouteKey:method+' /tools',Target:sub('integrations/${Integration}'),...(method==='POST'?{AuthorizationType:'JWT',AuthorizerId:ref('Jwt')}:{})})
 add('Invoke'+method,'Lambda::Permission',{Action:'lambda:InvokeFunction',Principal:'apigateway.amazonaws.com',FunctionName:ref('Reports'),SourceArn:sub('arn:${AWS::Partition}:execute-api:${AWS::Region}:${AWS::AccountId}:${Api}/*/'+method+'/tools')})
}
Resources.Role.Properties.Policies[0].PolicyDocument.Statement.push({Effect:'Allow',Action:'ssm:GetParameter',Resource:['groq','serper','rapidapi'].map(k=>sub('arn:${AWS::Partition}:ssm:${AWS::Region}:${AWS::AccountId}:parameter/raatsetu/'+k))},{Effect:'Allow',Action:['dynamodb:GetItem','dynamodb:PutItem','dynamodb:UpdateItem'],Resource:get('Cache','Arn')})
Object.assign(Resources.Reports.Properties.Environment.Variables,{CACHE:ref('Cache'),CLIENT:ref('Client')})
Resources.Api.Properties.CorsConfiguration.AllowMethods.push('POST')
Resources.Api.Properties.CorsConfiguration.AllowHeaders.push('authorization')
const outs = {
  Site: site,
  AppId: get('Web', 'AppId'),
  ApiURL: sub('${Api.ApiEndpoint}/shelters'),
  Bucket: ref('Storage'),
  FunctionName: ref('Reports'),
}
const template = {
  AWSTemplateFormatVersion: '2010-09-09',
  Description: 'RaatSetu public night shelter directory',
  Resources,
  Outputs: Object.fromEntries(Object.entries(outs).map(([k, v]) => [k, { Value: v }])),
}
mkdirSync('build', { recursive: true })
writeFileSync('build/template.json', JSON.stringify(template))
writeFileSync('build/index.cjs', inline)
