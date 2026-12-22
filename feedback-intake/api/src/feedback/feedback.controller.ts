import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { FeedbackService } from './feedback.service';
import { SubmitFeedback, SubmitFeedbackSchema, UpdateStatusSchema, StatusValue } from './feedback.schema';
import { ZodValidationPipe } from './zod-validation.pipe';

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly service: FeedbackService) {}

  @Post()
  @HttpCode(201)
  submit(@Body(new ZodValidationPipe(SubmitFeedbackSchema)) body: SubmitFeedback) {
    return this.service.submit(body.text);
  }

  @Get()
  list() {
    return this.service.list();
  }

  @Get('stats') // declared before ':id' so it is not captured as an id
  stats() {
    return this.service.stats();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  @Patch(':id/status')
  setStatus(@Param('id') id: string, @Body(new ZodValidationPipe(UpdateStatusSchema)) body: { status: StatusValue }) {
    return this.service.setStatus(id, body.status);
  }
}
