import { Logger, Module } from '@nestjs/common';
import { AnthropicExtractor, EXTRACTOR, MockExtractor } from './feedback/extractor';
import { FeedbackController } from './feedback/feedback.controller';
import { InMemoryFeedbackRepository, REPOSITORY } from './feedback/feedback.repository';
import { FeedbackService } from './feedback/feedback.service';

@Module({
  controllers: [FeedbackController],
  providers: [
    FeedbackService,
    { provide: REPOSITORY, useClass: InMemoryFeedbackRepository },
    {
      provide: EXTRACTOR,
      useFactory: () => {
        const real = !!process.env.ANTHROPIC_API_KEY && process.env.EXTRACTOR !== 'mock';
        new Logger('Extractor').log(real ? 'Using Anthropic extractor' : 'Using OFFLINE MOCK extractor');
        return real ? new AnthropicExtractor() : new MockExtractor();
      },
    },
  ],
})
export class AppModule {}
