import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppConfigService } from './config/app/config.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(AppConfigService);
  console.log(configService.swagger);

  const config = new DocumentBuilder()
    .setTitle(configService.swagger.title)
    .setDescription(configService.swagger.description)
    .setVersion(configService.swagger.version)
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(configService.swagger.path, app, document);
  await app.listen(configService.port);
}
bootstrap();

