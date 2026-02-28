import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import Handlebars from 'handlebars';

@Injectable()
export class TemplateRendererService implements OnModuleInit {
  private readonly logger = new Logger(TemplateRendererService.name);
  private readonly compiledTemplates = new Map<string, Handlebars.TemplateDelegate>();
  private readonly templateDir: string;

  constructor() {
    this.templateDir = join(__dirname, '..', 'templates');
  }

  onModuleInit(): void {
    this.loadTemplates();
  }

  private loadTemplates(): void {
    if (!existsSync(this.templateDir)) {
      this.logger.warn(`Templates directory not found: ${this.templateDir}`);
      return;
    }

    const files = readdirSync(this.templateDir).filter((f) => extname(f) === '.hbs');

    for (const file of files) {
      const slug = basename(file, '.hbs');
      const filePath = join(this.templateDir, file);
      const source = readFileSync(filePath, 'utf-8');
      this.compiledTemplates.set(slug, Handlebars.compile(source));
    }

    this.logger.log(`Loaded ${this.compiledTemplates.size} email templates`);
  }

  render(slug: string, context: Record<string, unknown>): string {
    const template = this.compiledTemplates.get(slug);
    if (!template) {
      throw new Error(`Template not found: ${slug}`);
    }
    return template(context);
  }

  renderSubject(subjectTemplate: string, context: Record<string, unknown>): string {
    const compiled = Handlebars.compile(subjectTemplate);
    return compiled(context);
  }
}
