import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway';
import { EmitirController, SecretoGuard } from './emitir.controller';
import { RelojSii } from './reloj-sii';

@Module({
  controllers: [EmitirController],
  providers: [ChatGateway, SecretoGuard, RelojSii],
})
export class AppModule {}
