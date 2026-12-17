import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

@Controller()
export class LogProbeController {
  @Post(['echo/:id', 'api/v1/echo/:id'])
  echo(@Body() body: unknown) {
    return { received: body };
  }
  @Get('bad')
  bad(): void {
    throw new BadRequestException('private-error');
  }
  @Get('private')
  @UseGuards({
    canActivate() {
      throw new UnauthorizedException('private-message');
    },
  })
  privateRoute() {
    return { secret: true };
  }
  @Get('boom')
  boom(): void {
    throw new Error('disk failed');
  }
}
