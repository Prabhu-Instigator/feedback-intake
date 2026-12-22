import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as cf from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as ddb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secrets from 'aws-cdk-lib/aws-secretsmanager';

interface Props extends cdk.StackProps {
  stage: string;
}

/**
 * API: HTTP API -> Lambda (NestJS via serverless-express) -> DynamoDB
 * UI : S3 (private) behind CloudFront, /api/* proxied to the HTTP API (same origin, no CORS)
 * NOTE: the app currently uses an in-memory repository; the table is provisioned for the
 * DynamoDB adapter that would implement FeedbackRepository. Not synthesised/deployed.
 */
export class FeedbackStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: Props) {
    super(scope, id, props);

    const table = new ddb.Table(this, 'FeedbackTable', {
      partitionKey: { name: 'id', type: ddb.AttributeType.STRING },
      billingMode: ddb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecovery: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // Created out-of-band (never in code/state); referenced by name.
    const modelKey = secrets.Secret.fromSecretNameV2(this, 'ModelKey', `feedback/${props.stage}/anthropic-api-key`);

    const fn = new NodejsFunction(this, 'ApiFn', {
      entry: '../api/src/lambda.ts',
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 512,
      timeout: cdk.Duration.seconds(25), // > model timeout (15s) x retry budget handled in app
      logRetention: logs.RetentionDays.ONE_MONTH,
      environment: { TABLE_NAME: table.tableName, MODEL_KEY_SECRET: modelKey.secretName },
      bundling: {
        minify: true,
        sourceMap: true,
        externalModules: ['@nestjs/microservices', '@nestjs/websockets', '@nestjs/websockets/socket-module', '@nestjs/microservices/microservices-module'],
      },
    });
    table.grantReadWriteData(fn);
    modelKey.grantRead(fn);

    // Rollback lever: traffic points at an alias; repoint it to the previous version.
    const live = new lambda.Alias(this, 'LiveAlias', { aliasName: 'live', version: fn.currentVersion });

    const api = new apigw.HttpApi(this, 'HttpApi', {
      defaultIntegration: new HttpLambdaIntegration('ApiInt', live),
    });
    const stage = api.defaultStage?.node.defaultChild as apigw.CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 20, throttlingRateLimit: 10 }; // cost guard on model calls

    const site = new s3.Bucket(this, 'SiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });
    const dist = new cf.Distribution(this, 'Dist', {
      defaultRootObject: 'index.html',
      defaultBehavior: { origin: origins.S3BucketOrigin.withOriginAccessControl(site) },
      additionalBehaviors: {
        '/api/*': {
          origin: new origins.HttpOrigin(cdk.Fn.select(2, cdk.Fn.split('/', api.apiEndpoint))),
          allowedMethods: cf.AllowedMethods.ALLOW_ALL,
          cachePolicy: cf.CachePolicy.CACHING_DISABLED,
          originRequestPolicy: cf.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
        },
      },
    });

    new cdk.CfnOutput(this, 'SiteUrl', { value: `https://${dist.distributionDomainName}` });
  }
}
