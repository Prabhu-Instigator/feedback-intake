import * as cdk from 'aws-cdk-lib';
import { FeedbackStack } from '../lib/feedback-stack';

const app = new cdk.App();
new FeedbackStack(app, 'FeedbackIntake-Dev', { stage: 'dev' });
// Promotion = same stack, different stage/account, gated by a pipeline approval (not built here).
